from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from database import get_db, create_tables, Task
from services import TaskService
from models import TaskCreate, TaskResponse, TaskListItem
from typing import List
import uuid
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="LLM Task Orchestrator",
    description="A lightweight internal LLM task orchestrator prototype",
    version="1.0.0"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    """Create database tables on startup"""
    try:
        create_tables()
        logger.info("Database tables created successfully")
    except Exception as e:
        logger.error(f"Failed to create database tables: {e}")
        raise

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy"}

@app.post("/tasks", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
async def create_task(
    task_data: TaskCreate,
    db: Session = Depends(get_db)
):
    """
    Create a new task.
    
    - **name**: Task name (required)
    - **prompt**: Natural language instruction for the LLM (required)  
    - **scheduled_for**: When to run the task (optional, runs immediately if omitted)
    - **parent_task_id**: ID of parent task for chaining (optional)
    """
    try:
        # Validate parent task exists if provided
        if task_data.parent_task_id:
            parent_task = db.query(Task).filter(Task.id == task_data.parent_task_id).first()
            if not parent_task:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Parent task not found"
                )
        
        task = TaskService.create_task(db, task_data)
        logger.info(f"Created task {task.id}: {task.name}")
        return task
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating task: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create task"
        )

@app.get("/tasks", response_model=List[TaskListItem])
async def get_tasks(db: Session = Depends(get_db)):
    """
    Get all tasks ordered by creation time (newest first).
    
    Returns a list of tasks with basic information for the task list view.
    """
    try:
        tasks = TaskService.get_tasks(db)
        return tasks
    except Exception as e:
        logger.error(f"Error fetching tasks: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch tasks"
        )

@app.get("/tasks/{task_id}", response_model=TaskResponse)
def get_task(task_id: uuid.UUID, db: Session = Depends(get_db)):
    """Get a specific task by ID"""
    task = TaskService.get_task_by_id(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@app.delete("/tasks/{task_id}")
def cancel_task(task_id: uuid.UUID, db: Session = Depends(get_db)):
    """Cancel a pending task"""
    success = TaskService.cancel_task(db, task_id)
    if not success:
        raise HTTPException(status_code=400, detail="Task cannot be cancelled (not found or not pending)")
    return {"message": "Task cancelled successfully"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
