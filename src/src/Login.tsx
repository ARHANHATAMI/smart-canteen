import { useState } from 'react'
import { db } from './db'

const field = 'min-h-11 w-full rounded-xl border border-[#d9e5e1] px-3'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(signUp: boolean) {
    setBusy(true); setMessage('')
    const { data, error } = signUp ? await db.auth.signUp({ email, password }) : await db.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setMessage(signUp ? `ثبت‌نام انجام نشد: ${error.message}` : 'ورود انجام نشد. ایمیل و رمز را بررسی کن.')
    else if (!data.session) setMessage('لینک تأیید به ایمیلت فرستاده شد. بعد از تأیید وارد شو.')
  }
  return <div dir="rtl" className="grid min-h-dvh place-items-center bg-[#132b27] p-4">
    <form className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6 text-[#132721]" onSubmit={(event) => { event.preventDefault(); void submit(false) }}>
      <h1 className="text-2xl font-black">ورود به سلف</h1>
      <label className="block text-sm font-bold">ایمیل<input dir="ltr" type="email" required autoComplete="email" className={field} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label className="block text-sm font-bold">رمز عبور<input dir="ltr" type="password" required minLength={6} autoComplete="current-password" className={field} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      {message && <p role="alert" className="text-sm text-amber-900">{message}</p>}
      <button disabled={busy} className="min-h-11 w-full rounded-xl bg-[#087363] font-extrabold text-white disabled:opacity-60">ورود</button>
      <button type="button" disabled={busy || !email || password.length < 6} onClick={() => void submit(true)} className="min-h-11 w-full rounded-xl border border-[#d9e5e1] font-bold disabled:text-slate-400">ساخت حساب دانشجویی</button>
    </form>
  </div>
}
