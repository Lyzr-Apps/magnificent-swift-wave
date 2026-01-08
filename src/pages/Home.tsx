import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Home as HomeIcon,
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Send,
  Loader2,
  ChevronDown,
  ChevronUp,
  Download,
  ArrowLeft,
  MessageSquare,
  Calendar,
  DollarSign,
  CreditCard,
  Shield,
  AlertTriangle,
  User,
  Building
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { cn } from '@/lib/utils'

// Agent IDs from workflow
const AGENT_IDS = {
  dispute_intake: '6960037e5e0239738a836781',
  transaction_data: '696003b6566bcffb7aebabaf',
  sop_compliance: '696003d5c57d451439d497f2',
  dispute_orchestrator: '696003f75dbd567753c07b9e',
  resolution_presenter: '696004295e0239738a83678b'
}

// TypeScript interfaces based on response schemas

// Dispute Intake Agent Response
interface DisputeIntakeResult {
  response: string
  action_taken?: string
  data?: Record<string, any>
  suggestions?: string[]
}

// Transaction Data Agent Response
interface TransactionDataResult {
  disputed_transaction: {
    transaction_id: string
    date: string
    amount: string
    merchant: string
    category: string
    authorization_code: string
    status: string
  }
  merchant_history: {
    total_transactions: string
    previous_disputes: string
    average_transaction_amount: string
    last_transaction_date: string
  }
  account_activity_patterns: {
    transactions_same_day: string
    unusual_activity_detected: boolean
    pattern_notes: string
  }
  sql_queries_executed: string[]
  anomalies_detected: string[]
  data_confidence: string
}

// SOP Compliance Agent Response
interface SOPComplianceResult {
  eligibility_assessment: {
    is_eligible: boolean
    dispute_category: string
    applicable_regulation: string
    eligibility_notes: string
  }
  applicable_policies: Array<{
    policy_id: string
    policy_name: string
    policy_summary: string
    relevance: string
  }>
  required_documentation: Array<{
    document_type: string
    status: string
    mandatory: boolean
    description: string
  }>
  compliance_checklist: {
    timeframe_compliant: boolean
    amount_threshold_met: boolean
    proper_dispute_reason: boolean
    customer_liability: string
    notes: string
  }
  sop_recommendation: string
  reasoning: string
}

// Dispute Orchestrator Response
interface OrchestratorResult {
  case_id: string
  analysis_summary: {
    transaction_findings: string
    compliance_findings: string
    risk_assessment: string
    fraud_indicators: string[]
  }
  final_recommendation: {
    decision: string
    confidence_level: string
    reasoning: string
    estimated_resolution_time: string
    provisional_credit_eligible: boolean
  }
  aggregated_data: {
    transaction_verification: string
    policy_compliance: string
    required_actions: string[]
  }
  next_steps: string
}

// Resolution Presenter Response
interface ResolutionResult {
  case_id: string
  decision: {
    outcome: string
    outcome_label: string
    decision_date: string
  }
  customer_explanation: {
    summary: string
    detailed_reasoning: string
    key_factors: string[]
  }
  financial_impact: {
    credit_amount: string
    credit_timeline: string
    provisional_credit: boolean
  }
  next_steps: Array<{
    step_number: number
    action: string
    deadline: string
    optional: boolean
  }>
  contact_information: {
    support_available: boolean
    contact_method: string
    business_hours: string
  }
  appeal_information: {
    appeal_available: boolean
    appeal_deadline: string
    appeal_process: string
  }
}

// Chat message type
interface ChatMessage {
  role: 'agent' | 'user'
  content: string
  timestamp: Date
}

// Mock case data for dashboard
interface CaseData {
  id: string
  date: string
  amount: string
  merchant: string
  status: 'open' | 'resolved' | 'pending' | 'denied'
}

const mockCases: CaseData[] = [
  { id: 'CASE-001', date: '2026-01-05', amount: '$152.30', merchant: 'UrbanTech Gadgets', status: 'resolved' },
  { id: 'CASE-002', date: '2026-01-03', amount: '$89.99', merchant: 'Online Retail Co', status: 'pending' },
  { id: 'CASE-003', date: '2025-12-28', amount: '$234.50', merchant: 'Electronics Plus', status: 'denied' },
  { id: 'CASE-004', date: '2025-12-20', amount: '$45.00', merchant: 'Coffee Shop', status: 'resolved' },
]

type Screen = 'dashboard' | 'conversation' | 'resolution'

export default function Home() {
  // Navigation state
  const [currentScreen, setCurrentScreen] = useState<Screen>('dashboard')
  const [activePage, setActivePage] = useState<'home' | 'cases' | 'help'>('home')

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [userInput, setUserInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [conversationComplete, setConversationComplete] = useState(false)

  // Context panel state
  const [capturedDetails, setCapturedDetails] = useState<Record<string, any>>({})
  const [contextOpen, setContextOpen] = useState(true)

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState(0)

  // Resolution state
  const [resolutionData, setResolutionData] = useState<ResolutionResult | null>(null)
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    analysis: false,
    factors: true,
    steps: true
  })

  // Start new dispute
  const handleStartNewDispute = async () => {
    setCurrentScreen('conversation')
    setMessages([])
    setCapturedDetails({})
    setConversationComplete(false)

    // Send initial greeting from agent
    setIsLoading(true)
    const result = await callAIAgent(
      "Hello, I need to file a dispute for a credit card transaction.",
      AGENT_IDS.dispute_intake
    )
    setIsLoading(false)

    if (result.success && result.response.status === 'success') {
      const agentMessage: ChatMessage = {
        role: 'agent',
        content: result.response.result.response || "Hello! I'm here to help you with your dispute. Can you please provide details about the transaction you'd like to dispute?",
        timestamp: new Date()
      }
      setMessages([agentMessage])
    }
  }

  // Send user message
  const handleSendMessage = async () => {
    if (!userInput.trim()) return

    const userMessage: ChatMessage = {
      role: 'user',
      content: userInput,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setUserInput('')
    setIsLoading(true)

    // Call dispute intake agent
    const result = await callAIAgent(userInput, AGENT_IDS.dispute_intake)
    setIsLoading(false)

    if (result.success && result.response.status === 'success') {
      const intakeResult = result.response.result as DisputeIntakeResult

      const agentMessage: ChatMessage = {
        role: 'agent',
        content: intakeResult.response,
        timestamp: new Date()
      }
      setMessages(prev => [...prev, agentMessage])

      // Update captured details if data is provided
      if (intakeResult.data) {
        setCapturedDetails(prev => ({ ...prev, ...intakeResult.data }))
      }

      // Check if enough details collected
      if (intakeResult.data && Object.keys({ ...capturedDetails, ...intakeResult.data }).length >= 4) {
        setConversationComplete(true)
      }
    } else {
      const errorMessage: ChatMessage = {
        role: 'agent',
        content: result.error || 'I apologize, but I encountered an error. Please try again.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    }
  }

  // Submit for review
  const handleSubmitForReview = async () => {
    setIsAnalyzing(true)
    setAnalysisProgress(0)

    // Simulate analysis progress
    const progressInterval = setInterval(() => {
      setAnalysisProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval)
          return 90
        }
        return prev + 10
      })
    }, 500)

    // Create case summary from captured details and conversation
    const caseSummary = `
    Dispute Case Summary:
    ${Object.entries(capturedDetails).map(([key, value]) => `${key}: ${value}`).join('\n')}

    Conversation History:
    ${messages.map(m => `${m.role}: ${m.content}`).join('\n')}
    `

    // Call orchestrator agent
    const orchestratorResult = await callAIAgent(caseSummary, AGENT_IDS.dispute_orchestrator)

    setAnalysisProgress(95)

    if (orchestratorResult.success && orchestratorResult.response.status === 'success') {
      // Now get the final resolution presentation
      const resolutionResult = await callAIAgent(
        JSON.stringify(orchestratorResult.response.result),
        AGENT_IDS.resolution_presenter
      )

      clearInterval(progressInterval)
      setAnalysisProgress(100)

      if (resolutionResult.success && resolutionResult.response.status === 'success') {
        setResolutionData(resolutionResult.response.result as ResolutionResult)

        // Short delay before showing resolution
        setTimeout(() => {
          setIsAnalyzing(false)
          setCurrentScreen('resolution')
        }, 500)
      } else {
        setIsAnalyzing(false)
        alert('Error getting resolution. Please try again.')
      }
    } else {
      clearInterval(progressInterval)
      setIsAnalyzing(false)
      alert('Error analyzing case. Please try again.')
    }
  }

  // Return to dashboard
  const handleReturnToDashboard = () => {
    setCurrentScreen('dashboard')
    setActivePage('home')
    setMessages([])
    setCapturedDetails({})
    setConversationComplete(false)
    setResolutionData(null)
  }

  // Download summary
  const handleDownloadSummary = () => {
    if (!resolutionData) return

    const summary = `
DISPUTE RESOLUTION SUMMARY
Case ID: ${resolutionData.case_id}
Decision: ${resolutionData.decision.outcome_label}
Date: ${resolutionData.decision.decision_date}

OUTCOME
${resolutionData.customer_explanation.summary}

DETAILED REASONING
${resolutionData.customer_explanation.detailed_reasoning}

KEY FACTORS
${resolutionData.customer_explanation.key_factors.map((f, i) => `${i + 1}. ${f}`).join('\n')}

FINANCIAL IMPACT
Credit Amount: ${resolutionData.financial_impact.credit_amount}
Timeline: ${resolutionData.financial_impact.credit_timeline}
Provisional Credit: ${resolutionData.financial_impact.provisional_credit ? 'Yes' : 'No'}

NEXT STEPS
${resolutionData.next_steps.map(s => `${s.step_number}. ${s.action} (Deadline: ${s.deadline})`).join('\n')}

CONTACT INFORMATION
Support Available: ${resolutionData.contact_information.support_available ? 'Yes' : 'No'}
Contact Method: ${resolutionData.contact_information.contact_method}
Business Hours: ${resolutionData.contact_information.business_hours}

APPEAL INFORMATION
${resolutionData.appeal_information.appeal_available ?
  `Appeal Deadline: ${resolutionData.appeal_information.appeal_deadline}\n${resolutionData.appeal_information.appeal_process}` :
  'No appeal available'
}
    `.trim()

    const blob = new Blob([summary], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `dispute-${resolutionData.case_id}-summary.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Status badge component
  const StatusBadge = ({ status }: { status: CaseData['status'] }) => {
    const variants = {
      open: { className: 'bg-blue-100 text-blue-800 border-blue-200', icon: Clock },
      resolved: { className: 'bg-green-100 text-green-800 border-green-200', icon: CheckCircle },
      pending: { className: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: Clock },
      denied: { className: 'bg-red-100 text-red-800 border-red-200', icon: XCircle }
    }

    const variant = variants[status]
    const Icon = variant.icon

    return (
      <Badge variant="outline" className={cn('gap-1', variant.className)}>
        <Icon className="h-3 w-3" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    )
  }

  // Sidebar component
  const Sidebar = () => (
    <div className="w-64 bg-[#1a365d] h-screen flex flex-col text-white">
      <div className="p-6 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Shield className="h-6 w-6 text-[#0d9488]" />
          <h1 className="text-xl font-bold">Dispute Portal</h1>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        <button
          onClick={() => setActivePage('home')}
          className={cn(
            'w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors',
            activePage === 'home'
              ? 'bg-[#0d9488] text-white'
              : 'text-gray-300 hover:bg-white/10'
          )}
        >
          <HomeIcon className="h-5 w-5" />
          <span>Dashboard</span>
        </button>

        <button
          onClick={() => setActivePage('cases')}
          className={cn(
            'w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors',
            activePage === 'cases'
              ? 'bg-[#0d9488] text-white'
              : 'text-gray-300 hover:bg-white/10'
          )}
        >
          <FileText className="h-5 w-5" />
          <span>My Cases</span>
        </button>

        <button
          onClick={() => setActivePage('help')}
          className={cn(
            'w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors',
            activePage === 'help'
              ? 'bg-[#0d9488] text-white'
              : 'text-gray-300 hover:bg-white/10'
          )}
        >
          <AlertCircle className="h-5 w-5" />
          <span>Help & Support</span>
        </button>
      </nav>

      <div className="p-4 border-t border-white/10">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="h-10 w-10 rounded-full bg-[#0d9488] flex items-center justify-center">
            <User className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="font-medium text-sm">Account Holder</div>
            <div className="text-xs text-gray-400">View Profile</div>
          </div>
        </div>
      </div>
    </div>
  )

  // Dashboard screen
  const DashboardScreen = () => (
    <div className="flex-1 bg-gray-50 overflow-auto">
      <div className="p-8">
        {/* Header */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Dispute Dashboard</h2>
          <p className="text-gray-600">Manage and track your credit card disputes</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Open Disputes</p>
                  <p className="text-3xl font-bold text-gray-900">2</p>
                </div>
                <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center">
                  <FileText className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Resolved This Month</p>
                  <p className="text-3xl font-bold text-gray-900">2</p>
                </div>
                <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Avg Resolution Time</p>
                  <p className="text-3xl font-bold text-gray-900">3.5d</p>
                </div>
                <div className="h-12 w-12 rounded-full bg-purple-100 flex items-center justify-center">
                  <Clock className="h-6 w-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Start New Dispute CTA */}
        <Card className="mb-8 border-[#0d9488] bg-gradient-to-r from-[#0d9488]/5 to-[#1a365d]/5">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Need to File a Dispute?</h3>
                <p className="text-gray-600 mb-4">
                  Our AI-powered system will guide you through the process and analyze your case instantly.
                </p>
                <Button
                  onClick={handleStartNewDispute}
                  className="bg-[#0d9488] hover:bg-[#0d9488]/90 text-white"
                >
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Start New Dispute
                </Button>
              </div>
              <CreditCard className="h-24 w-24 text-[#0d9488]/20" />
            </div>
          </CardContent>
        </Card>

        {/* Case History */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Cases</CardTitle>
            <CardDescription>View and manage your dispute history</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Case ID</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Merchant</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mockCases.map(caseData => (
                  <TableRow key={caseData.id}>
                    <TableCell className="font-medium">{caseData.id}</TableCell>
                    <TableCell>{caseData.date}</TableCell>
                    <TableCell>{caseData.amount}</TableCell>
                    <TableCell>{caseData.merchant}</TableCell>
                    <TableCell>
                      <StatusBadge status={caseData.status} />
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" className="text-[#0d9488] hover:text-[#0d9488]/90">
                        View Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )

  // Conversation screen
  const ConversationScreen = () => (
    <div className="flex-1 bg-gray-50 flex">
      {/* Main chat area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">File a Dispute</h2>
              <p className="text-sm text-gray-600">Chat with our AI assistant to submit your dispute</p>
            </div>
            <Button variant="outline" onClick={handleReturnToDashboard}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </div>
        </div>

        {/* Progress indicator */}
        <div className="bg-white border-b px-6 py-3">
          <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
            <MessageSquare className="h-4 w-4" />
            <span>Gathering dispute details...</span>
          </div>
          <Progress value={Math.min((Object.keys(capturedDetails).length / 5) * 100, 100)} className="h-2" />
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 p-6">
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.map((message, index) => (
              <div
                key={index}
                className={cn(
                  'flex',
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                )}
              >
                <div
                  className={cn(
                    'max-w-[70%] rounded-lg px-4 py-3',
                    message.role === 'user'
                      ? 'bg-[#1a365d] text-white'
                      : 'bg-[#0d9488] text-white'
                  )}
                >
                  <p className="text-sm leading-relaxed">{message.content}</p>
                  <p className="text-xs opacity-70 mt-2">
                    {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-gray-200 rounded-lg px-4 py-3">
                  <Loader2 className="h-5 w-5 animate-spin text-gray-600" />
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Input area */}
        <div className="bg-white border-t p-6">
          <div className="max-w-3xl mx-auto">
            {conversationComplete && (
              <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-800 font-medium mb-2">Details collected successfully!</p>
                <Button
                  onClick={handleSubmitForReview}
                  className="bg-[#0d9488] hover:bg-[#0d9488]/90 text-white"
                  disabled={isAnalyzing}
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Analyzing Case...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Submit for Review
                    </>
                  )}
                </Button>
              </div>
            )}

            <div className="flex gap-2">
              <Textarea
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    handleSendMessage()
                  }
                }}
                placeholder="Type your message... (Press Enter to send)"
                className="resize-none"
                rows={3}
                disabled={isLoading || conversationComplete}
              />
              <Button
                onClick={handleSendMessage}
                disabled={isLoading || !userInput.trim() || conversationComplete}
                className="bg-[#0d9488] hover:bg-[#0d9488]/90 text-white"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Context panel */}
      <div className={cn(
        'bg-white border-l transition-all duration-300',
        contextOpen ? 'w-80' : 'w-12'
      )}>
        <div className="p-4">
          <button
            onClick={() => setContextOpen(!contextOpen)}
            className="w-full flex items-center justify-between text-sm font-medium text-gray-700 hover:text-gray-900"
          >
            {contextOpen && <span>Captured Details</span>}
            {contextOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>

        {contextOpen && (
          <div className="px-4 pb-4 space-y-3">
            {Object.keys(capturedDetails).length === 0 ? (
              <p className="text-sm text-gray-500 italic">No details captured yet</p>
            ) : (
              Object.entries(capturedDetails).map(([key, value]) => (
                <div key={key} className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-600 uppercase mb-1">{key.replace(/_/g, ' ')}</p>
                  <p className="text-sm text-gray-900 font-medium">{String(value)}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )

  // Analysis loading screen
  if (isAnalyzing) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-6">
              <div className="flex justify-center">
                <div className="h-16 w-16 rounded-full bg-[#0d9488]/10 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-[#0d9488]" />
                </div>
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Analyzing Your Case</h3>
                <p className="text-sm text-gray-600">
                  Our AI agents are reviewing transaction data, checking policy compliance, and preparing your resolution...
                </p>
              </div>
              <div className="space-y-2">
                <Progress value={analysisProgress} className="h-2" />
                <p className="text-xs text-gray-500">{analysisProgress}% complete</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Resolution screen
  const ResolutionScreen = () => {
    if (!resolutionData) return null

    const outcomeConfig = {
      approved: {
        icon: CheckCircle,
        className: 'bg-green-50 border-green-200 text-green-800',
        iconClassName: 'text-green-600'
      },
      denied: {
        icon: XCircle,
        className: 'bg-red-50 border-red-200 text-red-800',
        iconClassName: 'text-red-600'
      },
      pending_investigation: {
        icon: Clock,
        className: 'bg-yellow-50 border-yellow-200 text-yellow-800',
        iconClassName: 'text-yellow-600'
      }
    }

    const config = outcomeConfig[resolutionData.decision.outcome as keyof typeof outcomeConfig] || outcomeConfig.pending_investigation
    const OutcomeIcon = config.icon

    return (
      <div className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          {/* Header */}
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">Dispute Resolution</h2>
              <p className="text-gray-600">Case ID: {resolutionData.case_id}</p>
            </div>
            <Button variant="outline" onClick={handleReturnToDashboard}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Return to Dashboard
            </Button>
          </div>

          {/* Decision Banner */}
          <Card className={cn('mb-8 border-2', config.className)}>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className={cn('h-16 w-16 rounded-full bg-white/50 flex items-center justify-center flex-shrink-0')}>
                  <OutcomeIcon className={cn('h-8 w-8', config.iconClassName)} />
                </div>
                <div className="flex-1">
                  <h3 className="text-2xl font-bold mb-2">{resolutionData.decision.outcome_label}</h3>
                  <p className="text-sm opacity-80 mb-3">Decision Date: {resolutionData.decision.decision_date}</p>
                  <p className="text-lg leading-relaxed">{resolutionData.customer_explanation.summary}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            {/* Financial Impact */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-[#0d9488]" />
                  Financial Impact
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Credit Amount</p>
                  <p className="text-2xl font-bold text-gray-900">{resolutionData.financial_impact.credit_amount}</p>
                </div>
                <Separator />
                <div>
                  <p className="text-sm text-gray-600 mb-1">Timeline</p>
                  <p className="text-sm text-gray-900">{resolutionData.financial_impact.credit_timeline}</p>
                </div>
                <Separator />
                <div>
                  <p className="text-sm text-gray-600 mb-1">Provisional Credit</p>
                  <Badge variant={resolutionData.financial_impact.provisional_credit ? 'default' : 'secondary'}>
                    {resolutionData.financial_impact.provisional_credit ? 'Yes' : 'No'}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Contact Information */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building className="h-5 w-5 text-[#0d9488]" />
                  Contact Support
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Support Available</p>
                  <Badge variant={resolutionData.contact_information.support_available ? 'default' : 'secondary'}>
                    {resolutionData.contact_information.support_available ? 'Yes' : 'No'}
                  </Badge>
                </div>
                <Separator />
                <div>
                  <p className="text-sm text-gray-600 mb-1">Contact Method</p>
                  <p className="text-sm text-gray-900">{resolutionData.contact_information.contact_method}</p>
                </div>
                <Separator />
                <div>
                  <p className="text-sm text-gray-600 mb-1">Business Hours</p>
                  <p className="text-sm text-gray-900">{resolutionData.contact_information.business_hours}</p>
                </div>
              </CardContent>
            </Card>

            {/* Appeal Information */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-[#0d9488]" />
                  Appeal Options
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Appeal Available</p>
                  <Badge variant={resolutionData.appeal_information.appeal_available ? 'default' : 'secondary'}>
                    {resolutionData.appeal_information.appeal_available ? 'Yes' : 'No'}
                  </Badge>
                </div>
                {resolutionData.appeal_information.appeal_available && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Appeal Deadline</p>
                      <p className="text-sm text-gray-900">{resolutionData.appeal_information.appeal_deadline}</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Detailed Reasoning */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Detailed Reasoning</CardTitle>
              <CardDescription>Why we made this decision</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 leading-relaxed mb-4">
                {resolutionData.customer_explanation.detailed_reasoning}
              </p>

              <Collapsible
                open={expandedSections.factors}
                onOpenChange={(open) => setExpandedSections(prev => ({ ...prev, factors: open }))}
              >
                <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium text-[#0d9488] hover:text-[#0d9488]/90">
                  {expandedSections.factors ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  Key Factors Considered
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-4">
                  <ul className="space-y-2">
                    {resolutionData.customer_explanation.key_factors.map((factor, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                        <span className="text-sm text-gray-700">{factor}</span>
                      </li>
                    ))}
                  </ul>
                </CollapsibleContent>
              </Collapsible>
            </CardContent>
          </Card>

          {/* Next Steps */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Next Steps</CardTitle>
              <CardDescription>What you need to do</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {resolutionData.next_steps.map((step) => (
                  <div key={step.step_number} className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg">
                    <div className="h-8 w-8 rounded-full bg-[#0d9488] text-white flex items-center justify-center font-bold flex-shrink-0">
                      {step.step_number}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-gray-900 font-medium mb-1">{step.action}</p>
                      <div className="flex items-center gap-4 text-xs text-gray-600">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Deadline: {step.deadline}
                        </span>
                        {step.optional && (
                          <Badge variant="secondary" className="text-xs">Optional</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Appeal Process */}
          {resolutionData.appeal_information.appeal_available && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Appeal Process</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-700 leading-relaxed">
                  {resolutionData.appeal_information.appeal_process}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Action Buttons */}
          <div className="flex gap-4">
            <Button
              onClick={handleDownloadSummary}
              className="bg-[#0d9488] hover:bg-[#0d9488]/90 text-white"
            >
              <Download className="h-4 w-4 mr-2" />
              Download Summary
            </Button>
            <Button variant="outline">
              <MessageSquare className="h-4 w-4 mr-2" />
              Contact Support
            </Button>
            <Button variant="outline" onClick={handleReturnToDashboard}>
              Return to Dashboard
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Main render
  return (
    <div className="flex h-screen overflow-hidden">
      {currentScreen === 'dashboard' && <Sidebar />}

      {currentScreen === 'dashboard' && <DashboardScreen />}
      {currentScreen === 'conversation' && <ConversationScreen />}
      {currentScreen === 'resolution' && <ResolutionScreen />}
    </div>
  )
}
