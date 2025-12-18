import asyncio
import time
import logging
from sqlalchemy.orm import Session
from database import SessionLocal, create_tables
from services import TaskService
from llm_client import LLMClient
import signal
import sys

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class TaskWorker:
    """Background worker that polls for and executes pending tasks"""
    
    def __init__(self, poll_interval: int = 3):
        self.poll_interval = poll_interval
        self.llm_client = LLMClient()
        self.running = True
        
        # Handle graceful shutdown
        signal.signal(signal.SIGINT, self._shutdown_handler)
        signal.signal(signal.SIGTERM, self._shutdown_handler)
    
    def _shutdown_handler(self, signum, frame):
        """Handle shutdown signals gracefully"""
        logger.info(f"Received signal {signum}, shutting down gracefully...")
        self.running = False
    
    async def run(self):
        """Main worker loop"""
        logger.info(f"Starting task worker (poll interval: {self.poll_interval}s)")
        
        # Ensure database tables exist
        try:
            create_tables()
            logger.info("Database tables verified")
        except Exception as e:
            logger.error(f"Failed to verify database tables: {e}")
            return
        
        while self.running:
            try:
                await self._process_next_task()
                await asyncio.sleep(self.poll_interval)
            except Exception as e:
                logger.error(f"Error in worker loop: {e}")
                await asyncio.sleep(self.poll_interval)
        
        logger.info("Task worker stopped")
    
    async def _process_next_task(self):
        """Process the next eligible task (immediate or scheduled for execution)"""
        db = SessionLocal()
        try:
            # Get next eligible task (respects scheduling)
            task = TaskService.get_next_eligible_task(db)
            if not task:
                return  # No tasks ready for execution
            
            # Try to claim the task atomically to prevent concurrent execution
            claimed = TaskService.start_task_execution(db, task)
            if not claimed:
                logger.debug("Another task is already running, skipping")
                return
            
            logger.info(f"Starting execution of task {task.id}: {task.name}")
            
            try:
                # Check if task was cancelled before execution
                db.refresh(task)
                if task.status == TaskStatus.CANCELLED:
                    logger.info(f"Task {task.id} was cancelled, skipping execution")
                    return
                
                # Execute the LLM call with the task prompt
                output = await self.llm_client.execute_prompt(task.prompt)
                
                # Check again if task was cancelled during execution
                db.refresh(task)
                if task.status == TaskStatus.CANCELLED:
                    logger.info(f"Task {task.id} was cancelled during execution")
                    return
                
                # Mark task as completed with the LLM output
                TaskService.complete_task(db, task.id, output)
                logger.info(f"Task {task.id} completed successfully")
                
            except Exception as e:
                # Check if task was cancelled before marking as failed
                db.refresh(task)
                if task.status == TaskStatus.CANCELLED:
                    logger.info(f"Task {task.id} was cancelled")
                    return
                
                # Mark task as failed with error details
                error_msg = str(e)
                TaskService.fail_task(db, task.id, error_msg)
                logger.error(f"Task {task.id} failed: {error_msg}")
                
        except Exception as e:
            logger.error(f"Error processing task: {e}")
        finally:
            db.close()

async def main():
    """Main entry point"""
    worker = TaskWorker()
    await worker.run()

if __name__ == "__main__":
    asyncio.run(main())
