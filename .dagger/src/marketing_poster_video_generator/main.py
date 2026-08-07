import dagger
from dagger import dag, function, object_type

@object_type
class MarketingPosterVideoGenerator:
    @function
    async def check(self, source: dagger.Directory) -> str:
        # We don't have tests yet, so just build the container as a check
        await dag.dagger_cd().check(source=source)
        return "OK"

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
