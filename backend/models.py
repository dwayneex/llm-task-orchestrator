from pydantic import BaseModel, Field
from typing import Optional, Literal
from datetime import datetime
from uuid import UUID

class TaskCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    prompt: str = Field(..., min_length=1)
    scheduled_for: Optional[datetime] = None
    parent_task_id: Optional[UUID] = None

TaskStatusType = Literal['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED']

class TaskResponse(BaseModel):
    id: UUID
    name: str
    prompt: str
    status: TaskStatusType
    created_at: datetime
    scheduled_for: Optional[datetime] = None
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None
    output: Optional[str] = None
    error: Optional[str] = None
    parent_task_id: Optional[UUID] = None

    class Config:
        from_attributes = True

class TaskListItem(BaseModel):
    id: UUID
    name: str
    status: TaskStatusType
    created_at: datetime
    finished_at: Optional[datetime] = None

    class Config:
        from_attributes = True
