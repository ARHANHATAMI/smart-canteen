import {
  ArrowDown, ArrowLeft, ArrowUpLeft, CalendarDays, ChartNoAxesCombined, Check, ChefHat,
  Clock3, Dna, FlaskConical, GraduationCap, Info, LayoutGrid, ListOrdered, MapPin,
  Minus, Plus, Search, ShoppingBag, SlidersHorizontal, Timer, Utensils, Zap,
} from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { db, fetchData, type Usage } from './db'
import Login from './Login'
import { usePlan } from './usePlan'
import { menu, slots, capacity, maxPortions, names, tones, type Order, type Cooking, today, n, num, time, sum, price, itemsLabel, minutesSince13, kitchenClock } from './domain'

const tabs = [
  { key: 'student', label: 'سفارش غذا', icon: Utensils },
  { key: 'kitchen', label: 'پنل آشپزخانه', icon: ChefHat },
  { key: 'planner', label: 'زمان‌بندی ژنتیک', icon: Dna },
  { key: 'admin', label: 'گزارش مدیریت', icon: ChartNoAxesCombined },
] as const
type View = typeof tabs[number]['key']
const orderErrors: Record<string, string> = {
  slot_passed: 'این بازه گذشته است. بازه دیگری انتخاب کن.',
  slot_full: 'ظرفیت این بازه پر شد. بازه دیگری انتخاب کن.',
  out_of_stock: 'موجودی غذا کافی نیست.',
  daily_limit: 'امروز یک بار سفارش داده‌ای.',
  portion_limit: 'حداکثر ۲ پرس در روز.',
  kitchen_full: 'آشپزخانه تا این ساعت نمی‌رسد. بازه دیرتری انتخاب کن.',
  cannot_cancel: 'این سفارش دیگر قابل لغو نیست.',
}
const normalize = (text: string) => text.replace(/ي/g, 'ی').replace(/ك/g, 'ک')
const card = 'rounded-2xl border border-[#e2e8e6] bg-white'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0f6b57] px-4 text-sm font-extrabold text-white hover:bg-[#065b50] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600'
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#d9e5e1] bg-white px-4 text-sm font-bold text-[#125448] hover:bg-[#edf7f3] disabled:cursor-not-allowed disabled:text-slate-500'
const icons = 'grid size-11 shrink-0 place-items-center rounded-xl bg-[#eff7f4] text-[#0f6b57]'

function Photo({ src, alt, priority = false }: { src: string; alt: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false)
  return failed && priority ? null : failed
    ? <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#f6e3b4] to-[#bfe0cd] text-[#125448]" role="img" aria-label={alt}><Utensils size={44} strokeWidth={1.5} /></div>
    : <img src={src} alt={alt} loading={priority ? 'eager' : 'lazy'} onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" />
}

function Heading({ tag, title, description, action }: { tag: string; title: string; description: string; action?: ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-4">
    <div><p className="mb-1.5 text-sm font-extrabold text-[#0f6b57]">{tag}</p><h1 className="text-[clamp(1.8rem,3vw,2.65rem)] font-black leading-tight text-[#132721]">{title}</h1><p className="mt-2 text-sm leading-7 text-[#50655d]">{description}</p></div>
    {action}
  </div>
}

function Badge({ status }: { status: number }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-extrabold ${tones[status]}`}>{names[status]}</span>
}

function Metric({ title, value, caption, icon: Icon }: { title: string; value: ReactNode; caption: string; icon: typeof Clock3 }) {
  return <article className={`${card} p-4 sm:p-5`}>
    <div className="flex items-center justify-between gap-2"><p className="text-sm font-bold text-[#50655d]">{title}</p><span className={icons}><Icon size={19} /></span></div>
    <strong className="mt-3 block text-2xl font-black text-[#132721]">{value}</strong>
    <p className="mt-1 text-sm text-[#50655d]">{caption}</p>
  </article>
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return null
  return session ? <Dashboard key={session.user.id} userId={session.user.id} /> : <Login />
}

function Dashboard({ userId }: { userId: string }) {
  const [view, setView] = useState<View>('student')
  const [date, setDate] = useState('')
  const [orders, setOrders] = useState<Order[]>([])
  const [usage, setUsage] = useState<Usage[]>([])
  const [role, setRole] = useState('student')
  const [demo, setDemo] = useState(false)
  const [busy, setBusy] = useState(false)
  const [cart, setCart] = useState<Record<number, number>>({})
  const [slot, setSlot] = useState(45)
  const [category, setCategory] = useState('همه غذاها')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState(-1)
  const [generations, setGenerations] = useState(300)
  const [weight, setWeight] = useState(5)
  const [settings, setSettings] = useState({ generations: 300, weight: 5, seed: 3 })
  const [notice, setNotice] = useState('')
  const [completedMinutes, setCompletedMinutes] = useState(0)
  const [cooking, setCooking] = useState<Cooking | null>(null)
  const [day, setDay] = useState(today)
  const [ticket, setTicket] = useState<Order | null>(null)
  const tasks = useMemo(() => orders.filter((order) => order.status < 2).flatMap((order) => menu.filter((food) => order.items[food.id] && !order.done?.includes(food.id) && !(cooking?.food === food.id && cooking.orderIds.includes(order.id))).map((food) => ({ id: order.id, food: food.id, qty: order.items[food.id], duration: food.duration, due: order.due }))), [orders, cooking])
  const { plan, pending } = usePlan(tasks, settings.generations, settings.weight, settings.seed, kitchenClock(demo, completedMinutes, cooking))
  const waiting = new Set(tasks.map((task) => task.id)).size
  const staff = role !== 'student'
  const myOrders = orders.filter((order) => order.mine)
  const used = (due: number) => usage.filter((row) => row.due === due).reduce((total, row) => total + row.qty, 0)
  const stock = (id: number) => (menu.find((food) => food.id === id)?.stock || 0) - usage.filter((row) => row.food_id === id).reduce((total, row) => total + row.qty, 0)
  const count = sum(cart)
  // دقیقه فعلی آشپزخانه
  const now = kitchenClock(demo, completedMinutes, cooking)
  // توان آشپزخانه سمت سرور بررسی می‌شود، چون دانشجو سفارش دیگران را نمی‌بیند
  const slotProblem = (due: number) => {
    if (due <= now || (!demo && minutesSince13() >= due)) return 'گذشته'
    if (used(due) + count > capacity || used(due) >= capacity) return 'ظرفیت کافی نیست'
    return ''
  }
  const soldOut = menu.find((food) => (cart[food.id] || 0) > stock(food.id))
  const ordered = myOrders.length > 0
  const problem = soldOut ? `موجودی ${soldOut.name} کافی نیست` : slotProblem(slot)
  const statuses = names.map((_, i) => orders.filter((order) => order.status === i).length)

  useEffect(() => {
    setDate(new Intl.DateTimeFormat('fa-IR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Tehran' }).format(new Date()))
  }, [day])

  const fail = () => setNotice('ارتباط با سرور برقرار نشد. دوباره تلاش کن.')
  async function refresh() {
    try {
      const data = await fetchData(today(), userId)
      setOrders(data.orders); setUsage(data.usage); setRole(data.role); setDemo(data.demo); setCompletedMinutes(data.minutes); setCooking(data.cooking)
    } catch { fail() }
  }
  useEffect(() => {
    void refresh()
    const channel = db.channel('orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kitchen_state' }, () => void refresh())
      .subscribe()
    // برای دانشجو ظرفیت مصرف‌شده دیگران از Realtime نمی‌رسد؛ دوره‌ای تازه می‌شود
    const timer = setInterval(() => {
      if (today() !== day) { setDay(today()); setCart({}); setTicket(null) }
      void refresh()
    }, 30_000)
    return () => { clearInterval(timer); void db.removeChannel(channel) }
  }, [day])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 3500)
    return () => clearTimeout(timer)
  }, [notice])
  const eta = (id: number) => {
    const ends = plan.best.timeline.filter((batch) => batch.orderIds.includes(id)).map((batch) => batch.end)
    return ends.length ? plan.offset + Math.max(...ends) : cooking?.orderIds.includes(id) ? plan.offset : null
  }
  function go(next: View) {
    setView(next)
    setNotice('')
    window.scrollTo(0, 0)
  }
  function change(id: number, delta: number) {
    setCart((current) => ({ ...current, [id]: Math.max(0, Math.min(stock(id), maxPortions - sum(current) + (current[id] || 0), (current[id] || 0) + delta)) }))
    setNotice('')
  }
  // زمان تخمینی سفارش‌های تازه را دستگاه کادر برای دانشجو ثبت می‌کند
  useEffect(() => {
    if (!staff || pending) return
    for (const order of orders) {
      const value = eta(order.id)
      if (order.status < 2 && order.eta == null && value !== null) void db.from('orders').update({ eta: value }).eq('id', order.id).then()
    }
  }, [orders, plan, pending, staff])
  async function checkout() {
    if (!count || problem || busy || ordered) return
    const items = Object.fromEntries(Object.entries(cart).filter(([, qty]) => qty > 0))
    setBusy(true)
    const { data, error } = await db.functions.invoke('place-order', { body: { due: slot, items } })
    setBusy(false)
    if (error) {
      const code = await error.context?.json?.().then((body: { error?: string }) => body.error).catch(() => undefined)
      setNotice(orderErrors[code ?? ''] ?? 'سفارش ثبت نشد. دوباره تلاش کن.')
    } else {
      setTicket({ id: data.id as number, items, due: slot, status: 0, mine: true })
      setCart({})
      setNotice(`سفارش ${num(data.id as number)} برای ساعت ${time(slot)} ثبت شد.`)
    }
    await refresh()
  }
  async function cancelOrder(order: Order) {
    if (busy || !window.confirm(`سفارش ${num(order.id)} لغو شود؟`)) return
    setBusy(true)
    const { error } = await db.rpc('cancel_order', { p_id: order.id })
    setBusy(false)
    if (error) setNotice(orderErrors[error.message] ?? 'لغو سفارش انجام نشد. دوباره تلاش کن.')
    else {
      setTicket(null)
      setNotice(`سفارش ${num(order.id)} لغو شد.`)
    }
    await refresh()
  }
  async function write(...queries: PromiseLike<{ error: unknown }>[]) {
    setBusy(true)
    const results = await Promise.all(queries)
    setBusy(false)
    const ok = results.every((result) => !result.error)
    if (!ok) fail()
    return ok
  }
  async function startBatch() {
    const batch = plan.best.timeline[0]
    if (!batch || cooking || pending || busy) return
    const etas = Object.fromEntries(orders.filter((order) => order.status < 2 && eta(order.id) !== null).map((order) => [order.id, eta(order.id)]))
    await write(db.rpc('start_batch', { p_food: batch.food, p_ids: batch.orderIds, p_minutes: batch.end - batch.start, p_etas: etas }))
    await refresh()
  }
  async function finishBatch() {
    if (!cooking || busy) return
    if (await write(db.rpc('finish_batch'))) setNotice('دسته آماده شد.')
    await refresh()
  }
  async function deliver(order: Order) {
    if (!await write(db.from('orders').update({ status: 3 }).eq('id', order.id))) return
    setNotice(`سفارش ${num(order.id)} تحویل شد.`)
    await refresh()
  }
  const visibleOrders = [...orders].sort((a, b) => (eta(a.id) ?? Infinity) - (eta(b.id) ?? Infinity) || a.id - b.id)
    .filter((order) => (status < 0 || order.status === status) && (!query.trim() || normalize(`#${order.id} #${num(order.id)} ${itemsLabel(order.items)}`).includes(normalize(query.trim()))))
  const nextBatch = cooking || plan.best.timeline[0]

  return <div dir="rtl" className="min-h-dvh bg-[#f7f6f2] text-[#132721] [color-scheme:light] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-[#168c77]">
    <aside className="girih bg-[#0d3b32] text-white lg:fixed lg:inset-y-0 lg:right-0 lg:z-20 lg:flex lg:w-60 lg:flex-col">
      <div className="flex items-center gap-3 px-4 py-5 lg:px-6 lg:py-7">
        <div className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[#ffe3a1] text-[#174739]"><Utensils size={22} /></div>
        <div><div dir="ltr" className="text-lg font-black tracking-tight">SmartCanteen</div><p className="text-sm text-[#cee1d9]">دانشگاه صنعتی ارومیه</p></div>
      </div>
      <div className="mx-5 hidden h-px bg-white/15 lg:block" />
      <p className="mx-6 mt-7 hidden text-sm font-bold text-[#b0c9be] lg:block">فضای کاری</p>
      <nav aria-label="پنل‌های سامانه" className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col gap-1 border-t border-white/10 bg-[#0d3b32] p-2 lg:static lg:mt-3 lg:grid-flow-row lg:grid-cols-1 lg:gap-1.5 lg:border-0 lg:px-4">
        {tabs.filter((tab) => staff || tab.key === 'student').map(({ key, label, icon: Icon }) => <button key={key} onClick={() => go(key)} aria-current={view === key ? 'page' : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-[11px] font-extrabold lg:min-h-11 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-3 lg:text-sm ${view === key ? 'bg-[#ffe3a1] text-[#2b2408]' : 'text-[#e1ece7] hover:bg-white/10'}`}><Icon size={19} className="shrink-0" />{label}{view === key && <ArrowUpLeft size={16} className="mr-auto hidden lg:block" />}</button>)}
      </nav>
      <div className="mx-4 mb-5 mt-auto hidden items-center gap-3 rounded-xl border border-white/15 p-3 lg:flex"><GraduationCap size={22} className="shrink-0 text-[#bee8c7]" /><div><strong className="text-sm">سلف دانشگاه</strong><p className="text-xs text-[#cee1d9]">نسخه نمایشی</p></div></div>
    </aside>

    <div className="pb-24 lg:mr-60 lg:pb-0">
      <header className="border-b border-[#e1e8e3] bg-white">
        <div className="mx-auto flex min-h-16 max-w-[1540px] flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-8">
          <div className="flex items-center gap-2 text-sm text-[#50655d]"><LayoutGrid size={17} aria-hidden="true" /><span className="hidden sm:inline">فضای کاری /</span><strong className="text-[#132721]">{tabs.find((tab) => tab.key === view)?.label}</strong></div>
          <div className="flex items-center gap-3"><span className="hidden items-center gap-2 text-sm text-[#50655d] md:flex"><CalendarDays size={17} />{date || 'منوی روز'}</span><span className="rounded-full bg-[#eef5ef] px-3 py-1.5 text-xs font-extrabold text-[#305b48]">{demo ? 'دمو · ساعت شبیه‌سازی‌شده' : 'ساعت واقعی'}</span></div>
        </div>
      </header>
      <main className="mx-auto max-w-[1540px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        <div role="status" className={notice ? 'fixed inset-x-4 bottom-36 z-40 mx-auto flex max-w-md items-center gap-2 rounded-xl bg-[#0d3b32] px-4 py-3 text-sm font-bold text-white shadow-xl lg:bottom-6' : 'sr-only'}>{notice && <><Check size={18} />{notice}</>}</div>
        {view === 'student' && <>
          <Heading tag="پنل دانشجو" title="سلام، امروز چی می‌خوری؟" description="از منوی امروز انتخاب کن و ناهارت را در زمان دلخواه تحویل بگیر." action={<a href="#basket" className={secondary}><ShoppingBag size={17} /> سبد سفارش <span className="rounded-full bg-[#e6f4ec] px-2 text-xs">{n(count)}</span></a>} />
          <section className="girih relative overflow-hidden rounded-[28px] bg-[#0d3b32] text-white">
            <div className="grid items-center gap-6 p-6 sm:p-10 md:grid-cols-[1fr_auto]">
              <div>
                <h2 className="text-[clamp(2rem,4.5vw,3.4rem)] font-black leading-[1.35]">ناهارِ گرم،<br />بدون صف</h2>
                <p className="mt-3 max-w-sm leading-8 text-[#d5e7df]">غذا و ساعت تحویل رو انتخاب کن؛ آشپزخانه پخت رو برای رسیدن به موقع تو می‌چینه.</p>
                <a href="#today-menu" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#ffc43d] px-6 font-black text-[#1f2a12] hover:bg-[#ffd36b]">دیدن منوی امروز <ArrowDown size={18} /></a>
              </div>
              <div className="relative mx-auto h-48 w-72 sm:h-64 sm:w-96" aria-hidden="true">
                <img src="images/gheimeh.webp" alt="" className="absolute left-0 top-0 size-40 rounded-full border-4 border-[#ffc43d] object-cover shadow-2xl sm:size-52" />
                <img src="images/joojeh.webp" alt="" className="absolute bottom-0 right-0 size-44 rounded-full border-4 border-white object-cover shadow-2xl sm:size-60" />
              </div>
            </div>
          </section>
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <section id="today-menu" className="min-w-0 scroll-mt-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black">منوی امروز</h2><p className="mt-1 text-sm text-[#50655d]">{n(menu.length)} انتخاب برای ناهار</p></div><div className="flex flex-wrap gap-1.5" aria-label="دسته غذا">{['همه غذاها', 'کبابی', 'خورشتی'].map((item) => <button key={item} onClick={() => setCategory(item)} aria-pressed={category === item} className={`min-h-11 rounded-xl px-3 text-sm font-bold ${category === item ? 'bg-[#d9eee3] text-[#164b3e]' : 'bg-white text-[#50655d] hover:bg-[#eaf3ee]'}`}>{item}</button>)}</div></div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3 min-[1350px]:grid-cols-3">
                {menu.filter((food) => category === 'همه غذاها' || food.category === category).map((food) => <article key={food.id} className={`${card} group flex min-w-0 flex-col overflow-hidden shadow-[0_10px_30px_-18px_rgba(13,59,50,.35)]`}>
                  <div className="relative h-48 overflow-hidden bg-[#dde9df] sm:h-56 motion-safe:[&_img]:transition-transform motion-safe:[&_img]:duration-500 group-hover:[&_img]:scale-105"><Photo src={food.image} alt={food.name} /><span className="absolute right-3 top-3 rounded-lg bg-white px-2.5 py-1 text-xs font-black text-[#164b3e]">{food.category}</span></div>
                  <div className="flex flex-1 flex-col p-3.5"><h3 className="text-lg font-black">{food.name}</h3><p className="mb-3 mt-1 text-sm leading-6 text-[#50655d]">{food.description}</p><div className="mt-auto flex items-center justify-between gap-2 border-t border-[#e8eeea] pt-3"><span><strong className="font-black">{n(food.price)}</strong> <span className="text-sm text-[#50655d]">تومان</span></span><button onClick={() => change(food.id, 1)} disabled={ordered || count >= maxPortions || (cart[food.id] || 0) >= stock(food.id)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#ffc43d] px-4 text-sm font-black text-[#1f2a12] hover:bg-[#ffd36b] disabled:bg-slate-100 disabled:text-slate-500" aria-label={`افزودن ${food.name}`}><Plus size={18} /> افزودن</button></div></div>
                </article>)}
              </div>
            </section>
            <section id="basket" className={`${card} scroll-mt-5 p-4 sm:p-5`}>
              <div className="flex items-center gap-3"><span className={icons}><ShoppingBag size={21} /></span><div><h2 className="font-black">سبد سفارش</h2><p className="text-sm text-[#50655d]">{n(count)} پرس انتخاب‌شده</p></div></div>
              <div className="my-4 border-y border-[#e5ebe7] py-3">
                {!count && <p className="rounded-xl bg-[#f4f8f5] p-3 text-sm leading-6 text-[#50655d]">هنوز غذایی انتخاب نکرده‌ای. از منوی امروز شروع کن.</p>}
                {menu.filter((food) => cart[food.id]).map((food) => <div className="flex min-h-11 flex-wrap items-center justify-between gap-2" key={food.id}><span className="text-sm font-bold">{food.name}</span><div className="flex items-center gap-1"><button className={`${icons} hover:bg-[#d8eee2]`} onClick={() => change(food.id, -1)} aria-label={`کاهش تعداد ${food.name}`}><Minus size={15} /></button><span className="min-w-5 text-center text-sm">{n(cart[food.id])}</span><button className={`${icons} hover:bg-[#d8eee2] disabled:text-slate-500`} onClick={() => change(food.id, 1)} disabled={count >= maxPortions || cart[food.id] >= stock(food.id)} aria-label={`افزایش تعداد ${food.name}`}><Plus size={15} /></button></div></div>)}
              </div>
              <fieldset><legend className="mb-2 flex items-center gap-2 text-sm font-extrabold"><Clock3 size={17} className="text-[#0f6b57]" /> زمان تحویل</legend><div className="grid grid-cols-3 gap-2">{slots.map((item) => <button key={item} onClick={() => { setSlot(item); setNotice('') }} disabled={!!slotProblem(item)} aria-pressed={slot === item} className={`min-h-14 rounded-xl border px-1 text-sm font-black disabled:text-slate-500 ${slot === item ? 'border-[#0c7566] bg-[#e9f5ed] text-[#10564b]' : 'border-[#e2e8e6] text-[#50655d]'}`}><span dir="ltr" className="block">{time(item)}</span><span className="block text-xs font-medium">{slotProblem(item) || `${n(capacity - used(item))} ظرفیت`}</span></button>)}</div></fieldset>
              {problem && <p className="mt-2 text-sm text-amber-900">این بازه قابل انتخاب نیست ({problem}). بازه دیگری انتخاب کن یا تعداد را کم کن.</p>}
              <div className="my-4 flex items-center justify-between gap-2 border-t border-[#e5ebe7] pt-4 text-sm"><span>مبلغ کل</span><strong>{n(price(cart))} تومان</strong></div>
              <p className="mb-2 text-sm text-[#50655d]">{ordered ? 'سفارش امروزت ثبت شده است.' : 'هر دانشجو روزی یک سفارش، حداکثر ۲ پرس.'}</p>
              <button onClick={checkout} disabled={!count || !!problem || busy || ordered} className={`${primary} w-full`}>ثبت سفارش <ArrowLeft size={17} /></button>
              <p className="mt-3 flex items-center gap-2 text-sm text-[#50655d]"><MapPin size={16} /> تحویل حضوری از سلف دانشگاه</p>
            </section>
          </div>
          {myOrders.length > 0 && <section className={`${card} p-5`}><h2 className="mb-3 text-xl font-black">سفارش‌های من</h2>{myOrders.map((order) => <div key={order.id} className="border-t border-[#e5ebe7] py-4 text-sm"><div className="flex flex-wrap items-center gap-3"><strong>#{num(order.id)}</strong><span>{itemsLabel(order.items)}</span><Badge status={order.status} />{order.status < 2 && order.eta != null && <span className="text-[#0f6b57]">آماده حدود {time(order.eta)}</span>}<button className={`${secondary} mr-auto`} onClick={() => setTicket(order)}>مشاهده فیش</button>{order.status === 0 && !order.done?.length && !(cooking?.orderIds.includes(order.id)) && <button className={secondary} disabled={busy} onClick={() => void cancelOrder(order)}>لغو سفارش</button>}</div><ol className="mt-3 grid grid-cols-4 gap-1.5">{names.map((label, i) => <li key={label} className={`border-t-4 pt-2 text-xs ${i <= order.status ? 'border-[#0f6b57] font-extrabold' : 'border-[#e2e8e6] text-[#50655d]'}`}>{label}</li>)}</ol></div>)}</section>}
        </>}

        {view === 'kitchen' && <>
          <Heading tag="عملیات سلف" title="صف آشپزخانه" description="سفارش‌ها را از شروع پخت تا تحویل پیگیری کن." action={<button className={primary} onClick={() => go('planner')}><Dna size={18} /> برنامه ژنتیک</button>} />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{names.map((label, i) => <Metric key={label} title={label} value={n(statuses[i])} caption="سفارش" icon={[ListOrdered, ChefHat, Check, ShoppingBag][i]} />)}</div>
          {nextBatch && <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0d3b32] p-5 text-white"><div><p className="text-sm text-[#cee1d9]">{cooking ? 'در حال پخت' : 'دسته بعدی به پیشنهاد ژنتیک'}</p><strong className="mt-1 block text-2xl font-black">{n(nextBatch.qty)} × {menu.find((food) => food.id === nextBatch.food)!.name}</strong><p className="mt-1 text-sm">سفارش {nextBatch.orderIds.map((id) => `#${num(id)}`).join('، ')}</p></div><button className="min-h-11 rounded-xl bg-[#ffc43d] px-5 text-sm font-black text-[#183a2a]" disabled={!cooking && pending} onClick={cooking ? finishBatch : startBatch}>{cooking ? 'دسته آماده شد' : 'شروع پخت دسته'}</button></section>}
          <section className={`${card} p-4 sm:p-5`}><div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-black">سفارش‌ها</h2><p className="mt-1 text-sm text-[#50655d]">به ترتیب زمان آماده شدن</p></div><div className="flex flex-wrap gap-2"><label className="flex min-h-11 items-center gap-2 rounded-xl border border-[#d9e5e1] px-3"><Search size={17} /><input className="w-32 text-sm" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="شماره یا نام غذا" aria-label="جست‌وجوی سفارش" /></label><select aria-label="فیلتر وضعیت" value={status} onChange={(event) => setStatus(Number(event.target.value))} className={`${secondary} max-w-full`}><option value={-1}>همه وضعیت‌ها</option>{names.map((label, i) => <option key={label} value={i}>{label}</option>)}</select></div></div>
          {visibleOrders.length ? <ul>{visibleOrders.map((order) => <li key={order.id} className="grid gap-3 border-t border-[#e5ebe7] py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><div><div className="flex flex-wrap items-center gap-2"><strong>#{num(order.id)}</strong><Badge status={order.status} /><span className="text-sm text-[#50655d]">تحویل {time(order.due)}</span></div><p className="mt-1 text-sm text-[#50655d]">{itemsLabel(order.items)}</p></div><div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => setTicket(order)}>چاپ فیش</button>{order.status === 2 && <button className={secondary} onClick={() => deliver(order)}>تأیید تحویل</button>}</div></li>)}</ul> : <p className="rounded-xl bg-[#f4f8f5] p-4 text-sm">سفارشی با این فیلتر پیدا نشد.</p>}
          </section>
        </>}

        {view === 'planner' && <>
          <Heading tag="آزمایشگاه زمان‌بندی" title="موتور الگوریتم ژنتیک" description="ترتیب پخت را بهینه کن و نتیجه را با روش‌های نوبت ثبت (FIFO)، کوتاه‌ترین پخت (SPT) و زودترین موعد (EDD) بسنج." action={<span className="inline-flex items-center gap-2 rounded-full bg-[#e3f1e8] px-3 py-2 text-sm font-bold text-[#164b3e]"><FlaskConical size={17} /> {n(waiting)} سفارش قابل برنامه‌ریزی</span>} />
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0d3b32] p-5 text-white sm:p-6"><div className="flex items-center gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#d9f1dc] text-[#174739]"><SlidersHorizontal size={23} /></span><div><h2 className="text-lg font-black">تنظیمات اجرا</h2><p className="mt-1 text-sm text-[#deeee4]">جمعیت ۱۰۰ برنامه، یک ایستگاه پخت</p></div></div><form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); setSettings({ generations, weight, seed: settings.seed + 1 }); setNotice('نتیجه اجرای جدید به‌روزرسانی شد.') }}><label className="grid gap-1 text-sm">تعداد نسل<select className="min-h-11 rounded-lg bg-white px-3 text-[#132721]" value={generations} onChange={(event) => setGenerations(Number(event.target.value))}>{[25, 80, 150, 300].map((value) => <option key={value} value={value}>{n(value)} نسل</option>)}</select></label><label className="grid gap-1 text-sm">وزن دیرکرد<select className="min-h-11 rounded-lg bg-white px-3 text-[#132721]" value={weight} onChange={(event) => setWeight(Number(event.target.value))}>{[1, 3, 5, 10].map((value) => <option key={value} value={value}>{n(value)}</option>)}</select></label><button disabled={!tasks.length} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#ffc43d] px-4 text-sm font-black text-[#183a2a] hover:bg-white disabled:bg-slate-300"><Zap size={17} /> اجرای ژنتیک</button></form></section>
          <div className="grid gap-3 sm:grid-cols-2">
            <Metric title="میانگین زمان تا آماده شدن (از الان)" value={`${n(plan.best.wait)} دقیقه`} caption={`FIFO: ${n(plan.baseline.wait)} · SPT: ${n(plan.spt.wait)} · FIFO دسته‌ای: ${n(plan.batched.wait)} · موعد اول دسته‌ای: ${n(plan.edd.wait)} دقیقه`} icon={Timer} />
            <Metric title="سفارش‌های دیرآماده" value={n(plan.best.lateCount)} caption={`FIFO: ${n(plan.baseline.lateCount)} · SPT: ${n(plan.spt.lateCount)} · FIFO دسته‌ای: ${n(plan.batched.lateCount)} · موعد اول دسته‌ای: ${n(plan.edd.lateCount)} سفارش`} icon={Clock3} />
            <Metric title="بهترین امتیاز هزینه" value={n(plan.best.fitness)} caption={`FIFO: ${n(plan.baseline.fitness)} · SPT: ${n(plan.spt.fitness)} · FIFO دسته‌ای: ${n(plan.batched.fitness)} · موعد اول دسته‌ای: ${n(plan.edd.fitness)} · کمتر بهتر است`} icon={ChartNoAxesCombined} />
            <Metric title="بیشینه انتظار" value={`${n(plan.best.maxWait)} دقیقه`} caption={`FIFO: ${n(plan.baseline.maxWait)} · SPT: ${n(plan.spt.maxWait)} · FIFO دسته‌ای: ${n(plan.batched.maxWait)} · موعد اول دسته‌ای: ${n(plan.edd.maxWait)} دقیقه`} icon={Timer} />
          </div>
          {plan.best.timeline.length > 0 && <section className={`${card} p-5`}><h2 className="text-xl font-black">نوار زمانی پخت</h2><p className="mt-1 text-sm text-[#50655d]">هر بلوک یک دسته است و عرض آن زمان پخت را نشان می‌دهد.</p><div className="mt-4 overflow-x-auto"><div className="flex min-w-[560px] gap-1">{plan.best.timeline.map((batch) => <div key={`${batch.food}-${batch.start}`} style={{ flexGrow: batch.end - batch.start, flexBasis: 0 }} className={`min-w-0 rounded-xl p-3 text-xs ${['bg-amber-100 text-amber-950', 'bg-rose-100 text-rose-950', 'bg-teal-100 text-teal-950'][batch.food - 1]}`}><strong className="block truncate">{n(batch.qty)} × {menu.find((food) => food.id === batch.food)!.name}</strong><span className="mt-1 block">{n(batch.end - batch.start)} دقیقه</span></div>)}</div></div></section>}
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <section className={`${card} p-5`}><h2 className="text-xl font-black">روند بهترین امتیاز</h2><p className="mt-1 text-sm text-[#50655d]">{n(settings.generations)} نسل · وزن دیرکرد {n(settings.weight)}</p><Convergence values={plan.history} baseline={plan.edd.fitness} /><p className="mt-4 flex gap-2 text-sm leading-6 text-[#50655d]"><Info size={17} className="mt-1 shrink-0" /> هزینه = میانگین انتظار + وزن دیرکرد × میانگین دیرکرد + ۰٫۱ × زمان تکمیل + ۱۰۰ × تعداد سفارش دیرآماده. نتیجه بهترین برنامه پیدا‌شده در این اجراست.</p></section>
            <section className={`${card} p-5`}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-black">ترتیب پیشنهادی پخت</h2><button className={secondary} disabled={!tasks.length} onClick={() => go('kitchen')}>رفتن به آشپزخانه <ArrowLeft size={17} /></button></div>{plan.best.timeline.length ? <ol className="mt-3">{plan.best.timeline.map((batch, i) => <li key={`${batch.food}-${batch.start}`} className="flex items-center gap-3 border-t border-[#e5ebe7] py-3 text-sm"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#e9f5ed] font-black text-[#125448]">{n(i + 1)}</span><div className="min-w-0 flex-1"><strong>{n(batch.qty)} × {menu.find((food) => food.id === batch.food)!.name}</strong><p className="text-[#50655d]">سفارش {batch.orderIds.map((id) => `#${num(id)}`).join('، ')}</p></div><span dir="ltr" className="shrink-0 font-bold text-[#125448]">{time(plan.offset + batch.start)}–{time(plan.offset + batch.end)}</span></li>)}</ol> : <p className="mt-4 text-sm text-[#50655d]">در حال حاضر سفارشی در انتظار پخت نیست.</p>}</section>
          </div>
        </>}

        {view === 'admin' && <>
          <Heading tag="مدیریت سلف" title="گزارش عملیات" description="وضعیت سفارش‌ها، ارزش سفارش‌های ثبت‌شده و ظرفیت تحویل امروز." />
          <div className="grid gap-3 sm:grid-cols-3"><Metric title="کل سفارش‌ها" value={n(orders.length)} caption="سفارش‌های امروز" icon={ShoppingBag} /><Metric title="ارزش سفارش‌ها" value={n(orders.reduce((total, order) => total + price(order.items), 0))} caption="تومان · بدون پرداخت واقعی" icon={ChartNoAxesCombined} /><Metric title="تحویل‌شده" value={n(statuses[3])} caption="سفارش" icon={Check} /></div>
          <section className={`${card} p-5`}><h2 className="text-xl font-black">ظرفیت بازه‌های تحویل</h2>{slots.map((item) => <div key={item} className="mt-5"><div className="mb-2 flex justify-between gap-3 text-sm"><strong dir="ltr">{time(item)}</strong><span>{n(used(item))} از {n(capacity)} پرس</span></div><progress aria-label={`ظرفیت مصرف‌شده ساعت ${time(item)}`} value={used(item)} max={capacity} className="h-3 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-[#edf2ef] [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-[#0f6b57] [&::-moz-progress-bar]:bg-[#0f6b57]" /></div>)}</section>
        </>}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e1e8e3] pt-4 text-sm text-[#50655d]"><span>دانشگاه صنعتی ارومیه · سامانه سفارش غذای دانشگاه</span><button className={secondary} onClick={() => void db.auth.signOut()}>خروج از حساب</button></footer>
      </main>
      {view === 'student' && count > 0 && <a href="#basket" className={`${primary} fixed inset-x-4 bottom-20 z-20 shadow-xl lg:hidden`}><ShoppingBag size={17} /> {n(count)} پرس · {n(price(cart))} تومان · مشاهده سبد</a>}
      {ticket && <div role="dialog" aria-modal="true" aria-label="فیش سفارش" className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={() => setTicket(null)} onKeyDown={(event) => {
        if (event.key === 'Escape') setTicket(null)
        if (event.key !== 'Tab') return
        // تمرکز کیبورد داخل پنجره می‌ماند
        const buttons = [...event.currentTarget.querySelectorAll('button')]
        const next = (buttons.indexOf(document.activeElement as HTMLButtonElement) + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length
        event.preventDefault()
        buttons[next]?.focus()
      }}>
        <div tabIndex={-1} className="ticket w-full max-w-xs rounded-2xl bg-white p-6 text-center" onClick={(event) => event.stopPropagation()}>
          <p className="text-sm font-bold">سلف دانشگاه صنعتی ارومیه</p>
          <strong className="my-3 block text-4xl font-black">#{num(ticket.id)}</strong>
          <ul className="border-y border-dashed border-slate-400 py-3 text-sm leading-8">{menu.filter((food) => ticket.items[food.id]).map((food) => <li key={food.id}>{n(ticket.items[food.id])} × {food.name}</li>)}</ul>
          <p className="mt-3 text-sm">تحویل ساعت <strong>{time(ticket.due)}</strong></p>
          <p className="mt-1 text-sm">{n(price(ticket.items))} تومان</p>
          <div className="mt-4 flex gap-2 print:hidden"><button autoFocus className={`${primary} flex-1`} onClick={() => window.print()}>چاپ</button><button className={`${secondary} flex-1`} onClick={() => setTicket(null)}>بستن</button></div>
        </div>
      </div>}
    </div>
  </div>
}

function Convergence({ values, baseline }: { values: number[]; baseline: number }) {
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
