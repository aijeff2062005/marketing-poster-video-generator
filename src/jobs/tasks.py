import logging
import os
import socket
import asyncio

from common.env import get_env_optional
from common.logging_utils import log_event
from jobs.broker import broker

logger = logging.getLogger("edu_media.jobs")
HEARTBEAT_SECONDS = int(get_env_optional("JOB_HEARTBEAT_SECONDS") or "60")


async def _heartbeat_step(runner, run_id: str, stage: str, worker_id: str, stop_signal: asyncio.Event) -> None:
    while not stop_signal.is_set():
        try:
            await asyncio.wait_for(stop_signal.wait(), timeout=HEARTBEAT_SECONDS)
            return
        except asyncio.TimeoutError:
            try:
                runner.renew_step_lease(run_id, stage, worker_id)
            except Exception as exc:
                log_event(logger, logging.WARNING, "project_step_heartbeat_failed", run_id=run_id, stage=stage, worker_id=worker_id, error=exc)


@broker.task(task_name="edu_media.ping")
async def ping() -> str:
    return "pong"


@broker.task(task_name="edu_media.generate_poster")
async def generate_poster(poster_id: str) -> None:
    from api.dependencies import get_poster_service

    await get_poster_service().process(poster_id)


@broker.task(task_name="edu_media.generate_course_thumbnail")
async def generate_course_thumbnail(thumbnail_id: str) -> None:
    from api.dependencies import get_course_thumbnail_service

    await asyncio.to_thread(get_course_thumbnail_service().process, thumbnail_id)


@broker.task(task_name="edu_media.run_project_step")
async def run_project_step(project_id: str, run_id: str, stage: str) -> None:
    from api.dependencies import get_project_pipeline_service, get_project_runner

    runner = get_project_runner()
    worker_id = os.getenv("WORKER_ID") or f"{socket.gethostname()}:{os.getpid()}"
    try:
        if not runner.claim_step(run_id, stage, worker_id):
            return
    except ValueError:
        log_event(logger, logging.WARNING, "project_step_stale_discarded", run_id=run_id, stage=stage, worker_id=worker_id)
        return
    stop_signal = asyncio.Event()
    heartbeat_task = asyncio.create_task(_heartbeat_step(runner, run_id, stage, worker_id, stop_signal))
    try:
        await get_project_pipeline_service().run_stage(project_id, run_id, stage)
        if not runner.finish_step(run_id, stage, worker_id=worker_id):
            log_event(
                logger,
                logging.WARNING,
                "project_step_finish_skipped",
                project_id=project_id,
                run_id=run_id,
                stage=stage,
                worker_id=worker_id,
            )
            return
        next_step = runner.next_pending_step(run_id)
        if next_step is None:
            runner.finish_run(run_id, "completed")
        else:
            await runner.enqueue_pending_step(run_id)
    except Exception as exc:
        try:
            finished = runner.finish_step(run_id, stage, error=str(exc), worker_id=worker_id)
        except ValueError:
            log_event(logger, logging.WARNING, "project_step_finish_run_gone", run_id=run_id, stage=stage)
            return
        if finished:
            runner.finish_run(run_id, "failed", str(exc))
        log_event(
            logger,
            logging.ERROR,
            "project_step_failed",
            project_id=project_id,
            run_id=run_id,
            stage=stage,
            error=exc,
            finish_recorded=finished,
        )
        raise
    finally:
        stop_signal.set()
        await heartbeat_task
