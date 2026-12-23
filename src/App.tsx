import { MotionConfig } from 'motion/react'
import { Component, useEffect, useState, type ReactNode } from 'react'
import { startAccount, useAccount } from './cloud/account'
import { AccountSettings } from './components/AccountSettings'
import { LandingPage, TemplatesPage } from './components/LandingPage'
import { OnboardingWizard, StartPage } from './components/OnboardingWizard'
import { ResumeBuilder } from './components/ResumeBuilder'
import { ResumeDashboard } from './components/ResumeDashboard'
import { Toasts } from './components/ui'
import { closeResume, saveNow } from './state/app'

class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch(e: unknown) { console.error(e); void saveNow() }
  render() { return this.state.bad ? <main className="wrap grid min-h-dvh place-items-center text-center"><div><h1 className="text-3xl font-bold">Something went wrong</h1><p className="mt-2 text-soft">Your work is saved in this browser.</p><button className="btn btn-main mt-5" onClick={() => location.reload()}>Reload</button></div></main> : this.props.children }
}
const read = () => (location.hash.startsWith('#/') ? location.hash.slice(2).split('/') : [''])
const TITLES: Record<string, string> = { templates: 'Templates', start: 'Create a resume', dashboard: 'My resumes', guide: 'Create a resume', edit: 'Edit resume' }

export function App() {
  const [ready, setReady] = useState(false), [route, setRoute] = useState(read), user = useAccount((s) => s.user?.id)
  useEffect(() => { void startAccount().finally(() => setReady(true)); const on = () => setRoute(read()); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on) }, [])
  const [page, id, extra] = route
  useEffect(() => { document.title = TITLES[page] ? `${TITLES[page]} | Resume Builder` : 'Resume Builder'; if (page !== 'edit' && page !== 'guide') { scrollTo({ top: 0, behavior: 'instant' }); void closeResume() } }, [page, id])
  if (!ready) return <div className="grid h-dvh place-items-center" role="status" aria-label="Loading"><div className="skeleton h-40 w-28 rounded-lg" /></div>
  return (
    <MotionConfig reducedMotion="user"><Guard key={`${page}-${user}`}>
      {page === 'templates' ? <TemplatesPage /> : page === 'start' ? <StartPage template={id} /> : page === 'dashboard' ? <ResumeDashboard /> : page === 'guide' && id ? <OnboardingWizard id={id} /> : page === 'edit' && id ? <ResumeBuilder id={id} start={extra} /> : <LandingPage />}
    </Guard><AccountSettings /><Toasts /></MotionConfig>
  )
}
