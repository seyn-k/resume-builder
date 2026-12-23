import { useEffect, useState, type FormEvent } from 'react'
import { deleteAccount, deleteAllResumes, signOut, syncNow, useAccount, type AccountDialog } from '../cloud/account'
import { googleOn, supabase } from '../cloud/supabase'
import { toast } from '../state/app'
import { TextInput, checkEmail } from './Fields'
import { Confirm, Modal } from './ui'

const say = (m: string) => /invalid login/i.test(m) ? 'That email and password do not match.' : /not confirmed/i.test(m) ? 'Open the link in the email we sent you first, then sign in.' : /already registered/i.test(m) ? 'That email already has an account. Sign in instead.' : /not authorized|error sending/i.test(m) ? 'We cannot send emails to that address yet. You can carry on without an account.' : /rate|too many|seconds/i.test(m) ? 'Too many tries. Wait a few minutes, then try again.' : /weak|password/i.test(m) ? 'Please choose a longer or less common password.' : /fetch|network/i.test(m) ? 'No connection. Check your internet and try again.' : 'That did not work. Please try again.'
const TITLE = { signin: 'Sign in', signup: 'Create an account', forgot: 'Reset your password', newpass: 'Choose a new password', account: 'My account' }

function AuthForm({ mode }: { mode: Exclude<AccountDialog, 'account' | null> }) {
  const [email, setEmail] = useState(''), [pass, setPass] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [sent, setSent] = useState(''), [google, setGoogle] = useState(false)
  const set = (dialog: AccountDialog) => useAccount.setState({ dialog }), redirectTo = location.origin + location.pathname
  useEffect(() => { if (mode === 'signin' || mode === 'signup') void googleOn().then(setGoogle) }, [mode])
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (mode !== 'newpass' && checkEmail(email.trim())) return setErr('Please enter a full email address.')
    if (mode !== 'forgot' && pass.length < 8) return setErr('Your password needs at least 8 characters.')
    setBusy(true); setErr('')
    const auth = supabase!.auth
    try {
      if (mode === 'signin') { const { error } = await auth.signInWithPassword({ email: email.trim(), password: pass }); if (error) throw error; set(null); toast('Signed in') }
      if (mode === 'signup') { const { data, error } = await auth.signUp({ email: email.trim(), password: pass, options: { emailRedirectTo: redirectTo } }); if (error) throw error; if (data.session) { set(null); toast('Account created') } else setSent(`We sent a link to ${email.trim()}. Open it to finish.`) }
      if (mode === 'forgot') { const { error } = await auth.resetPasswordForEmail(email.trim(), { redirectTo }); if (error) throw error; setSent(`If ${email.trim()} has an account, a reset link is on its way.`) }
      if (mode === 'newpass') { const { error } = await auth.updateUser({ password: pass }); if (error) throw error; set(null); toast('Password changed') }
    } catch (x) { setErr(say((x as Error).message ?? '')) } finally { setBusy(false) }
  }
  if (sent) return <p className="text-lg" role="status">{sent}</p>
  return (
    <form className="grid gap-4" onSubmit={send} noValidate>
      {(mode === 'signin' || mode === 'signup') && <p className="text-soft">One account for the Resume Builder and the Vision Board.</p>}
      {mode !== 'newpass' && <TextInput label="Email" type="email" value={email} onChange={setEmail} auto="email" name="email" />}
      {mode !== 'forgot' && <TextInput label="Password" type="password" value={pass} onChange={setPass} auto={mode === 'signin' ? 'current-password' : 'new-password'} name="password" hint={mode === 'signin' ? undefined : 'At least 8 characters.'} />}
      {err && <p role="alert" className="font-medium text-bad">{err}</p>}
      <button className="btn btn-main" disabled={busy}>{busy ? 'One moment...' : { signin: 'Sign in', signup: 'Create account', forgot: 'Send reset link', newpass: 'Save password' }[mode]}</button>
      {google && <button type="button" className="btn" onClick={() => void supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })}>Continue with Google</button>}
      <div className="flex flex-wrap justify-between gap-2 text-[15px] font-semibold text-green">{mode === 'signin' && <><button type="button" onClick={() => set('signup')}>Create an account</button><button type="button" onClick={() => set('forgot')}>Forgot password?</button></>}{(mode === 'signup' || mode === 'forgot') && <button type="button" onClick={() => set('signin')}>Back to sign in</button>}</div>
      {mode === 'signup' && <p className="text-[13.5px] text-soft">We store your email and the resumes you make, so you can open them on other devices. Other users cannot see them. You can delete everything at any time.</p>}
    </form>)
}
const STATUS = { idle: '', syncing: 'Saving to your account...', synced: 'Everything is saved to your account.', offline: 'You are offline. Changes will upload later.', setup: 'Online saving is not set up on our side yet. Your resumes are safe in this browser.', error: 'We could not reach your account. Trying again soon.' }
export function AccountSettings() {
  const { dialog, user, sync } = useAccount(), [ask, setAsk] = useState<'resumes' | 'account'>()
  const close = () => useAccount.setState({ dialog: null })
  if (ask === 'resumes') return <Confirm title="Delete all resumes?" yes="Delete all" onClose={() => setAsk(undefined)} onYes={async () => { await deleteAllResumes(); setAsk(undefined); close(); toast('All your resumes are deleted') }}>Every resume here{user && ' and in your account'} will be deleted. This cannot be undone.</Confirm>
  if (ask === 'account') return <Confirm title="Delete your account?" yes="Delete account" onClose={() => setAsk(undefined)} onYes={async () => { await deleteAccount(); setAsk(undefined) }}>Your account is shared with the Vision Board. Deleting it removes <b className="text-ink">all your resumes, vision boards and photos</b> stored online. This cannot be undone.</Confirm>
  if (!dialog) return null
  if (dialog !== 'account') return <Modal key={dialog} title={TITLE[dialog]} width={440} onClose={close}><AuthForm mode={dialog} /></Modal>
  return (
    <Modal title="My account" width={460} onClose={close}>
      <p className="break-all text-lg font-semibold">{user?.email}</p><p className="mt-1 text-soft" role="status">{STATUS[sync]}</p>
      <div className="mt-5 grid gap-2"><button className="btn" disabled={sync === 'syncing'} onClick={() => void syncNow()}>Save now</button><button className="btn" onClick={() => void signOut().catch(() => toast('Could not sign out. Please try again.', { bad: true }))}>Sign out</button></div>
      <h3 className="mb-2 mt-7 font-bold">Privacy</h3><div className="grid gap-2"><button className="btn text-bad" onClick={() => setAsk('resumes')}>Delete all my resumes</button><button className="btn text-bad" onClick={() => setAsk('account')}>Delete my account</button></div>
    </Modal>)
}
export function DeleteEverything() {
  const [ask, setAsk] = useState(false)
  return <><button className="font-semibold text-bad" onClick={() => setAsk(true)}>Delete all my resumes</button>{ask && <Confirm title="Delete all resumes?" yes="Delete all" onClose={() => setAsk(false)} onYes={async () => { await deleteAllResumes(); setAsk(false); toast('All your resumes are deleted') }}>Every resume saved in this browser{useAccount.getState().user && ' and in your account'} will be deleted. This cannot be undone.</Confirm>}</>
}
