import uuid
from datetime import UTC, datetime

from httpx import AsyncClient

from app.models import Task, TaskStatus
from app.schemas import TaskCreate, TaskRead


async def test_health_check(client: AsyncClient) -> None:
    response = await client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_task_table_columns() -> None:
    columns = set(Task.__table__.columns.keys())
    assert columns == {"id", "title", "description", "status", "created_at"}


def test_task_status_values() -> None:
    assert {status.value for status in TaskStatus} == {
        "backlog",
        "todo",
        "in_progress",
        "done",
        "canceled",
    }


def test_task_create_defaults() -> None:
    payload = TaskCreate(title="Write the plan")
    assert payload.status is TaskStatus.BACKLOG
    assert payload.description is None


def test_task_read_from_orm() -> None:
    task = Task(
        id=uuid.uuid4(),
        title="Write the plan",
        description="Q4 planning",
        status=TaskStatus.TODO,
        created_at=datetime.now(UTC),
    )
    payload = TaskRead.model_validate(task)
    assert payload.id == task.id
    assert payload.title == "Write the plan"
    assert payload.status is TaskStatus.TODO
