"""HTTP endpoints for task CRUD operations."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from openai import OpenAIError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.task import TaskStatus
from app.repositories.task_repository import TaskRepository
from app.schemas.task import (
    EpicDecomposeRequest,
    TaskCreate,
    TaskPriority,
    TaskRead,
    TaskUpdate,
)
from app.services.ai_decomposer import AIDecomposerService

router = APIRouter(prefix="/tasks", tags=["tasks"])


def get_ai_decomposer() -> AIDecomposerService:
    """FastAPI dependency providing the AI decomposer service (overridable in tests)."""
    return AIDecomposerService()


@router.post(
    "",
    response_model=TaskRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a task",
)
async def create_task(
    payload: TaskCreate,
    session: AsyncSession = Depends(get_db),
) -> TaskRead:
    """Create a new task and return the persisted representation."""
    repository = TaskRepository(session)
    task = await repository.create(payload)
    return TaskRead.model_validate(task)


@router.post(
    "/decompose",
    response_model=list[TaskRead],
    status_code=status.HTTP_201_CREATED,
    summary="Decompose an epic into AI-generated subtasks",
)
async def decompose_epic(
    payload: EpicDecomposeRequest,
    session: AsyncSession = Depends(get_db),
    service: AIDecomposerService = Depends(get_ai_decomposer),
) -> list[TaskRead]:
    """Break the epic into atomic subtasks with the LLM and save them as ``todo`` tasks.

    The LLM also assigns each subtask a priority (``low``/``medium``/``high``/
    ``urgent``), which is persisted as-is; ``status`` stays ``todo`` because the
    generated work has not been scheduled yet.

    Error handling: when the LLM endpoint is unreachable or errors out, an
    ``openai.OpenAIError`` surfaces as **503** (service unavailable); if the LLM
    answers but violates the Structured Outputs contract, a ``ValueError`` from
    the service becomes **502** (bad gateway).
    """
    repository = TaskRepository(session)
    try:
        subtasks = await service.decompose(title=payload.title, description=payload.description)
    except OpenAIError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="LLM недоступен: проверьте, что LM Studio запущен, и повторите попытку",
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="LLM вернул некорректную декомпозицию, попробуйте переформулировать эпик",
        ) from exc
    created = await repository.create_many(
        [
            TaskCreate(
                title=subtask.title,
                description=subtask.description,
                status=TaskStatus.TODO,
                priority=subtask.priority,
            )
            for subtask in subtasks
        ]
    )
    return [TaskRead.model_validate(task) for task in created]


@router.get(
    "",
    response_model=list[TaskRead],
    summary="List tasks",
)
async def list_tasks(
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    priority_filter: TaskPriority | None = Query(default=None, alias="priority"),
    session: AsyncSession = Depends(get_db),
) -> list[TaskRead]:
    """Return all tasks, optionally filtered by status and/or priority, newest first.

    Both filters are plain query parameters (``?status=``, ``?priority=``); the
    ``TaskStatus``/``TaskPriority`` types make FastAPI reject unknown values
    with a 422 before the request reaches the repository.
    """
    repository = TaskRepository(session)
    tasks = await repository.list(status=status_filter, priority=priority_filter)
    return [TaskRead.model_validate(task) for task in tasks]


@router.get(
    "/{task_id}",
    response_model=TaskRead,
    summary="Get a task",
)
async def get_task(
    task_id: uuid.UUID,
    session: AsyncSession = Depends(get_db),
) -> TaskRead:
    """Fetch a single task by its identifier."""
    repository = TaskRepository(session)
    task = await repository.get_by_id(task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return TaskRead.model_validate(task)


@router.patch(
    "/{task_id}",
    response_model=TaskRead,
    summary="Update a task",
)
async def update_task(
    task_id: uuid.UUID,
    payload: TaskUpdate,
    session: AsyncSession = Depends(get_db),
) -> TaskRead:
    """Apply a partial update to an existing task."""
    repository = TaskRepository(session)
    task = await repository.get_by_id(task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    updated = await repository.update(task, payload)
    return TaskRead.model_validate(updated)


@router.delete(
    "/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a task",
)
async def delete_task(
    task_id: uuid.UUID,
    session: AsyncSession = Depends(get_db),
) -> None:
    """Delete a task by its identifier."""
    repository = TaskRepository(session)
    task = await repository.get_by_id(task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    await repository.delete(task)
