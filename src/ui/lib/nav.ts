import { ClipboardCheck, FileText, Flame, History, LayoutGrid, ScanLine, Stethoscope, Target, Timer } from 'lucide-react'
import type { ComponentType } from 'react'
import type { Report } from '../../engine/types'
import type { ViewId } from '../hooks/useHashRoute'

export interface NavItem {
  id: ViewId
  label: string
  /** The question this view answers, in plain words. */
  question: string
  group: 'start' | 'fix' | 'check' | 'more'
  icon: ComponentType<{ className?: string }>
  count?: (r: Report) => number | undefined
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', question: 'Your score and what to fix first', group: 'start', icon: LayoutGrid },
  { id: 'fixes', label: 'To-do list', question: 'Every problem, worst first, with how to fix it', group: 'fix', icon: ClipboardCheck, count: (r) => [...r.issues, ...(r.match?.issues ?? [])].filter((i) => i.severity === 'critical' || i.severity === 'warning').length },
  { id: 'match', label: 'Job match', question: 'Does your CV use the words the job ad asks for?', group: 'fix', icon: Target, count: (r) => r.match?.score },
  { id: 'bullets', label: 'Bullet points', question: 'Which bullet points are weak, and how to make them stronger', group: 'fix', icon: Stethoscope, count: (r) => r.bullets.filter((b) => b.flags.length > 0).length },
  { id: 'xray', label: 'What the ATS reads', question: 'The exact text a robot pulls from your file, in its order', group: 'check', icon: ScanLine },
  { id: 'autofill', label: 'Form autofill', question: 'What lands in the application form when you upload', group: 'check', icon: FileText },
  { id: 'skim', label: '6-second skim', question: 'Where a recruiter’s eyes go in a quick first look', group: 'check', icon: Flame },
  { id: 'timeline', label: 'Timeline', question: 'Your jobs and studies in order, with any gaps', group: 'check', icon: Timer },
  { id: 'history', label: 'Past scans', question: 'Scores from earlier scans on this device', group: 'more', icon: History },
]

export const NAV_GROUPS: { id: NavItem['group']; label?: string }[] = [
  { id: 'start' },
  { id: 'fix', label: 'Improve' },
  { id: 'check', label: 'Check' },
  { id: 'more', label: 'More' },
]
