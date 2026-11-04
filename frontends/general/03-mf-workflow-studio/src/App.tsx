import { useLocation } from 'react-router-dom'
import { Box } from '@mui/material'
import { workflowRelativePath } from './utils/workflowBase'
import { AuthProvider } from './context/AuthContext'
import { WorkspaceProvider } from './context/WorkspaceContext'
import WorkflowStudioLayout from './layouts/WorkflowStudioLayout'
import WorkspaceSelectorGate from './components/WorkspaceSelectorGate'
import Dashboard from './pages/Dashboard'
import Domains from './pages/Domains'
import FlowSpecs from './pages/FlowSpecs'
import FlowViewer from './pages/FlowViewer'
import FlowEditor from './pages/FlowEditor'
import RuleSpecs from './pages/RuleSpecs'
import RuleEditor from './pages/RuleEditor'
import FormSpecs from './pages/FormSpecs'
import FormEditor from './pages/FormEditor'
import Tasks from './pages/Tasks'
import TaskEditor from './pages/TaskEditor'

function WorkflowStudioContent() {
  const location = useLocation()

  const getSubPath = () => {
    const path = workflowRelativePath(location.pathname)

    const flowEditMatch = path.match(/^specs\/flows\/([a-f0-9-]+)\/edit/)
    if (flowEditMatch) return { type: 'flow-edit', id: flowEditMatch[1] }

    if (path.includes('specs/flows/new')) return { type: 'flow-new' }

    const flowViewMatch = path.match(/^specs\/flows\/([a-f0-9-]+)$/)
    if (flowViewMatch) return { type: 'flow-view', id: flowViewMatch[1] }

    const ruleEditMatch = path.match(/^specs\/rules\/([a-f0-9-]+)\/edit/)
    if (ruleEditMatch) return { type: 'rule-edit', id: ruleEditMatch[1] }

    if (path.includes('specs/rules/new')) return { type: 'rule-new' }

    const formEditMatch = path.match(/^specs\/forms\/([a-f0-9-]+)\/edit/)
    if (formEditMatch) return { type: 'form-edit', id: formEditMatch[1] }

    if (path.includes('specs/forms/new')) return { type: 'form-new' }

    const taskEditMatch = path.match(/^specs\/tasks\/([a-f0-9-]+)\/edit/)
    if (taskEditMatch) return { type: 'task-edit', id: taskEditMatch[1] }

    if (path.includes('specs/tasks/new')) return { type: 'task-new' }

    if (path.includes('domains')) return { type: 'domains' }
    if (path.includes('specs/flows')) return { type: 'flows' }
    if (path.includes('specs/rules')) return { type: 'rules' }
    if (path.includes('specs/forms')) return { type: 'forms' }
    if (path.includes('specs/tasks')) return { type: 'tasks' }
    return { type: 'dashboard' }
  }

  const renderContent = () => {
    const route = getSubPath()
    switch (route.type) {
      case 'flow-view':
        return <FlowViewer id={(route as { type: string; id: string }).id} />
      case 'flow-edit':
        return <FlowEditor id={(route as { type: string; id: string }).id} />
      case 'flow-new':
        return <FlowEditor />
      case 'rule-edit':
        return <RuleEditor id={(route as { type: string; id: string }).id} />
      case 'rule-new':
        return <RuleEditor />
      case 'form-edit':
        return <FormEditor id={(route as { type: string; id: string }).id} />
      case 'form-new':
        return <FormEditor />
      case 'task-edit':
        return <TaskEditor id={(route as { type: string; id: string }).id} />
      case 'task-new':
        return <TaskEditor />
      case 'domains':
        return <Domains />
      case 'flows':
        return <FlowSpecs />
      case 'rules':
        return <RuleSpecs />
      case 'forms':
        return <FormSpecs />
      case 'tasks':
        return <Tasks />
      default:
        return <Dashboard />
    }
  }

  return <Box dir="rtl">{renderContent()}</Box>
}

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceProvider>
        <WorkflowStudioLayout>
          <WorkspaceSelectorGate>
            <WorkflowStudioContent />
          </WorkspaceSelectorGate>
        </WorkflowStudioLayout>
      </WorkspaceProvider>
    </AuthProvider>
  )
}
