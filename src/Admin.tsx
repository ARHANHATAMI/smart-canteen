import { ChartNoAxesCombined, Check, ShoppingBag } from 'lucide-react'
import { slots, capacity, n, time, price, type Order } from './domain'
import { card, Heading, Metric } from './ui'

export default function Admin({ orders, used }: { orders: Order[]; used: (due: number) => number }) {
  const delivered = orders.filter((order) => order.status === 3).length
  return <>
          <Heading tag="مدیریت سلف" title="گزارش عملیات" description="وضعیت سفارش‌ها، ارزش سفارش‌های ثبت‌شده و ظرفیت تحویل امروز." />
          <div className="grid gap-3 sm:grid-cols-3"><Metric title="کل سفارش‌ها" value={n(orders.length)} caption="سفارش‌های امروز" icon={ShoppingBag} /><Metric title="ارزش سفارش‌ها" value={n(orders.reduce((total, order) => total + price(order.items), 0))} caption="تومان · بدون پرداخت واقعی" icon={ChartNoAxesCombined} /><Metric title="تحویل‌شده" value={n(delivered)} caption="سفارش" icon={Check} /></div>
          <section className={`${card} p-5`}><h2 className="text-xl font-black">ظرفیت بازه‌های تحویل</h2>{slots.map((item) => <div key={item} className="mt-5"><div className="mb-2 flex justify-between gap-3 text-sm"><strong dir="ltr">{time(item)}</strong><span>{n(used(item))} از {n(capacity)} پرس</span></div><progress aria-label={`ظرفیت مصرف‌شده ساعت ${time(item)}`} value={used(item)} max={capacity} className="h-3 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-[#edf2ef] [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-[#0f6b57] [&::-moz-progress-bar]:bg-[#0f6b57]" /></div>)}</section>
        </>
}
