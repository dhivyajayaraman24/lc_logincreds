"""Runtime preview configuration for the demo account boundary."""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import urlparse

from pydantic import Field, ValidationError, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class PreviewConfigError(RuntimeError):
    """Raised when required preview configuration is missing or invalid."""


@dataclass(frozen=True)
class DemoAccount:
    """Configured credentials exposed only through gated preview APIs."""

    label: str
    email: str
    password: str


@dataclass(frozen=True)
class PreviewConfig:
    """Validated preview runtime configuration."""

    account: DemoAccount
    origin: str
    host: str


class PreviewSettings(BaseSettings):
    """Environment-backed settings for the private preview APIs."""

    model_config = SettingsConfigDict(extra="ignore")

    demo_email: str = Field(min_length=1, validation_alias="DEMO_EMAIL")
    demo_password: str = Field(
        min_length=1,
        validation_alias="DEMO_PASSWORD",
    )
    preview_origin: str = Field(
        min_length=1,
        validation_alias="PREVIEW_ORIGIN",
    )

    @field_validator("preview_origin")
    @classmethod
    def validate_preview_origin(cls, value: str) -> str:
        """Require PREVIEW_ORIGIN to be a canonical HTTP(S) origin."""

        _preview_host(value)
        return value


def _preview_host(origin: str) -> str:
    parsed_origin = urlparse(origin)
    if (
        parsed_origin.scheme not in {"http", "https"}
        or parsed_origin.netloc == ""
        or parsed_origin.path not in {"", "/"}
        or parsed_origin.params
        or parsed_origin.query
        or parsed_origin.fragment
    ):
        raise PreviewConfigError("PREVIEW_ORIGIN must be a canonical origin.")

    return parsed_origin.netloc


def get_preview_config() -> PreviewConfig:
    """Load the single runtime account definition used by sign-in APIs."""

    try:
        settings = PreviewSettings()
    except ValidationError as exc:
        raise PreviewConfigError(
            "Preview configuration is missing or invalid.",
        ) from exc

    return PreviewConfig(
        account=DemoAccount(
            label="Demo",
            email=settings.demo_email,
            password=settings.demo_password,
        ),
        origin=settings.preview_origin,
        host=_preview_host(settings.preview_origin),
    )
