import { Utensils, Clock3 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { names, tones } from './domain'

export const card = 'rounded-2xl bg-white shadow-[0_1px_2px_rgba(13,59,50,.06),0_12px_32px_-24px_rgba(13,59,50,.4)] ring-1 ring-[#0d3b32]/8'
export const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0f6b57] px-4 text-sm font-extrabold text-white hover:bg-[#065b50] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600'
export const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#d9e5e1] bg-white px-4 text-sm font-bold text-[#125448] hover:bg-[#edf7f3] disabled:cursor-not-allowed disabled:text-slate-500'
export const icons = 'grid size-11 shrink-0 place-items-center rounded-xl bg-[#eff7f4] text-[#0f6b57]'

export function Photo({ src, alt, priority = false }: { src: string; alt: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false)
  return failed && priority ? null : failed
    ? <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#f6e3b4] to-[#bfe0cd] text-[#125448]" role="img" aria-label={alt}><Utensils size={44} strokeWidth={1.5} /></div>
    : <img src={src} alt={alt} loading={priority ? 'eager' : 'lazy'} onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" />
}

export function Heading({ title, description, action }: { tag?: string; title: string; description: string; action?: ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-4">
    <div><h1 className="text-[clamp(1.8rem,3vw,2.65rem)] font-black leading-tight text-[#132721]">{title}</h1><p className="mt-2 text-sm leading-7 text-[#50655d]">{description}</p></div>
    {action}
  </div>
}

export function Badge({ status }: { status: number }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-extrabold ${tones[status]}`}>{names[status]}</span>
}

export function Metric({ title, value, caption, icon: Icon }: { title: string; value: ReactNode; caption: string; icon: typeof Clock3 }) {
  return <article className={`${card} p-4 sm:p-5`}>
    <div className="flex items-center justify-between gap-2"><p className="text-sm font-bold text-[#50655d]">{title}</p><span className={icons}><Icon size={19} /></span></div>
    <strong className="mt-3 block text-2xl font-black text-[#132721]">{value}</strong>
    <p className="mt-1 text-sm text-[#50655d]">{caption}</p>
  </article>
}
