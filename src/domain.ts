export const menu = [
  { id: 1, name: 'چلو کباب کوبیده', description: 'برنج زعفرانی، دو سیخ کوبیده و گوجه کبابی', price: 98000, category: 'کبابی', stock: 60, duration: 13, image: 'images/koobideh.jpg' },
  { id: 2, name: 'جوجه کباب زعفرانی', description: 'جوجه گریل‌شده، برنج ایرانی و گوجه', price: 89000, category: 'کبابی', stock: 50, duration: 11, image: 'images/joojeh.webp' },
  { id: 3, name: 'خورشت قیمه', description: 'خورشت لپه با خلال سیب‌زمینی و برنج', price: 79000, category: 'خورشتی', stock: 50, duration: 6, image: 'images/gheimeh.webp' },
] as const
export const slots = [30, 45, 60]
export const capacity = 24
export const maxPortions = 2 // سقف هر دانشجو در روز
// دقیقه‌های گذشته از ساعت ۱۳ به وقت تهران (بازه ۳۰ یعنی ۱۳:۳۰)
export function minutesSince13() {
  const [hour, minute, second] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number)
  return Math.ceil((hour - 13) * 60 + minute + second / 60)
}
// ساعت آشپزخانه: در دمو فقط دقیقه‌های پخت؛ در حالت واقعی هرگز عقب‌تر از ساعت واقعی نیست
export function kitchenClock(demo: boolean, minutes: number, cooking: Cooking | null) {
  const simulated = minutes + (cooking?.minutes || 0)
  return demo ? simulated : Math.max(simulated, minutesSince13(), cooking ? (cooking.at ?? 0) + cooking.minutes : 0)
}
export const names = ['در صف پخت', 'در حال آماده‌سازی', 'آماده تحویل', 'تحویل‌شده'] as const
export const tones = ['bg-slate-100 text-slate-700', 'bg-amber-100 text-amber-900', 'bg-teal-50 text-teal-800', 'bg-slate-100 text-slate-700']
export type Order = { id: number; items: Record<number, number>; due: number; status: number; mine?: boolean; eta?: number | null; done?: number[] }
export type Cooking = { food: number; qty: number; orderIds: number[]; minutes: number; at?: number }
export const initialOrders: Order[] = [
  { id: 1041, items: { 1: 3 }, due: 60, status: 0 },
  { id: 1042, items: { 2: 1 }, due: 45, status: 0 },
  { id: 1043, items: { 3: 2 }, due: 30, status: 0 },
  { id: 1044, items: { 3: 1 }, due: 30, status: 0 },
  { id: 1045, items: { 2: 2 }, due: 45, status: 2 },
]
export type Saved = { day: string; orders: Order[]; minutes: number; cooking: Cooking | null }
export const storageKey = 'canteen-v4'
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date())
export const fresh = (): Saved => ({ day: today(), orders: initialOrders, minutes: 0, cooking: null })
export const validItems = (items: unknown) => !!items && typeof items === 'object' && Object.entries(items).every(([id, qty]) => menu.some((food) => food.id === Number(id)) && Number.isInteger(qty) && (qty as number) > 0)
// داده خراب یا مربوط به روز قبل کنار گذاشته می‌شود
export function load(): Saved {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || '') as Saved
    const valid = data.day === today() && Number.isFinite(data.minutes)
      && Array.isArray(data.orders) && data.orders.every((order) => Number.isInteger(order.id) && validItems(order.items) && slots.includes(order.due) && order.status in names && (!order.done || Array.isArray(order.done)))
      && (data.cooking === null || (Array.isArray(data.cooking.orderIds) && menu.some((food) => food.id === data.cooking!.food) && Number.isFinite(data.cooking.minutes)))
    return valid ? data : fresh()
  } catch { return fresh() }
}
export const fa = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 })
export const n = (num: number) => fa.format(num)
export const num = (id: number) => new Intl.NumberFormat('fa-IR', { useGrouping: false }).format(id)
export const time = (minutes: number) => `${n(13 + Math.floor(minutes / 60))}:${String(minutes % 60).padStart(2, '0').replace(/\d/g, (digit) => n(Number(digit)))}`
export const sum = (items: Record<number, number>) => Object.values(items).reduce((a, b) => a + b, 0)
export const price = (items: Record<number, number>) => menu.reduce((total, food) => total + food.price * (items[food.id] || 0), 0)
export const itemsLabel = (items: Record<number, number>) => menu.filter((food) => items[food.id]).map((food) => `${n(items[food.id])} × ${food.name}`).join('، ')
