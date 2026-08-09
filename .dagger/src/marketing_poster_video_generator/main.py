import dagger
from dagger import dag, function, object_type


CI_TEST_ENV = {
    "DATABASE_URL": "sqlite:////tmp/edu_media_ci.sqlite",
    "ARTIFACT_STORAGE_ROOT": "/tmp/edu-media-ci/artifacts",
    "REDIS_URL": "redis://:ci-only@127.0.0.1:6379/0",
    "TASKIQ_BROKER_URL": "redis://:ci-only@127.0.0.1:6379/0",
    "MINIO_ENDPOINT": "http://127.0.0.1:9000",
    "MINIO_BUCKET_NAME": "edu-media-ci",
    "MINIO_ACCESS_KEY": "ci-only",
    "MINIO_SECRET_KEY": "ci-only",
    "MINIO_REGION": "us-east-1",
    "CURSOR_SIGNING_SECRET": "ci-only-signing-secret-32-bytes-minimum",
    "VIDEO_LLM_BASE_URL": "http://video-llm.invalid/v1",
    "VIDEO_LLM_API_KEY": "ci-only",
    "VIDEO_VLM_MODEL_NAME": "video-vlm-model",
    "VIDEO_SCRIPT_LLM_MODEL_NAME": "video-script-model",
    "VIDEO_OVERLAY_LLM_MODEL_NAME": "video-overlay-model",
    "VIDEO_OVERLAY_LLM_TIMEOUT_SEC": "180",
    "POSTER_LLM_BASE_URL": "http://poster-llm.invalid/v1",
    "POSTER_LLM_API_KEY": "ci-only",
    "TTS_BASE_URL": "http://tts.invalid:4001",
    "TTS_REFERENCE_AUDIO_PATH": "/tmp/tts-reference.wav",
    "TTS_REFERENCE_TEXT": "CI-only reference audio text",
}


@object_type
class MarketingPosterVideoGenerator:
    @function
    async def check(self, source: dagger.Directory) -> str:
        await dag.dagger_cd().check(source=source)
        checks = (
            dag.container()
            .from_("python:3.12-slim")
            .with_directory("/src", source)
            .with_workdir("/src")
        )
        for name, value in CI_TEST_ENV.items():
            checks = checks.with_env_variable(name, value)
        checks = checks.with_exec(
            [
                "bash",
                "-ceu",
                "apt-get update && apt-get install -y --no-install-recommends libxcb1 libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*",
            ]
        )
        checks = checks.with_exec(
            ["python", "-m", "pip", "install", "--no-cache-dir", ".[worker]", "pytest", "ruff"]
        )
        # Keep CI focused on correctness diagnostics. The project has a legacy
        # style backlog; syntax and undefined-name failures remain tripwires.
        checks = checks.with_exec(
            ["ruff", "check", "src", "tests", "--select", "E4,E7,E9,F"]
        )
        checks = checks.with_exec(["pytest", "-q"])
        return await checks.stdout()

    @function
    async def build(
        self,
        source: dagger.Directory,
        target: str,
        environment: str,
    ) -> str:
        return await dag.dagger_cd().build(
            source=source,
            target=target,
            environment=environment,
            container_file="Containerfile",
            app_name="marketing-poster-video-generator",
        )

    @function
    async def deploy(
        self,
        target: str,
        environment: str,
    ) -> str:
        return await dag.dagger_cd().deploy(
            target=target,
            environment=environment,
            app_name="marketing-poster-video-generator",
        )
