from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from database import Task, TaskStatus
from models import TaskCreate, TaskResponse, TaskListItem
from typing import List, Optional
from datetime import datetime
import uuid

class TaskService:
    
    @staticmethod
    def create_task(db: Session, task_data: TaskCreate) -> TaskResponse:
        """Create a new task"""
        db_task = Task(
            id=uuid.uuid4(),
            name=task_data.name,
            prompt=task_data.prompt,
            scheduled_for=task_data.scheduled_for,
            parent_task_id=task_data.parent_task_id
        )
        db.add(db_task)
        db.commit()
        db.refresh(db_task)
        return TaskResponse.model_validate(db_task)
    
    @staticmethod
    def get_tasks(db: Session) -> List[TaskListItem]:
        """Get all tasks ordered by created_at DESC"""
        tasks = db.query(Task).order_by(Task.created_at.desc()).all()
        return [TaskListItem.model_validate(task) for task in tasks]
    
    @staticmethod
    def get_task_by_id(db: Session, task_id: uuid.UUID) -> Optional[TaskResponse]:
        """Get a task by its ID"""
        task = db.query(Task).filter(Task.id == task_id).first()
        if task:
            return TaskResponse.model_validate(task)
        return None
    
    @staticmethod
    def get_next_eligible_task(db: Session) -> Optional[Task]:
        """Get the next eligible task for execution - either immediate or scheduled for now/past"""
        now = datetime.utcnow()
        
        task = db.query(Task).filter(
            and_(
                Task.status == TaskStatus.PENDING,
                or_(
                    Task.scheduled_for.is_(None),
                    Task.scheduled_for <= now
                )
            )
        ).order_by(Task.created_at).first()
        
        return task
    
    @staticmethod
    def start_task_execution(db: Session, task: Task) -> bool:
        """Atomically start task execution"""
        # Check if any task is currently running
        running_task = db.query(Task).filter(Task.status == TaskStatus.RUNNING).first()
        if running_task:
            return False
        
        # Start the task
        task.status = TaskStatus.RUNNING
        task.started_at = datetime.utcnow()
        db.commit()
        return True
    
    @staticmethod
    def complete_task(db: Session, task_id: uuid.UUID, output: str):
        """Mark task as completed with output"""
        task = db.query(Task).filter(Task.id == task_id).first()
        if task:
            task.status = TaskStatus.COMPLETED
            task.output = output
            task.finished_at = datetime.utcnow()
            db.commit()
    
    @staticmethod
    def fail_task(db: Session, task_id: uuid.UUID, error: str):
        """Mark task as failed with error message"""
        task = db.query(Task).filter(Task.id == task_id).first()
        if task:
            task.status = TaskStatus.FAILED
            task.error = error
            task.finished_at = datetime.utcnow()
            db.commit()
    
    @staticmethod
    def cancel_task(db: Session, task_id: uuid.UUID) -> bool:
        """Cancel a task if it's still pending or scheduled"""
        task = db.query(Task).filter(Task.id == task_id).first()
        if not task:
            return False
            
        # Only allow cancelling pending tasks
        if task.status != TaskStatus.PENDING:
            return False
            
        task.status = TaskStatus.CANCELLED
        task.finished_at = datetime.utcnow()
        db.commit()
        return True
