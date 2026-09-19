import os
import socket
from pathlib import Path

from redis.asyncio import Redis
from taskiq import SmartRetryMiddleware, TaskiqEvents
from taskiq_redis import RedisAsyncResultBackend, RedisStreamBroker
from dotenv import load_dotenv

from common.env import get_env, get_env_optional
from common.paths import project_path

load_dotenv(project_path(".env"))
redis_url = get_env_optional("TASKIQ_BROKER_URL") or get_env("REDIS_URL")

broker = RedisStreamBroker(
    url=redis_url,
    queue_name=get_env_optional("TASKIQ_QUEUE_NAME") or "edu-media",
    socket_connect_timeout=5,
    socket_timeout=30,
    retry_on_timeout=True,
    health_check_interval=30,
).with_result_backend(
    RedisAsyncResultBackend(redis_url=redis_url, result_ex_time=300)
).with_middlewares(
    SmartRetryMiddleware(
        default_retry_count=2,
        default_delay=10,
        use_jitter=True,
        use_delay_exponent=True,
        max_delay_exponent=120,
    )
)


def _worker_boot_id() -> str:
    proc_stat = Path("/proc/1/stat")
    if proc_stat.is_file():
        fields = proc_stat.read_text(encoding="utf-8").split()
        if len(fields) > 21:
            return f"{socket.gethostname()}:{fields[21]}"
    return f"{socket.gethostname()}:{os.getppid()}"


@broker.on_event(TaskiqEvents.WORKER_STARTUP)
async def recover_runs(_context) -> None:
    from api.dependencies import (
        get_course_thumbnail_service,
        get_poster_service,
        get_project_runner,
    )
    from jobs.tasks import generate_course_thumbnail, generate_poster

    redis = Redis.from_url(redis_url)
    try:
        elected = await redis.set(
            f"edu-media:worker-recovery:{_worker_boot_id()}",
            "1",
            ex=24 * 60 * 60,
            nx=True,
        )
    finally:
        await redis.aclose()
    if not elected:
        return

    await get_project_runner().recover_incomplete_runs()
    for poster_id in get_poster_service().recover_incomplete():
        await generate_poster.kiq(poster_id)
    for thumbnail_id in get_course_thumbnail_service().recover_incomplete():
        await generate_course_thumbnail.kiq(thumbnail_id)
