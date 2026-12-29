import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fitsDeadlines, fitsNewOrder, runGenetic, type Task } from '../src/genetic-scheduler.ts'

const durations = [0, 13, 11, 6]
let state = 7
const random = (size: number) => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return Math.floor((state / 4294967296) * size)
}
const task = (id: number, food: number, qty: number, due: number): Task => ({ id, food, qty, due, duration: durations[food] })
const scenario = (orders: number) => Array.from({ length: orders }, (_, id) => task(id, 1 + random(3), 1 + random(4), [30, 45, 60][random(3)]))

test('پذیرش سفارش و زمان‌بند ژنتیک با هم سازگارند', () => {
  for (let k = 0; k < 600; k++) {
    const tasks = scenario(2 + random(7))
    const late = runGenetic(tasks, 40, 5, 3).best.lateCount
    assert.equal(fitsDeadlines(tasks, 0), late === 0, JSON.stringify(tasks))
  }
})

test('هیچ کاری گم نمی‌شود و ظرفیت دسته رعایت می‌شود', () => {
  const tasks = scenario(30)
  const { timeline } = runGenetic(tasks, 40, 5, 3).best
  assert.equal(timeline.reduce((sum, batch) => sum + batch.qty, 0), tasks.reduce((sum, t) => sum + t.qty, 0))
  assert.ok(timeline.every((batch) => batch.qty <= 10))
})

test('فشار زیاد سریع بررسی می‌شود', () => {
  const start = performance.now()
  for (let k = 0; k < 20; k++) fitsDeadlines(scenario(40), 0)
  fitsDeadlines(Array.from({ length: 30 }, (_, id) => task(id, 1 + (id % 3), 1, 60)), 0)
  assert.ok(performance.now() - start < 2000)
})

test('سفارش عقب‌افتاده قبلی همه سفارش‌های جدید را نمی‌بندد', () => {
  const queue = [task(1, 1, 1, 30)]
  assert.equal(fitsNewOrder(queue, [task(2, 1, 1, 60)], 29), true)
  assert.equal(fitsNewOrder(queue, [task(2, 2, 1, 45)], 29), false)
})

test('سفارش عقب‌افتاده باعث دیر شدن سفارش به‌موقع نمی‌شود', () => {
  const queue = [task(1, 1, 1, 30), task(2, 2, 1, 60)]
  assert.equal(fitsNewOrder(queue, [task(3, 1, 1, 60)], 29), false)
})
