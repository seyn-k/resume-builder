import { CloudAlert, CloudCheck, CloudOff, FileText, RefreshCw, UserRound } from 'lucide-react'
import { useAccount } from '../cloud/account'
import { supabase } from '../cloud/supabase'

export function Brand() { return <a href="#/" className="flex items-center gap-2 text-[17px] font-bold tracking-tight"><span className="grid h-8 w-8 place-items-center rounded-lg bg-green text-white"><FileText size={18} /></span><span className="max-[380px]:sr-only">Resume Builder</span></a> }
const SYNC = { idle: ['', RefreshCw], syncing: ['Saving to your account', RefreshCw], synced: ['Saved to your account', CloudCheck], offline: ['Offline. Saved in this browser, and will upload later', CloudOff], setup: ['Online saving is not set up yet. Saved in this browser', CloudAlert], error: ['Could not reach your account. Saved in this browser, trying again', CloudAlert] } as const
export function AccountButton({ icon }: { icon?: boolean }) {
  const { user, sync } = useAccount()
  if (!supabase) return null
  const [note, Icon] = SYNC[sync]
  if (icon) return <button className="icon" aria-label={user ? `My account. ${note}` : 'Sign in'} onClick={() => useAccount.setState({ dialog: user ? 'account' : 'signin' })}>{user ? <Icon size={19} /> : <UserRound size={19} />}</button>
  return <button className="btn btn-small" onClick={() => useAccount.setState({ dialog: user ? 'account' : 'signin' })} title={note || undefined}>{user ? <><Icon size={16} aria-label={note} /><span className="max-sm:sr-only">My account</span></> : <><UserRound size={16} />Sign in</>}</button>
}
export function Header({ children }: { children?: React.ReactNode }) {
  return <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur"><div className="wrap flex h-16 items-center justify-between gap-3"><Brand /><nav className="flex items-center gap-1.5">{children}<AccountButton /></nav></div></header>
}
