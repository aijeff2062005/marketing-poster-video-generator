import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from api.services.project_runner import ProjectRunner


class _StoreStub:
    def __init__(self, session_payload: dict) -> None:
        session_id = session_payload["session_id"]
        self.documents = {session_id: copy.deepcopy(session_payload)}

    def load(self, project_id: str) -> dict:
        return copy.deepcopy(self.documents[project_id])

    def save(self, session: dict) -> None:
        self.documents[session["session_id"]] = copy.deepcopy(session)

    def load_by_run_id(self, run_id: str) -> dict:
        for document in self.documents.values():
            if (document.get("active_run") or {}).get("run_id") == run_id:
                return copy.deepcopy(document)
        raise ValueError(f"Project run not found: {run_id}")


def _session(**overrides) -> dict:
    payload = {
        "session_id": "project-1",
        "mode": "full",
        "execution_mode": "review",
        "artifacts": {},
    }
    payload.update(overrides)
    return payload


class ProjectRunnerTests(unittest.TestCase):
    def test_create_run_persists_ordered_stages_in_runtime_document(self) -> None:
        store = _StoreStub(_session())
        runner = ProjectRunner(store)

        run = runner._create_run("project-1", "initial")

        self.assertEqual(run.status, "queued")
        active_run = store.load("project-1")["active_run"]
        self.assertEqual(
            [step["stage"] for step in active_run["stages"]],
            ["draft_subtitles", "planning_overlay"],
        )
        self.assertEqual([step["step_order"] for step in active_run["stages"]], [1, 2])

    def test_create_run_with_no_pending_stages_finishes_immediately(self) -> None:
        store = _StoreStub(
            _session(
                mode="overlay",
                artifacts={
                    "subtitle_path": "subtitle.srt",
                    "plan_path": "plan.json",
                },
            )
        )
        runner = ProjectRunner(store)

        run = runner._create_run("project-1", "initial")

        document = store.load("project-1")
        self.assertEqual(run.status, "completed")
        self.assertIsNone(document["active_run"])
        self.assertEqual(document["last_run"]["stages"], [])
        self.assertIsNotNone(document["last_run"]["finished_at"])

    def test_expired_running_step_can_be_claimed_by_a_new_worker(self) -> None:
        store = _StoreStub(_session())
        runner = ProjectRunner(store)
        run = runner._create_run("project-1", "initial")
        document = store.load("project-1")
        step = document["active_run"]["stages"][0]
        step.update(
            status="running",
            lease_owner="worker-old",
            lease_expires_at="2000-01-01T00:00:00+00:00",
        )
        store.save(document)

        claimed = runner.claim_step(run.id, step["stage"], "worker-new")

        updated = store.load("project-1")["active_run"]
        self.assertTrue(claimed)
        self.assertEqual(updated["lease_owner"], "worker-new")
        self.assertEqual(updated["stages"][0]["lease_owner"], "worker-new")

    def test_live_running_step_stays_locked(self) -> None:
        store = _StoreStub(_session())
        runner = ProjectRunner(store)
        run = runner._create_run("project-1", "initial")
        document = store.load("project-1")
        step = document["active_run"]["stages"][0]
        step.update(
            status="running",
            lease_owner="worker-live",
            lease_expires_at="2099-01-01T00:00:00+00:00",
        )
        store.save(document)

        self.assertIsNone(runner.next_pending_step(run.id))
        self.assertFalse(runner.claim_step(run.id, step["stage"], "worker-other"))

    def test_finish_step_requires_current_worker(self) -> None:
        store = _StoreStub(_session())
        runner = ProjectRunner(store)
        run = runner._create_run("project-1", "initial")
        stage = store.load("project-1")["active_run"]["stages"][0]["stage"]
        self.assertTrue(runner.claim_step(run.id, stage, "worker-current"))

        self.assertFalse(
            runner.finish_step(run.id, stage, worker_id="worker-stale")
        )
        self.assertTrue(
            runner.finish_step(run.id, stage, worker_id="worker-current")
        )
        step = store.load("project-1")["active_run"]["stages"][0]
        self.assertEqual(step["status"], "completed")
        self.assertIsNone(step["lease_owner"])


if __name__ == "__main__":
    unittest.main()
