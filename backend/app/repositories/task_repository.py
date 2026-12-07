"""Data-access layer for :class:`~app.models.task.Task` entities.

The repository owns all SQLAlchemy interaction for tasks. It is deliberately
thin: it maps the Pydantic schemas onto ORM objects and flushes them, while
the ``get_db`` dependency owns commit/rollback and the API layer stays
responsible for HTTP concerns (status codes, 404s, serialization).
"""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.task import Task, TaskStatus
from app.schemas.task import TaskCreate, TaskPriority, TaskUpdate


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
            priority=data.priority,
        )
        self._session.add(task)
        await self._session.flush()
        await self._session.refresh(task)
        return task

    async def create_many(self, data: list[TaskCreate]) -> list[Task]:
        """Insert several tasks in a single transaction (all-or-nothing)."""
        tasks = [
            Task(
                title=item.title,
                description=item.description,
                status=item.status,
                priority=item.priority,
            )
            for item in data
        ]
        self._session.add_all(tasks)
        await self._session.flush()
        for task in tasks:
            await self._session.refresh(task)
        return tasks

    async def get_by_id(self, task_id: uuid.UUID) -> Task | None:
        """Return the task with the given primary key, or ``None``."""
        return await self._session.get(Task, task_id)

    async def list(
        self,
        status: TaskStatus | None = None,
        priority: TaskPriority | None = None,
    ) -> list[Task]:
        """Return tasks, optionally filtered by status and/or priority, newest first."""
        stmt = select(Task)
        if status is not None:
            stmt = stmt.where(Task.status == status)
        if priority is not None:
            stmt = stmt.where(Task.priority == priority)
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
        await self._session.flush()
        await self._session.refresh(task)
        return task

    async def delete(self, task: Task) -> None:
        """Remove the task from the database."""
        await self._session.delete(task)
        await self._session.flush()
