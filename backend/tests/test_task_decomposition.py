"""Unit tests for POST /api/v1/tasks/decompose with a mocked LLM client."""

from collections.abc import Iterator
from contextlib import contextmanager
from types import SimpleNamespace
from typing import cast

import pytest
from httpx import AsyncClient
from openai import AsyncOpenAI
from pydantic import BaseModel

from app.api.v1.tasks import get_ai_decomposer
from app.core.config import get_settings
from app.main import app
from app.services.ai_decomposer import (
    AIDecomposerService,
    Subtask,
    SubtasksResponse,
)


class _FakeChatCompletions:
    """Duck-typed stand-in for ``client.beta.chat.completions`` in Structured Outputs mode."""

    def __init__(self, parsed: SubtasksResponse | None) -> None:
        self._parsed = parsed
        self.model_name: str | None = None
        self.messages: list[dict[str, str]] = []
        self.response_format: type[BaseModel] | None = None

    async def parse(  # noqa: D102 — test double mirroring the OpenAI SDK signature
        self,
        *,
        model: str,
        messages: list[dict[str, str]],
        response_format: type[BaseModel],
    ) -> SimpleNamespace:
        self.model_name = model
        self.messages = messages
        self.response_format = response_format
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(parsed=self._parsed))]
        )


def _make_service(
    parsed: SubtasksResponse | None,
) -> tuple[AIDecomposerService, _FakeChatCompletions]:
    """Build a real service wired to a fake AsyncOpenAI-shaped client."""
    completions = _FakeChatCompletions(parsed)
    fake_client = SimpleNamespace(
        beta=SimpleNamespace(chat=SimpleNamespace(completions=completions)),
    )
    return AIDecomposerService(client=cast("AsyncOpenAI", fake_client)), completions


@contextmanager
def _override_decomposer(service: AIDecomposerService) -> Iterator[None]:
    """Install ``service`` into FastAPI dependency overrides for its context lifetime."""
    app.dependency_overrides[get_ai_decomposer] = lambda: service
    try:
        yield
    finally:
        app.dependency_overrides.pop(get_ai_decomposer, None)


def _sample_response() -> SubtasksResponse:
    """Three atomic subtasks the fake LLM would return for a kanban epic."""
    return SubtasksResponse(
        subtasks=[
            Subtask(title="Design the DB schema", description="Draft tables and migrations"),
            Subtask(title="Implement task CRUD API"),
            Subtask(title="Build the board UI", description="Drag and drop columns"),
        ]
    )


async def test_decompose_persists_subtasks_as_todo(db_client: AsyncClient) -> None:
    service, _ = _make_service(_sample_response())
    with _override_decomposer(service):
        response = await db_client.post(
            "/api/v1/tasks/decompose",
            json={"title": "Ship kanban board", "description": "Build the Q4 feature"},
        )

    assert response.status_code == 201
    body = response.json()
    assert len(body) == 3
    for task in body:
        assert task["status"] == "todo"
        assert task["id"]
        assert task["created_at"]
    assert {task["title"] for task in body} == {
        "Design the DB schema",
        "Implement task CRUD API",
        "Build the board UI",
    }

    # The subtasks are really in the database under the ``todo`` status.
    stored = (await db_client.get("/api/v1/tasks", params={"status": "todo"})).json()
    assert len(stored) == 3


async def test_decompose_sends_epic_content_to_llm(db_client: AsyncClient) -> None:
    service, completions = _make_service(_sample_response())
    with _override_decomposer(service):
        response = await db_client.post(
            "/api/v1/tasks/decompose",
            json={"title": "Ship kanban board", "description": "Build the Q4 feature"},
        )

    assert response.status_code == 201
    assert completions.model_name == get_settings().llm_model_name
    assert completions.response_format is SubtasksResponse
    user_content = completions.messages[-1]["content"]
    assert "Ship kanban board" in user_content
    assert "Build the Q4 feature" in user_content


async def test_decompose_without_description_still_works(db_client: AsyncClient) -> None:
    service, _ = _make_service(_sample_response())
    with _override_decomposer(service):
        response = await db_client.post(
            "/api/v1/tasks/decompose",
            json={"title": "Ship kanban board"},
        )

    assert response.status_code == 201
    assert len(response.json()) == 3


async def test_decompose_requires_title(db_client: AsyncClient) -> None:
    service, _ = _make_service(_sample_response())
    with _override_decomposer(service):
        response = await db_client.post("/api/v1/tasks/decompose", json={})

    assert response.status_code == 422
    assert (await db_client.get("/api/v1/tasks")).json() == []


async def test_service_raises_when_model_refuses_to_answer() -> None:
    service, _ = _make_service(None)

    with pytest.raises(ValueError, match="LLM did not return a valid decomposition"):
        await service.decompose(title="Ship kanban board", description=None)