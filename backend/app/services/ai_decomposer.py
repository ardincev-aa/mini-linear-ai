"""Service that decomposes an epic into atomic subtasks using a local LLM.

Uses the OpenAI SDK in Structured Outputs mode: the Pydantic model
``SubtasksResponse`` doubles as the JSON-schema contract sent to the model
and as validation for its answer, so the caller always receives typed objects.
Every subtask carries a ``priority`` the LLM picks from the closed set of
``low``/``medium``/``high``/``urgent`` defined by :data:`app.schemas.task.TaskPriority`.
"""

from openai import AsyncOpenAI
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.schemas.task import TaskPriority

_CLIENT: AsyncOpenAI | None = None

# Priority rubric shared by the system prompt and the JSON-schema field
# description, so the model gets the same wording from both places.
_PRIORITY_RULES = (
    "Priority rubric: "
    "urgent - the subtask blocks other subtasks or sits on the critical path; "
    "high - important work that blocks nothing; "
    "medium - regular planned work; "
    "low - cosmetics, nice-to-haves and technical debt."
)


class Subtask(BaseModel):
    """One atomic subtask produced by the LLM."""

    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    priority: TaskPriority = Field(
        description=(
            "Urgency of the subtask: one of low, medium, high, urgent. "
            f"{_PRIORITY_RULES}"
        )
    )


class SubtasksResponse(BaseModel):
    """Structured output contract for epic decomposition: 3-5 atomic subtasks."""

    subtasks: list[Subtask] = Field(min_length=3, max_length=5)


def get_llm_client() -> AsyncOpenAI:
    """Return a lazily created shared async client for the LLM endpoint.

    The client is cached at module level so tests can replace it via monkeypatch
    while production code reuses one connection pool.
    """
    global _CLIENT
    if _CLIENT is None:
        settings = get_settings()
        _CLIENT = AsyncOpenAI(base_url=settings.llm_base_url, api_key=settings.llm_api_key)
    return _CLIENT


class AIDecomposerService:
    """Breaks an epic down into 3-5 atomic subtasks with a Structured Output LLM call."""

    def __init__(self, client: AsyncOpenAI | None = None) -> None:
        self._client = client or get_llm_client()
        self._model_name = get_settings().llm_model_name

    async def decompose(self, title: str, description: str | None) -> list[Subtask]:
        """Ask the LLM to split ``title``/``description`` into prioritised subtasks."""
        system_prompt = (
            "You are a project manager. Decompose the epic provided by the user "
            "into 3-5 atomic, independently implementable subtasks. Every title "
            "must be short and actionable; do not invent extra fields. "
            "Assign every subtask a priority from the set low/medium/high/urgent. "
            f"{_PRIORITY_RULES}"
        )
        if description is None:
            user_content = f"Epic title: {title}"
        else:
            user_content = f"{description}\nEpic title: {title}"

        completion = await self._client.beta.chat.completions.parse(
            model=self._model_name,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_content},
            ],
            response_format=SubtasksResponse,
        )

        result = completion.choices[0].message.parsed
        if result is None:  # the model refused to produce a structured answer
            raise ValueError("LLM did not return a valid decomposition")
        return result.subtasks