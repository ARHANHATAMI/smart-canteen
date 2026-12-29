import { createClient } from 'npm:@supabase/supabase-js@2'
import { fitsNewOrder, type Task } from './genetic-scheduler.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const known = ['slot_passed', 'slot_full', 'out_of_stock', 'daily_limit', 'portion_limit', 'kitchen_full']

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const { data: auth } = await admin.auth.getUser(req.headers.get('Authorization')?.replace('Bearer ', '') ?? '')
  if (!auth.user) return reply({ error: 'not_signed_in' }, 401)
  const body = await req.json().catch(() => null)
  const due = body?.due
  const check = body?.check === true
  const items = Object.entries((body?.items ?? {}) as Record<string, number>)
  const portions = items.reduce((total, [, qty]) => total + qty, 0)
  if ((!check && (![30, 45, 60].includes(due) || !items.length)) || !items.every(([, qty]) => Number.isInteger(qty) && qty > 0))
    return reply({ error: 'bad_request' }, 400)
  if (portions > 2) return reply({ error: 'portion_limit' }, 409)

  // فقط بررسی: آشپزخانه به کدام بازه‌ها می‌رسد؟ سبد خالی یعنی حداقل یک پرس از یکی از غذاها
  if (check) {
    const { data: queue, error } = await admin.rpc('kitchen_snapshot')
    if (error) return reply({ error: 'failed' }, 500)
    if (items.some(([food]) => !queue.durations[food])) return reply({ error: 'bad_request' }, 400)
    const carts: [string, number][][] = items.length ? [items] : Object.keys(queue.durations).map((food) => [[food, 1]])
    const slots = Object.fromEntries([30, 45, 60].map((slot) => [slot, carts.some((cart) => fitsNewOrder(queue.tasks,
      cart.map(([food, qty]) => ({ id: Number.MAX_SAFE_INTEGER, food: Number(food), qty, duration: queue.durations[food], due: slot })), queue.offset))]))
    return reply({ slots })
  }

  // اگر صف بین بررسی و ثبت تغییر کند، دوباره بررسی می‌شود
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: queue, error } = await admin.rpc('kitchen_snapshot')
    if (error) break
    if (items.some(([food]) => !queue.durations[food])) return reply({ error: 'bad_request' }, 400)
    const added: Task[] = items.map(([food, qty]) => ({ id: Number.MAX_SAFE_INTEGER, food: Number(food), qty, duration: queue.durations[food], due }))
    if (!fitsNewOrder(queue.tasks, added, queue.offset)) return reply({ error: 'kitchen_full' }, 409)
    const placed = await admin.rpc('place_order_checked', { p_user: auth.user.id, p_due: due, p_items: body.items, p_seen: queue.seen })
    if (!placed.error) return reply({ id: placed.data })
    if (placed.error.message.includes('queue_changed')) continue
    const code = known.find((name) => placed.error!.message.includes(name))
    return reply({ error: code ?? 'failed' }, code ? 409 : 500)
  }
  return reply({ error: 'failed' }, 500)
})
