# LLM Task Orchestrator

An internal tool for scheduling and executing LLM tasks. Create tasks with natural language prompts, schedule them for later, chain outputs together, and monitor execution through a web interface.

## Features

- **Task Creation**: Submit prompts through a web form with optional scheduling
- **Background Execution**: Worker processes tasks asynchronously, one at a time (by design)
- **Task Scheduling**: Run immediately or schedule for future execution
- **Task Chaining**: Use one task's output as input for another with template system
- **Task Cancellation**: Cancel pending tasks before they start executing
- **Real-time Updates**: Frontend polls every second for status changes
- **Docker Deployment**: Full containerized setup with PostgreSQL persistence

## Tech Stack

**Backend**
- **FastAPI** - Modern Python web framework with automatic API docs
- **SQLAlchemy** - Database ORM with migration support
- **PostgreSQL** - Reliable ACID-compliant persistence
- **LiteLLM** - Unified interface for multiple LLM providers (OpenAI, Claude, etc.)
- **Pydantic** - Runtime type validation and serialization

**Frontend**  
- **React 18 + TypeScript** - Type-safe component development
- **Tailwind CSS** - Utility-first styling framework
- **Custom hooks** - Clean state management and API integration

**Infrastructure**
- **Docker + Docker Compose** - Container orchestration
- **PostgreSQL 15** - Production database with health checks
- **Multi-stage builds** - Optimized container images

## Architecture

Three services: API server (FastAPI), background worker (Python), and frontend (React), all coordinating through PostgreSQL.

**Design Decisions:**
- **PostgreSQL as queue**: Simpler than Redis/SQS, tasks survive restarts, easy to inspect
- **One task at a time**: Original requirement for predictable resource usage and cost control
- **Polling vs events**: 3-second worker polling and 1-second frontend polling - simpler to implement and debug
- **Docker containers**: Each service isolated, easy deployment and development

## Task States

```
PENDING → RUNNING → COMPLETED/FAILED
      ↘ CANCELLED
```

Worker atomically claims PENDING tasks and transitions them to RUNNING. Users can cancel PENDING tasks but not running ones.

## Quick Start (Docker - Recommended)

**Prerequisites**: Docker and Docker Compose

1. **Clone and setup:**
```bash
git clone <repository>
cd llm-task-orchestrator
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY (optional - uses mock responses if missing)
```

2. **Start all services:**
```bash
docker-compose up --build
```

3. **Access the application:**
- **Frontend**: http://localhost:3000
- **API Docs**: http://localhost:8000/docs  
- **Health Check**: http://localhost:8000/health

**✅ That's it! The system is ready to use.**

## Manual Setup (Development)

**Prerequisites**: Python 3.11+, Node 18+, PostgreSQL 15+

### Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Setup database
createdb task_orchestrator
export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/task_orchestrator"
export OPENAI_API_KEY="your-key-here"  # Optional

# Start API server
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Start worker (separate terminal)
python worker.py
```

### Frontend  
```bash
cd frontend
npm install
export REACT_APP_API_URL="http://localhost:8000"
npm start  # Starts on http://localhost:3000
```

## Usage

**Creating Tasks**
1. Navigate to http://localhost:3000 → Click "Create Task"
2. Enter task name and natural language prompt
3. Optionally schedule for future execution (supports UTC timezone)
4. Submit - task appears in list with PENDING status

**Task Chaining**  
1. Click any completed task → "🔗 Chain → New Task"
2. Template appears with `@taskname-response` reference
3. Add your follow-up instructions below the separator bars
4. Click reference line to preview full parent output in modal
5. Submit - new task chains from previous output

**Monitoring**
- Real-time status updates (1-second polling)
- Click any task for full details including execution timestamps
- All times displayed in UTC for consistency

## API Endpoints

### POST /tasks
Create a new task.
```json
{
  "name": "Task name",
  "prompt": "Natural language instruction", 
  "scheduled_for": "2024-01-15T10:30:00Z", // optional
  "parent_task_id": "uuid" // optional
}
```

### GET /tasks
List all tasks ordered by creation time (newest first).

### GET /tasks/{id}
Get detailed information about a specific task including full output.

## Database Schema

**Simple, normalized design** - Single `tasks` table handles all use cases:

```sql
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    prompt TEXT NOT NULL,
    status task_status NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    scheduled_for TIMESTAMP NULL,
    started_at TIMESTAMP NULL,
    finished_at TIMESTAMP NULL, 
    output TEXT NULL,
    error TEXT NULL,
    parent_task_id UUID NULL REFERENCES tasks(id)
);

CREATE TYPE task_status AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED');
CREATE INDEX idx_tasks_status_scheduled ON tasks(status, scheduled_for);
CREATE INDEX idx_tasks_parent ON tasks(parent_task_id);
```

## Implementation Notes

**Time constraint**: Built in ~3 hours, focused on core functionality over polish.

**What I focused on:**
- Task creation, execution, and chaining flow working end-to-end
- Docker setup for easy deployment and development
- Worker correctly handling scheduling and cancellation
- Real-time UI updates for good user feedback

**Known hiccups (acceptable for now):**
- **Frontend**: 700+ line single component instead of proper routing/pages for reusability
- **No search/filtering**: Task list just shows all tasks chronologically
- **UTC timestamps only**: Should handle user timezones properly
- **Single-level chaining**: Template system works but doesn't support multi-level task graphs
- **Basic error handling**: No retry logic, just fail and log

**Intentionally not implemented:**
- Task priority queues
- Bulk operations
- File upload/download for large prompts/outputs
- Streaming LLM responses
- User authentication
- Advanced scheduling (cron, recurring tasks)
- Lineage visualization
- Execution metadata (though LiteLLM provides the data)

## Development

### Local Development
```bash  
# API only (requires local PostgreSQL)
cd backend && uvicorn main:app --reload

# Worker only (requires local PostgreSQL)  
cd backend && python worker.py

# Frontend only (requires API running)
cd frontend && npm start
```

### Database Migrations
The application creates tables automatically on startup. For production use, consider using Alembic migrations:

```bash
cd backend
alembic init alembic
alembic revision --autogenerate -m "Initial migration"
alembic upgrade head
```

## Support

This is a prototype system. For questions or issues:

1. Check the application logs: `docker-compose logs [service-name]`
2. Verify environment configuration in `.env`
3. Ensure all services are healthy: `docker-compose ps`

The system is designed to be self-explanatory and maintainable by any engineer familiar with FastAPI, React, and PostgreSQL.
