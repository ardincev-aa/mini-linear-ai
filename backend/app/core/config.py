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


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
