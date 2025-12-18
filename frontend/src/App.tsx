import React, { useState, useEffect } from 'react'

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000'

interface Task {
  id: string
  name: string
  prompt: string
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
  created_at: string
  scheduled_for?: string
  started_at?: string
  finished_at?: string
  output?: string
  error?: string
}

interface TaskCreate {
  name: string
  prompt: string
  scheduled_for?: string
  parent_task_id?: string
}

interface TaskFormData extends Partial<TaskCreate> {
  _parentTask?: Task
}

function App() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [prefillData, setPrefillData] = useState<TaskFormData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchTasks = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks`)
      if (!response.ok) throw new Error('Failed to fetch tasks')
      const data = await response.json()
      setTasks(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch tasks')
    }
  }

  const fetchTaskDetail = async (taskId: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/${taskId}`)
      if (!response.ok) throw new Error('Failed to fetch task details')
      const data = await response.json()
      setSelectedTask(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch task details')
    }
  }

  // Create a new task and refresh the task list
  const createTask = async (taskData: TaskCreate) => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`${API_BASE_URL}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(taskData)
      })
      if (!response.ok) throw new Error('Failed to create task')
      await fetchTasks()
      setShowCreate(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task')
    } finally {
      setLoading(false)
    }
  }

  // Auto-refresh tasks every second for real-time status updates
  useEffect(() => {
    fetchTasks()
    const interval = setInterval(fetchTasks, 1000)
    return () => clearInterval(interval)
  }, [])

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return '#fbbf24'
      case 'RUNNING': return '#3b82f6'
      case 'COMPLETED': return '#10b981'
      case 'FAILED': return '#ef4444'
      case 'CANCELLED': return '#6b7280'
      default: return '#6b7280'
    }
  }

  // Cancel a task
  const cancelTask = async (taskId: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/${taskId}`, {
        method: 'DELETE'
      })
      if (!response.ok) throw new Error('Failed to cancel task')
      await fetchTasks()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel task')
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString() + ' UTC'
  }

  if (showCreate) {
    return <CreateTaskForm 
      onSubmit={createTask} 
      onCancel={() => {
        setShowCreate(false)
        setPrefillData(null)
      }} 
      loading={loading} 
      error={error}
      prefillData={prefillData}
    />
  }

  if (selectedTask) {
    return <TaskDetail 
      task={selectedTask} 
      onBack={() => setSelectedTask(null)} 
      onCreateFromOutput={(output: string) => {
        // Generate structured template for task chaining with clear user guidance
        const templatePrompt = `@${selectedTask.name}-response\n⚠️  WARNING: Modifying the above line will break the follow-up logic!\n\n${'═'.repeat(60)}\nFOLLOW-UP PROMPT:\n${'═'.repeat(60)}\n\n`
        setPrefillData({
          name: `Follow-up to: ${selectedTask.name}`,
          prompt: templatePrompt,
          parent_task_id: selectedTask.id,
          _parentTask: selectedTask
        })
        setSelectedTask(null)
        setShowCreate(true)
      }} 
    />
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1 style={{ margin: 0 }}>LLM Task Orchestrator</h1>
        <button 
          onClick={() => setShowCreate(true)}
          style={{ 
            padding: '10px 20px', 
            backgroundColor: '#3b82f6', 
            color: 'white', 
            border: 'none', 
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          Create Task
        </button>
      </div>

      {error && (
        <div style={{ 
          padding: '10px', 
          backgroundColor: '#fee2e2', 
          color: '#dc2626', 
          borderRadius: '5px', 
          marginBottom: '20px' 
        }}>
          {error}
        </div>
      )}

      <div style={{ border: '1px solid #e5e7eb', borderRadius: '5px' }}>
        <div style={{ 
          padding: '15px', 
          backgroundColor: '#f9fafb', 
          borderBottom: '1px solid #e5e7eb',
          display: 'grid',
          gridTemplateColumns: '2fr 1fr 2fr 1fr',
          gap: '10px',
          fontWeight: 'bold'
        }}>
          <div>Name</div>
          <div>Status</div>
          <div>Created</div>
          <div>Actions</div>
        </div>
        {tasks.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
            No tasks found. Create your first task!
          </div>
        ) : (
          tasks.map(task => (
            <div key={task.id} style={{
              padding: '15px',
              borderBottom: '1px solid #e5e7eb',
              display: 'grid',
              gridTemplateColumns: '2fr 1fr 2fr 1fr',
              gap: '10px',
              alignItems: 'center'
            }}>
              <div style={{ fontWeight: '500' }}>{task.name}</div>
              <div>
                <span style={{
                  padding: '4px 8px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: '500',
                  backgroundColor: getStatusColor(task.status) + '20',
                  color: getStatusColor(task.status)
                }}>
                  {task.status}
                </span>
              </div>
              <div style={{ fontSize: '14px', color: '#6b7280' }}>
                <div>{formatDate(task.created_at)}</div>
                {task.scheduled_for && task.status === 'PENDING' && (
                  <div style={{ color: '#f59e0b', fontWeight: '500', marginTop: '2px' }}>
                    ⏰ Scheduled: {formatDate(task.scheduled_for)}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => fetchTaskDetail(task.id)}
                  style={{
                    padding: '5px 10px',
                    backgroundColor: '#f3f4f6',
                    border: '1px solid #d1d5db',
                    borderRadius: '3px',
                    cursor: 'pointer',
                    fontSize: '14px'
                  }}
                >
                  View Details
                </button>
                {task.status === 'PENDING' && (
                  <button
                    onClick={() => cancelTask(task.id)}
                    style={{
                      padding: '5px 10px',
                      backgroundColor: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: '3px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      color: '#dc2626'
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function MentionTextArea({ value, onChange, parentTask, style }: {
  value: string
  onChange: (value: string) => void
  parentTask?: Task
  style: React.CSSProperties
}) {
  const [showPreview, setShowPreview] = useState(false)
  const [textAreaRef, setTextAreaRef] = useState<HTMLTextAreaElement | null>(null)

  // Handle clicks on task reference lines to show full response preview
  const handleTextAreaClick = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    if (parentTask) {
      const textArea = e.currentTarget
      const cursorPos = textArea.selectionStart
      const text = textArea.value
      const lineStart = text.lastIndexOf('\n', cursorPos - 1) + 1
      const lineEnd = text.indexOf('\n', cursorPos)
      const currentLine = text.substring(lineStart, lineEnd === -1 ? text.length : lineEnd)
      
      const mentionLine = `@${parentTask.name}-response`
      if (currentLine.includes(mentionLine) && !currentLine.includes('WARNING')) {
        setShowPreview(true)
      }
    }
  }

  return (
    <div style={{ position: 'relative' }}>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onClick={handleTextAreaClick}
        style={style}
        rows={8}
        required
        placeholder="Enter your prompt..."
      />
      
      {parentTask && (
        <div style={{
          position: 'absolute',
          top: '-25px',
          right: '10px',
          fontSize: '12px',
          color: '#6b7280'
        }}>
          💡 Click on @{parentTask.name}-response to preview
        </div>
      )}

      {showPreview && parentTask && (
        <div
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            backgroundColor: 'white',
            border: '2px solid #e5e7eb',
            borderRadius: '12px',
            padding: '20px',
            fontSize: '14px',
            maxWidth: '600px',
            maxHeight: '500px',
            zIndex: 1001,
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          {/* Header */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '15px',
            paddingBottom: '10px',
            borderBottom: '1px solid #e5e7eb'
          }}>
            <h3 style={{ margin: 0, fontWeight: '600', color: '#1f2937' }}>
              📄 {parentTask.name} - Full Response
            </h3>
            <button
              onClick={() => setShowPreview(false)}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '18px',
                cursor: 'pointer',
                color: '#6b7280',
                padding: '0',
                width: '24px',
                height: '24px'
              }}
            >
              ✕
            </button>
          </div>

          {/* Scrollable Content */}
          <div style={{
            flex: 1,
            overflow: 'auto',
            backgroundColor: '#f9fafb',
            padding: '15px',
            borderRadius: '6px',
            border: '1px solid #e5e7eb',
            fontFamily: 'monospace',
            lineHeight: '1.5',
            whiteSpace: 'pre-wrap',
            fontSize: '13px'
          }}>
            {parentTask.output || 'No output available'}
          </div>

          {/* Footer */}
          <div style={{
            marginTop: '15px',
            padding: '10px',
            backgroundColor: '#f3f4f6',
            borderRadius: '6px',
            fontSize: '12px',
            color: '#6b7280'
          }}>
            💡 This content will be automatically included when you submit the task
          </div>
        </div>
      )}

      {/* Overlay to close preview when clicking outside */}
      {showPreview && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            zIndex: 1000
          }}
          onClick={() => setShowPreview(false)}
        />
      )}
    </div>
  )
}

function CreateTaskForm({ onSubmit, onCancel, loading, error, prefillData }: {
  onSubmit: (data: TaskCreate) => void
  onCancel: () => void
  loading: boolean
  error: string | null
  prefillData?: TaskFormData | null
}) {
  const [name, setName] = useState(prefillData?.name || '')
  const [prompt, setPrompt] = useState(prefillData?.prompt || '')
  const [scheduled, setScheduled] = useState('')
  const [useSchedule, setUseSchedule] = useState(false)
  const parentTask = prefillData?._parentTask

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    // Convert local datetime to UTC ISO string for backend
    let scheduledForUTC = undefined
    if (useSchedule && scheduled) {
      const localDate = new Date(scheduled)
      scheduledForUTC = localDate.toISOString()
    }
    
    // Convert task chaining template to final prompt for backend processing
    let finalPrompt = prompt
    if (parentTask) {
      const mentionLine = `@${parentTask.name}-response`
      if (prompt.includes(mentionLine)) {
        // Extract user instructions after the template separator bars
        const secondSeparator = '═'.repeat(60) + '\n\n'
        const lastSeparatorIndex = prompt.lastIndexOf(secondSeparator)
        
        let userInstructions = ''
        if (lastSeparatorIndex !== -1) {
          // Extract everything after the final separator
          userInstructions = prompt.substring(lastSeparatorIndex + secondSeparator.length)
        } else {
          // Fallback: find content after "FOLLOW-UP PROMPT:" section
          const followUpSection = prompt.indexOf('FOLLOW-UP PROMPT:')
          if (followUpSection !== -1) {
            const afterFollowUp = prompt.indexOf('\n\n', followUpSection)
            if (afterFollowUp !== -1) {
              userInstructions = prompt.substring(afterFollowUp + 2)
            }
          }
        }
        
        // Replace template with actual task context and user instructions
        finalPrompt = `Previous task "${parentTask.name}" output:\n${parentTask.output}\n\nAdditional instructions:\n${userInstructions.trim()}`
      }
    }
    
    onSubmit({
      name,
      prompt: finalPrompt,
      scheduled_for: scheduledForUTC,
      parent_task_id: prefillData?.parent_task_id
    })
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <div style={{ marginBottom: '20px' }}>
        <button onClick={onCancel} style={{
          padding: '5px 10px',
          backgroundColor: '#f3f4f6',
          border: '1px solid #d1d5db',
          borderRadius: '3px',
          cursor: 'pointer'
        }}>
          ← Back to Tasks
        </button>
      </div>

      <h1>Create New Task</h1>

      {error && (
        <div style={{ 
          padding: '10px', 
          backgroundColor: '#fee2e2', 
          color: '#dc2626', 
          borderRadius: '5px', 
          marginBottom: '20px' 
        }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ maxWidth: '600px' }}>
        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Task Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            style={{
              width: '100%',
              padding: '8px',
              border: '1px solid #d1d5db',
              borderRadius: '4px'
            }}
          />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Prompt</label>
          <div style={{ position: 'relative' }}>
            <MentionTextArea 
              value={prompt}
              onChange={setPrompt}
              parentTask={parentTask}
              style={{
                width: '100%',
                padding: '8px',
                border: '1px solid #d1d5db',
                borderRadius: '4px',
                resize: 'vertical',
                minHeight: '100px',
                fontFamily: 'inherit'
              }}
            />
          </div>
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'flex', alignItems: 'center', marginBottom: '10px' }}>
            <input
              type="checkbox"
              checked={useSchedule}
              onChange={(e) => setUseSchedule(e.target.checked)}
              style={{ marginRight: '8px' }}
            />
            Schedule for later
          </label>
          {useSchedule && (
            <input
              type="datetime-local"
              value={scheduled}
              onChange={(e) => setScheduled(e.target.value)}
              style={{
                padding: '8px',
                border: '1px solid #d1d5db',
                borderRadius: '4px'
              }}
            />
          )}
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="submit"
            disabled={loading}
            style={{
              padding: '10px 20px',
              backgroundColor: loading ? '#9ca3af' : '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? 'Creating...' : 'Create Task'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            style={{
              padding: '10px 20px',
              backgroundColor: '#f3f4f6',
              border: '1px solid #d1d5db',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}

function TaskDetail({ task, onBack, onCreateFromOutput }: {
  task: Task
  onBack: () => void
  onCreateFromOutput: (output: string) => void
}) {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString() + ' UTC'
  }

  const handleCancel = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/${task.id}`, {
        method: 'DELETE'
      })
      if (!response.ok) throw new Error('Failed to cancel task')
      onBack() // Go back to task list after cancellation
    } catch (err) {
      console.error('Cancel failed:', err)
    }
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', alignItems: 'center' }}>
        <button onClick={onBack} style={{
          padding: '5px 10px',
          backgroundColor: '#f3f4f6',
          border: '1px solid #d1d5db',
          borderRadius: '3px',
          cursor: 'pointer'
        }}>
          ← Back to Tasks
        </button>
        {task.status === 'PENDING' && (
          <button onClick={handleCancel} style={{
            padding: '5px 15px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '3px',
            cursor: 'pointer',
            color: '#dc2626',
            fontWeight: '500'
          }}>
            Cancel Task
          </button>
        )}
      </div>

      <h1>{task.name}</h1>

      <div style={{ 
        padding: '15px', 
        backgroundColor: '#f9fafb', 
        border: '1px solid #e5e7eb', 
        borderRadius: '5px',
        marginBottom: '20px'
      }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
          <div>
            <div style={{ fontWeight: '500', marginBottom: '5px' }}>Status</div>
            <span style={{
              padding: '4px 8px',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: '500',
              backgroundColor: (() => {
                switch (task.status) {
                  case 'PENDING': return '#fbbf2420'
                  case 'RUNNING': return '#3b82f620'
                  case 'COMPLETED': return '#10b98120'
                  case 'FAILED': return '#ef444420'
                  default: return '#6b728020'
                }
              })(),
              color: (() => {
                switch (task.status) {
                  case 'PENDING': return '#fbbf24'
                  case 'RUNNING': return '#3b82f6'
                  case 'COMPLETED': return '#10b981'
                  case 'FAILED': return '#ef4444'
                  default: return '#6b7280'
                }
              })()
            }}>
              {task.status}
            </span>
          </div>
          <div>
            <div style={{ fontWeight: '500', marginBottom: '5px' }}>Created</div>
            <div style={{ fontSize: '14px', color: '#6b7280' }}>
              {formatDate(task.created_at)}
            </div>
          </div>
          {task.scheduled_for && (
            <div>
              <div style={{ fontWeight: '500', marginBottom: '5px' }}>Scheduled For</div>
              <div style={{ fontSize: '14px', color: '#f59e0b', fontWeight: '500' }}>
                ⏰ {formatDate(task.scheduled_for)}
              </div>
            </div>
          )}
          {task.started_at && (
            <div>
              <div style={{ fontWeight: '500', marginBottom: '5px' }}>Started At</div>
              <div style={{ fontSize: '14px', color: '#3b82f6' }}>
                {formatDate(task.started_at)}
              </div>
            </div>
          )}
          {task.finished_at && (
            <div>
              <div style={{ fontWeight: '500', marginBottom: '5px' }}>Finished At</div>
              <div style={{ fontSize: '14px', color: '#10b981' }}>
                {formatDate(task.finished_at)}
              </div>
            </div>
          )}
        </div>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Prompt</h3>
        <div style={{ 
          padding: '15px', 
          backgroundColor: '#f3f4f6', 
          border: '1px solid #d1d5db', 
          borderRadius: '5px',
          fontFamily: 'monospace',
          whiteSpace: 'pre-wrap'
        }}>
          {task.prompt}
        </div>
      </div>

      {task.output && (
        <div style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h3>Output</h3>
            <button
              onClick={() => onCreateFromOutput(task.output!)}
              style={{
                padding: '10px 20px',
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '15px',
                fontWeight: '600',
                boxShadow: '0 2px 4px rgba(16, 185, 129, 0.3)',
                transition: 'all 0.2s ease'
              }}
              onMouseOver={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#059669'}
              onMouseOut={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#10b981'}
            >
              🔗 Chain → New Task
            </button>
          </div>
          <div style={{ 
            padding: '15px', 
            backgroundColor: '#f0fdf4', 
            border: '1px solid #bbf7d0', 
            borderRadius: '5px',
            fontFamily: 'monospace',
            whiteSpace: 'pre-wrap'
          }}>
            {task.output}
          </div>
        </div>
      )}

      {task.error && (
        <div style={{ marginBottom: '20px' }}>
          <h3>Error</h3>
          <div style={{ 
            padding: '15px', 
            backgroundColor: '#fef2f2', 
            border: '1px solid #fecaca', 
            borderRadius: '5px',
            fontFamily: 'monospace',
            whiteSpace: 'pre-wrap',
            color: '#dc2626'
          }}>
            {task.error}
          </div>
        </div>
      )}
    </div>
  )
}

export default App
