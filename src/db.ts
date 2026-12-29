import { createClient } from '@supabase/supabase-js'
import type { Order, Cooking } from './domain'

// کلید publishable عمومی است؛ امنیت با RLS سمت سرور تأمین می‌شود
export const db = createClient('https://otlyqsqrjmaswoidsdax.supabase.co', 'sb_publishable__gQOSE16D_1lXo6mJrhMwg_SdAapV9r')
export type Usage = { due: number; food_id: number; qty: number }
type Row = { id: number; due: number; status: number; user_id: string; eta: number | null; order_items: { food_id: number; qty: number; done: boolean }[] }

export async function fetchData(day: string, userId: string) {
  const [orders, usage, profile, kitchen, settings, food] = await Promise.all([
    db.from('orders').select('id,due,status,user_id,eta,order_items(food_id,qty,done)').eq('day', day).order('id'),
    db.rpc('today_usage'),
    db.from('profiles').select('role').eq('id', userId).single(),
    db.from('kitchen_state').select('minutes,cooking').eq('day', day).maybeSingle(),
    db.from('app_settings').select('demo').single(),
    db.from('menu_items').select('id,name,price,category,duration,stock'),
  ])
  const error = orders.error || usage.error || profile.error || kitchen.error || settings.error || food.error
  if (error) throw error
  return {
    menu: food.data!,
    demo: settings.data!.demo as boolean,
    role: profile.data!.role as string,
    minutes: (kitchen.data?.minutes ?? 0) as number,
    cooking: (kitchen.data?.cooking ?? null) as Cooking | null,
    usage: usage.data as Usage[],
    orders: (orders.data as Row[]).map((row): Order => ({
      id: row.id, due: row.due, status: row.status, mine: row.user_id === userId, eta: row.eta,
      items: Object.fromEntries(row.order_items.map((item) => [item.food_id, item.qty])),
      done: row.order_items.filter((item) => item.done).map((item) => item.food_id),
    })),
  }
}
