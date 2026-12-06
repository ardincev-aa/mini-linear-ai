import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.task import TaskStatus


class TaskBase(BaseModel):
    """Fields shared by the create/read task schemas."""

    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    status: TaskStatus = TaskStatus.BACKLOG


class TaskCreate(TaskBase):
    """Payload for creating a task."""


class TaskRead(TaskBase):
    """Task representation returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime


class TaskUpdate(BaseModel):
    """Payload for partially updating a task (every field is optional)."""

    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    status: TaskStatus | None = None


class EpicDecomposeRequest(BaseModel):
    """Payload for AI-driven decomposition of an epic into subtasks."""

    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
