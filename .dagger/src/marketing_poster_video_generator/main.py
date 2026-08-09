from __future__ import annotations

import dagger
from dagger import field, function, object_type
from dagger_cd import DaggerCdPipeline, ImageSpec, TargetSpec


REGISTRY = "icr.imespro.ai"
COMPONENT = "marketing-poster-video-generator"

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
class ImageBuildResult:
    component: str = field()
    candidate_ref: str = field()
    candidate_digest: str = field()
    release_ref: str = field()
    source_repo: str = field()
    source_branch: str = field()
    source_commit: str = field()
    pipeline_created: str = field()


@object_type
class MarketingPosterVideoGenerator:
    @function
    async def check(self, source: dagger.Directory) -> None:
        await self._pipeline().check(source)
        checks = dag.container().from_("python:3.12-slim").with_directory("/src", source).with_workdir("/src")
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
        checks = checks.with_exec(["ruff", "check", "src", "tests", "--select", "E4,E7,E9,F"])
        checks = checks.with_exec(["pytest", "-q"])
        await checks.sync()

    @function
    async def publish_releases(
        self,
        source: dagger.Directory,
        target: str,
        environment: str,
        registry_username: str,
        registry_password: dagger.Secret,
        commit_sha: str,
        pipeline_created: str,
        source_repo: str = "",
        source_branch: str = "",
        registry: str = REGISTRY,
        component: str = "",
    ) -> list[ImageBuildResult]:
        results = await self._pipeline().publish_candidates(
            source=source,
            target=target,
            environment=environment,
            registry_username=registry_username,
            registry_password=registry_password,
            commit_sha=commit_sha,
            pipeline_created=pipeline_created,
            source_repo=source_repo,
            source_branch=source_branch,
            registry=registry,
            component=component,
        )
        return [ImageBuildResult(**result.__dict__) for result in results]

    @function
    async def deploy(
        self,
        target: str,
        environment: str,
        registry_username: str,
        registry_password: dagger.Secret,
        kubeconfig: dagger.Secret,
        commit_sha: str,
        pipeline_created: str,
        registry: str = REGISTRY,
        helper_registry: str = REGISTRY,
        deploy_registry: str = "",
        deploy_registry_insecure: bool = False,
        component: str = "",
    ) -> None:
        await self._pipeline().deploy(
            target=target,
            environment=environment,
            promotion_username=registry_username,
            promotion_password=registry_password,
            helper_registry_username=registry_username,
            helper_registry_password=registry_password,
            kubeconfig=kubeconfig,
            commit_sha=commit_sha,
            pipeline_created=pipeline_created,
            registry=registry,
            helper_registry=helper_registry,
            promotion_registry=deploy_registry,
            promotion_registry_insecure=deploy_registry_insecure,
            component=component,
        )

    def _pipeline(self) -> DaggerCdPipeline:
        return DaggerCdPipeline(
            images=[
                ImageSpec(
                    component=COMPONENT,
                    containerfile="Containerfile",
                    candidate_project="gdu",
                    release_project="gdu",
                    release_lane="develop",
                    image_repository=COMPONENT,
                    image_policy=COMPONENT,
                    helm_release=COMPONENT,
                    target="gdu",
                    workloads=(
                        "deployment/marketing-poster-video-generator-marketing-poster-video-generator",
                        "deployment/marketing-poster-video-generator-worker",
                    ),
                ),
                ImageSpec(
                    component=COMPONENT,
                    containerfile="Containerfile",
                    candidate_project="gdu-prod",
                    release_project="gdu-prod",
                    release_lane="production",
                    image_repository=COMPONENT,
                    image_policy=COMPONENT,
                    helm_release=COMPONENT,
                    target="gdu-prod",
                    workloads=(
                        "deployment/marketing-poster-video-generator-marketing-poster-video-generator",
                        "deployment/marketing-poster-video-generator-worker",
                    ),
                ),
            ],
            targets=[
                TargetSpec(
                    target="gdu",
                    environment="develop",
                    namespace="gdu",
                    kustomizations=(COMPONENT,),
                    image_repositories=(COMPONENT,),
                    image_policies=(COMPONENT,),
                    helm_releases=(COMPONENT,),
                    workloads=(
                        "deployment/marketing-poster-video-generator-marketing-poster-video-generator",
                        "deployment/marketing-poster-video-generator-worker",
                    ),
                ),
                TargetSpec(
                    target="gdu-prod",
                    environment="production",
                    namespace="gdu-prod",
                    kustomizations=(COMPONENT,),
                    image_repositories=(COMPONENT,),
                    image_policies=(COMPONENT,),
                    helm_releases=(COMPONENT,),
                    workloads=(
                        "deployment/marketing-poster-video-generator-marketing-poster-video-generator",
                        "deployment/marketing-poster-video-generator-worker",
                    ),
                ),
            ],
        )
