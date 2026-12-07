from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables and the .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "mini-linear-api"
    debug: bool = False
    database_url: str = "postgresql+asyncpg://app_user:app_password@localhost:5432/mini_linear"
    # Local OpenAI-compatible LLM endpoint (e.g. LM Studio)
    llm_base_url: str = "http://localhost:1234/v1"
    llm_model_name: str = "qwen4-35b-a3b"
    llm_api_key: str = "lm-studio"
    # Allowed CORS origins: 5173 — Vite dev server, 3000 — docker-frontend из docker-compose.yml
    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:3000"]


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
