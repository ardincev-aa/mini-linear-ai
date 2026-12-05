"""Data-access layer for :class:`~app.models.task.Task` entities.

The repository owns all SQLAlchemy interaction for tasks. It is deliberately
thin: it maps the Pydantic schemas onto ORM objects and commits the unit of
work, while the API layer stays responsible for HTTP concerns (status codes,
404s, serialization).
"""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.task import Task, TaskStatus
from app.schemas.task import TaskCreate, TaskUpdate


class TaskRepository:
    """CRUD operations for tasks backed by an :class:`AsyncSession`."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, data: TaskCreate) -> Task:
        """Insert a new task and return the persisted instance."""
        task = Task(
            title=data.title,
            description=data.description,
            status=data.status,
        )
        self._session.add(task)
        await self._session.commit()
        await self._session.refresh(task)
        return task

    async def get_by_id(self, task_id: uuid.UUID) -> Task | None:
        """Return the task with the given primary key, or ``None``."""
        return await self._session.get(Task, task_id)

    async def list(self, status: TaskStatus | None = None) -> list[Task]:
        """Return tasks, optionally filtered by status, newest first."""
        stmt = select(Task)
        if status is not None:
            stmt = stmt.where(Task.status == status)
        stmt = stmt.order_by(Task.created_at.desc())
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def update(self, task: Task, data: TaskUpdate) -> Task:
        """Apply a partial update to ``task`` and persist the changes.

        Only fields explicitly present in the payload are touched
        (``exclude_unset``), so omitting a field leaves it unchanged while
        sending ``null`` for ``description`` clears it.
        """
        update_data = data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(task, field, value)
        await self._session.commit()
        await self._session.refresh(task)
        return task

    async def delete(self, task: Task) -> None:
        """Remove the task from the database."""
        await self._session.delete(task)
        await self._session.commit()
