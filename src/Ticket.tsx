import { menu, n, num, time, price, type Order } from './domain'
import { primary, secondary } from './ui'

export default function Ticket({ ticket, onClose }: { ticket: Order; onClose: () => void }) {
  return <div role="dialog" aria-modal="true" aria-label="فیش سفارش" className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={() => onClose()} onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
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
          <div className="mt-4 flex gap-2 print:hidden"><button autoFocus className={`${primary} flex-1`} onClick={() => window.print()}>چاپ</button><button className={`${secondary} flex-1`} onClick={() => onClose()}>بستن</button></div>
        </div>
      </div>
}
