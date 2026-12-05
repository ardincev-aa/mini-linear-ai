"""Integration tests for the task CRUD API (backed by in-memory SQLite)."""

import uuid

from httpx import AsyncClient


def _create_payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "title": "Write the plan",
        "description": "Q4 planning",
        "status": "backlog",
    }
    payload.update(overrides)
    return payload


async def test_create_task_returns_201_and_persists(db_client: AsyncClient) -> None:
    response = await db_client.post("/api/v1/tasks", json=_create_payload())
    assert response.status_code == 201
    body = response.json()
    assert body["title"] == "Write the plan"
    assert body["description"] == "Q4 planning"
    assert body["status"] == "backlog"
    assert body["id"]
    assert body["created_at"]


async def test_create_task_defaults(db_client: AsyncClient) -> None:
    response = await db_client.post("/api/v1/tasks", json={"title": "Minimal task"})
    assert response.status_code == 201
    body = response.json()
    assert body["description"] is None
    assert body["status"] == "backlog"


async def test_create_task_rejects_empty_title(db_client: AsyncClient) -> None:
    response = await db_client.post("/api/v1/tasks", json={"title": ""})
    assert response.status_code == 422


async def test_list_tasks_empty(db_client: AsyncClient) -> None:
    response = await db_client.get("/api/v1/tasks")
    assert response.status_code == 200
    assert response.json() == []


async def test_list_tasks_returns_created(db_client: AsyncClient) -> None:
    await db_client.post("/api/v1/tasks", json=_create_payload(title="First"))
    await db_client.post("/api/v1/tasks", json=_create_payload(title="Second"))
    response = await db_client.get("/api/v1/tasks")
    assert response.status_code == 200
    titles = {task["title"] for task in response.json()}
    assert titles == {"First", "Second"}


async def test_list_tasks_filter_by_status(db_client: AsyncClient) -> None:
    await db_client.post("/api/v1/tasks", json=_create_payload(title="A", status="backlog"))
    await db_client.post("/api/v1/tasks", json=_create_payload(title="B", status="done"))
    response = await db_client.get("/api/v1/tasks", params={"status": "done"})
    assert response.status_code == 200
    body = response.json()
    assert len(body) == 1
    assert body[0]["title"] == "B"
    assert body[0]["status"] == "done"


async def test_list_tasks_invalid_status_rejected(db_client: AsyncClient) -> None:
    response = await db_client.get("/api/v1/tasks", params={"status": "not-a-status"})
    assert response.status_code == 422


async def test_get_task_by_id(db_client: AsyncClient) -> None:
    created = (await db_client.post("/api/v1/tasks", json=_create_payload())).json()
    response = await db_client.get(f"/api/v1/tasks/{created['id']}")
    assert response.status_code == 200
    assert response.json()["id"] == created["id"]
    assert response.json()["title"] == "Write the plan"


async def test_get_task_not_found(db_client: AsyncClient) -> None:
    response = await db_client.get(f"/api/v1/tasks/{uuid.uuid4()}")
    assert response.status_code == 404


async def test_get_task_invalid_uuid(db_client: AsyncClient) -> None:
    response = await db_client.get("/api/v1/tasks/not-a-uuid")
    assert response.status_code == 422


async def test_update_task_partial(db_client: AsyncClient) -> None:
    created = (await db_client.post("/api/v1/tasks", json=_create_payload())).json()
    response = await db_client.patch(
        f"/api/v1/tasks/{created['id']}",
        json={"status": "in_progress"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "in_progress"
    # Untouched fields are preserved.
    assert body["title"] == "Write the plan"
    assert body["description"] == "Q4 planning"


async def test_update_task_clears_description(db_client: AsyncClient) -> None:
    created = (await db_client.post("/api/v1/tasks", json=_create_payload())).json()
    response = await db_client.patch(
        f"/api/v1/tasks/{created['id']}",
        json={"description": None},
    )
    assert response.status_code == 200
    assert response.json()["description"] is None


async def test_update_task_not_found(db_client: AsyncClient) -> None:
    response = await db_client.patch(f"/api/v1/tasks/{uuid.uuid4()}", json={"title": "X"})
    assert response.status_code == 404


async def test_delete_task(db_client: AsyncClient) -> None:
    created = (await db_client.post("/api/v1/tasks", json=_create_payload())).json()
    response = await db_client.delete(f"/api/v1/tasks/{created['id']}")
    assert response.status_code == 204
    assert response.content == b""
    # Subsequent GET returns 404.
    assert (await db_client.get(f"/api/v1/tasks/{created['id']}")).status_code == 404


async def test_delete_task_not_found(db_client: AsyncClient) -> None:
    response = await db_client.delete(f"/api/v1/tasks/{uuid.uuid4()}")
    assert response.status_code == 404
