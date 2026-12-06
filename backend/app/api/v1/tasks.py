"""HTTP endpoints for task CRUD operations."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_session
from app.models.task import TaskStatus
from app.repositories.task_repository import TaskRepository
from app.schemas.task import EpicDecomposeRequest, TaskCreate, TaskRead, TaskUpdate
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
    session: AsyncSession = Depends(get_session),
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
    session: AsyncSession = Depends(get_session),
    service: AIDecomposerService = Depends(get_ai_decomposer),
) -> list[TaskRead]:
    """Break the epic into atomic subtasks with the LLM and save them as ``todo`` tasks."""
    repository = TaskRepository(session)
    subtasks = await service.decompose(title=payload.title, description=payload.description)
    created = await repository.create_many(
        [
            TaskCreate(title=subtask.title, description=subtask.description, status=TaskStatus.TODO)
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
    session: AsyncSession = Depends(get_session),
) -> list[TaskRead]:
    """Return all tasks, optionally filtered by status, newest first."""
    repository = TaskRepository(session)
    tasks = await repository.list(status=status_filter)
    return [TaskRead.model_validate(task) for task in tasks]


@router.get(
    "/{task_id}",
    response_model=TaskRead,
    summary="Get a task",
)
async def get_task(
    task_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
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
    session: AsyncSession = Depends(get_session),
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
    session: AsyncSession = Depends(get_session),
) -> None:
    """Delete a task by its identifier."""
    repository = TaskRepository(session)
    task = await repository.get_by_id(task_id)
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    await repository.delete(task)
