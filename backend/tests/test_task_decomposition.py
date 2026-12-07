"""Unit tests for POST /api/v1/tasks/decompose with a mocked LLM client."""

from collections.abc import Iterator
from contextlib import contextmanager
from types import SimpleNamespace
from typing import cast

import pytest
from httpx import AsyncClient
from openai import AsyncOpenAI, OpenAIError
from pydantic import BaseModel, ValidationError

from app.api.v1.tasks import get_ai_decomposer
from app.core.config import get_settings
from app.main import app
from app.services.ai_decomposer import (
    AIDecomposerService,
    Subtask,
    SubtasksResponse,
)


class _FailingDecomposer(AIDecomposerService):
    """Service double whose ``decompose`` always raises the given error."""

    def __init__(self, failure: Exception) -> None:
        self._failure = failure

    async def decompose(self, title: str, description: str | None) -> list[Subtask]:
        raise self._failure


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
            Subtask(
                title="Design the DB schema",
                description="Draft tables and migrations",
                priority="urgent",
            ),
            Subtask(title="Implement task CRUD API", priority="high"),
            Subtask(
                title="Build the board UI",
                description="Drag and drop columns",
                priority="medium",
            ),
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
    # The LLM-selected priorities survive the round-trip into the API response.
    assert {task["title"]: task["priority"] for task in body} == {
        "Design the DB schema": "urgent",
        "Implement task CRUD API": "high",
        "Build the board UI": "medium",
    }

    # The subtasks are really in the database under the ``todo`` status.
    stored = (await db_client.get("/api/v1/tasks", params={"status": "todo"})).json()
    assert len(stored) == 3
    assert {task["priority"] for task in stored} == {"urgent", "high", "medium"}

    # ...and the persisted priorities are filterable through the API.
    urgent_only = (await db_client.get("/api/v1/tasks", params={"priority": "urgent"})).json()
    assert [task["title"] for task in urgent_only] == ["Design the DB schema"]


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

    # The system prompt asks the model for priorities and explains each level.
    system_content = completions.messages[0]["content"]
    assert completions.messages[0]["role"] == "system"
    assert "priority" in system_content
    for level in ("low", "medium", "high", "urgent"):
        assert level in system_content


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


async def test_decompose_returns_503_when_llm_unreachable(db_client: AsyncClient) -> None:
    """An OpenAI SDK error (LM Studio down / connection refused) must become 503."""
    with _override_decomposer(_FailingDecomposer(OpenAIError("connection refused"))):
        response = await db_client.post(
            "/api/v1/tasks/decompose",
            json={"title": "Ship kanban board"},
        )

    assert response.status_code == 503
    assert "LLM недоступен" in response.json()["detail"]
    # No subtasks were created despite the failed decomposition.
    assert (await db_client.get("/api/v1/tasks")).json() == []


async def test_decompose_returns_502_when_llm_breaks_contract(db_client: AsyncClient) -> None:
    """A ValueError from the service (invalid structured output) must become 502."""
    failure = _FailingDecomposer(ValueError("LLM did not return a valid decomposition"))
    with _override_decomposer(failure):
        response = await db_client.post(
            "/api/v1/tasks/decompose",
            json={"title": "Ship kanban board"},
        )

    assert response.status_code == 502
    # The endpoint failed cleanly and the transaction left nothing behind.
    assert (await db_client.get("/api/v1/tasks")).json() == []


async def test_service_raises_when_model_refuses_to_answer() -> None:
    service, _ = _make_service(None)

    with pytest.raises(ValueError, match="LLM did not return a valid decomposition"):
        await service.decompose(title="Ship kanban board", description=None)


def test_subtask_schema_requires_priority() -> None:
    """The Structured Outputs contract forces the model to pick one of four levels."""
    subtask_schema = SubtasksResponse.model_json_schema()["$defs"]["Subtask"]
    assert subtask_schema["properties"]["priority"]["enum"] == [
        "low",
        "medium",
        "high",
        "urgent",
    ]
    assert "priority" in subtask_schema["required"]

    with pytest.raises(ValidationError):
        Subtask(title="Design the DB schema")
