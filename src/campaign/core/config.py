import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    app_name: str
    app_version: str
    llm_provider: str
    llm_gate_base_url: str
    llm_gate_api_key: str
    llm_gate_model: str
    llm_gate_json_mode: bool
    llm_timeout_seconds: float
    unsplash_access_key: str
    curated_assets_dir: str
    image_gen_model: str
    image_llm_base_url: str
    image_llm_api_key: str
    image_image_model: str
    image_generation_timeout_sec: float
    cf_account_id: str
    cf_api_token: str
    cf_image_model: str
    cf_image_steps: int
    cloudflare_image_only: bool
    service_api_key: str
    artifact_db_path: str
    gotenberg_base_url: str
    design_review_attempts: int


settings = Settings(
    app_name=os.getenv("APP_NAME", "GDU AI Campaign Service"),
    app_version=os.getenv("APP_VERSION", "0.2.0"),
    llm_provider=os.getenv("LLM_PROVIDER", "mock").strip().lower(),
    llm_gate_base_url=os.getenv("LLM_GATE_BASE_URL", "").rstrip("/"),
    llm_gate_api_key=os.getenv("LLM_GATE_API_KEY", ""),
    llm_gate_model=os.getenv("LLM_GATE_MODEL", ""),
    llm_gate_json_mode=(
        os.getenv("LLM_GATE_JSON_MODE", "true").strip().lower()
        in {"1", "true", "yes", "on"}
    ),
    llm_timeout_seconds=float(os.getenv("LLM_TIMEOUT_SECONDS", "45")),
    unsplash_access_key=os.getenv("UNSPLASH_ACCESS_KEY", "").strip(),
    curated_assets_dir=os.getenv("CURATED_ASSETS_DIR", "./assets/curated").strip(),
    image_gen_model=os.getenv("IMAGE_GEN_MODEL", "").strip(),
    image_llm_base_url=os.getenv("IMAGE_LLM_BASE_URL", "").strip().rstrip("/"),
    image_llm_api_key=os.getenv("IMAGE_LLM_API_KEY", "").strip(),
    image_image_model=os.getenv("IMAGE_IMAGE_MODEL", "").strip(),
    image_generation_timeout_sec=max(
        5.0, float(os.getenv("IMAGE_GENERATION_TIMEOUT_SEC", "300"))
    ),
    cf_account_id=os.getenv("CF_ACCOUNT_ID", "").strip(),
    cf_api_token=os.getenv("CF_API_TOKEN", "").strip(),
    cf_image_model=os.getenv("CF_IMAGE_MODEL", "@cf/black-forest-labs/flux-1-schnell").strip(),
    cf_image_steps=max(1, min(8, int(os.getenv("CF_IMAGE_STEPS", "4")))),
    cloudflare_image_only=(
        os.getenv("CLOUDFLARE_IMAGE_ONLY", "false").strip().lower()
        in {"1", "true", "yes", "on"}
    ),
    service_api_key=os.getenv("SERVICE_API_KEY", ""),
    artifact_db_path=os.getenv(
        "ARTIFACT_DB_PATH", "./data/ai_campaign_artifacts.sqlite3"
    ),
    gotenberg_base_url=os.getenv(
        "GOTENBERG_BASE_URL", "http://gotenberg:3000"
    ).rstrip("/"),
    design_review_attempts=max(
      1, min(3, int(os.getenv("DESIGN_REVIEW_ATTEMPTS", "3")))
    ),
)

