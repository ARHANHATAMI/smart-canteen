import { n } from './domain'

export function Convergence({ values, baseline }: { values: number[]; baseline: number }) {
  if (!values.length) return <p className="mt-5 rounded-xl bg-[#f4f8f5] p-4 text-sm">داده‌ای برای نمایش وجود ندارد.</p>
  const top = Math.max(...values, baseline) + 1
  const bottom = Math.max(0, Math.min(...values) - 1)
  const y = (value: number) => 116 - (value - bottom) / (top - bottom) * 100
  const points = values.map((value, i) => `${12 + i * 376 / Math.max(1, values.length - 1)},${y(value)}`).join(' ')
  return <figure className="mt-4 rounded-xl bg-[#f4f8f5] p-3">
    <svg viewBox="0 0 400 130" className="h-auto w-full" role="img" aria-label={`بهترین امتیاز از ${n(values[0])} به ${n(values.at(-1)!)} رسید`}>
      {[16, 41, 66, 91, 116].map((line) => <line key={line} x1="12" x2="388" y1={line} y2={line} stroke="#dbe6df" />)}
      <line x1="12" x2="388" y1={y(baseline)} y2={y(baseline)} stroke="#786345" strokeWidth="2" strokeDasharray="5 4" />
      <polygon points={`12,116 ${points} 388,116`} fill="#cdeadd" />
      <polyline points={points} fill="none" stroke="#0f6b57" strokeWidth="3" strokeLinejoin="round" />
    </svg>
    <div dir="ltr" className="flex justify-between px-2 text-xs text-[#50655d]"><span>{n(0)}</span><span>{n(values.length - 1)}</span></div>
    <figcaption className="mt-3 flex flex-wrap gap-3 text-sm text-[#50655d]"><span className="flex items-center gap-2"><span className="h-1 w-4 rounded bg-[#0f6b57]" /> ژنتیک</span><span className="flex items-center gap-2"><span className="w-4 border-t-2 border-dashed border-[#786345]" /> موعد اول دسته‌ای</span><span className="mr-auto">محور افقی: نسل</span></figcaption>
  </figure>
}
