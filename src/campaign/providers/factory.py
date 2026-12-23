from campaign.core.config import settings
from campaign.providers.base import ContentProvider
from campaign.providers.llm_gate import LlmGateProvider, ProviderConfigurationError
from campaign.providers.mock import MockProvider


def get_provider() -> ContentProvider:
    if settings.llm_provider == "mock":
        return MockProvider()
    if settings.llm_provider == "llm-gate":
        return LlmGateProvider()
    raise ProviderConfigurationError(
        f"Unsupported LLM_PROVIDER: {settings.llm_provider}"
    )

