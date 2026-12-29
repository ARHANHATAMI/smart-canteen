// برنامه پخت (دسته‌بندی و ترتیب) را الگوریتم ژنتیک می‌سازد.
// پذیرش سفارش جدید با جست‌وجوی دقیق (برنامه‌ریزی پویا) بررسی می‌شود؛ پاسخ آن یکی از بذرهای ژنتیک است.
// هر کار = یک غذا از یک سفارش. کروموزوم = ترتیب کارها + ژن «ادغام با دسته قبلی».
export type Task = { id: number; food: number; qty: number; duration: number; due: number }
export type Batch = { food: number; qty: number; orderIds: number[]; start: number; end: number }
type Chromosome = { order: number[]; join: boolean[] }

const POPULATION = 100
const ELITES = 4
const MAX_BATCH = 10 // حداکثر پرس در یک دیگ/منقل
// سقف جست‌وجوی دقیق تا درخواست گیر نکند؛ اگر پر شود «برنامه بدون دیرکرد پیدا نشد» فرض می‌شود
const MAX_STEPS = 20000

function evaluate(tasks: Task[], genes: Chromosome, lateWeight: number) {
  const timeline: Batch[] = []
  let base = 0
  let finish = 0
  for (const i of genes.order) {
    const task = tasks[i]
    const last = timeline.at(-1)
    if (last && genes.join[i] && last.food === task.food && last.qty + task.qty <= MAX_BATCH) {
      // زمان دسته = زمان پایه + یک دقیقه برای هر پرس اضافه
      last.qty += task.qty
      last.orderIds.push(task.id)
      last.end = finish = last.start + base + last.qty - 1
    } else {
      base = task.duration
      const start = finish
      finish += base + task.qty - 1
      timeline.push({ food: task.food, qty: task.qty, orderIds: [task.id], start, end: finish })
    }
  }
  // سفارش وقتی آماده است که همه غذاهایش پخته شده باشد
  const ready = new Map<number, number>()
  for (const batch of timeline) for (const id of batch.orderIds) ready.set(id, batch.end)
  const due = new Map(tasks.map((task) => [task.id, task.due]))
  let wait = 0
  let lateness = 0
  let lateCount = 0
  for (const [id, end] of ready) {
    const late = Math.max(0, end - due.get(id)!)
    wait += end
    lateness += late
    lateCount += Number(late > 0)
  }
  const count = ready.size || 1
  return {
    timeline, finish, maxWait: Math.max(0, ...ready.values()), wait: wait / count, lateness: lateness / count, lateCount,
    // جریمه ۱۰۰ برای هر سفارش دیرآماده: برنامه بدون دیرکرد همیشه برنده است
    fitness: wait / count + lateWeight * lateness / count + 0.1 * finish + 100 * lateCount,
  }
}

// برنامه‌ای بدون دیرکرد پیدا می‌کند (برنامه‌ریزی پویا)، وگرنه null.
// فرض: کارهای هر غذا به ترتیب موعد پخته می‌شوند و هر دسته بازه‌ای پیوسته از آن‌هاست.
function onTimePlan(jobs: Task[]): Chromosome | null {
  const queues = [...new Set(jobs.map((job) => job.food))].map((food) =>
    jobs.map((_, i) => i).filter((i) => jobs[i].food === food).sort((a, b) => jobs[a].due - jobs[b].due))
  const dues = [...new Set(jobs.map((job) => job.due))].sort((a, b) => a - b)
  let steps = 0
  // کران پایین: اگر کارهای یک مهلت در بهترین حالت هم جا نشوند، این شاخه بی‌فایده است
  const hopeless = (done: number[], time: number) => dues.some((due) => {
    let need = 0
    queues.forEach((queue, f) => {
      let qty = 0
      for (let i = done[f]; i < queue.length && jobs[queue[i]].due <= due; i++) qty += jobs[queue[i]].qty
      if (qty) need += qty + Math.ceil(qty / MAX_BATCH) * (jobs[queue[done[f]]].duration - 1)
    })
    return need > 0 && time + need > due
  })
  const failedAt = new Map<string, number>()
  // از زمان time، باقی‌مانده کارها را بچین
  const solve = (done: number[], time: number): number[][] | null => {
    if (done.every((count, f) => count === queues[f].length)) return []
    const key = done.join()
    if (time >= (failedAt.get(key) ?? Infinity)) return null
    if (++steps > MAX_STEPS) return null
    if (hopeless(done, time)) {
      failedAt.set(key, time)
      return null
    }
    // اول غذایی که زودترین مهلت را دارد
    const foods = queues.map((_, f) => f).filter((f) => done[f] < queues[f].length)
      .sort((a, b) => jobs[queues[a][done[a]]].due - jobs[queues[b][done[b]]].due)
    for (const f of foods) {
      const batch: number[] = []
      let qty = 0
      const options: number[][] = []
      for (const i of queues[f].slice(done[f])) {
        qty += jobs[i].qty
        if (batch.length && qty > MAX_BATCH) break
        batch.push(i)
        options.push([...batch])
      }
      for (const option of options.reverse()) {
        const end = time + jobs[option[0]].duration + option.reduce((total, i) => total + jobs[i].qty, 0) - 1
        if (end > jobs[option[0]].due) continue
        const rest = solve(done.map((count, k) => (k === f ? count + option.length : count)), end)
        if (rest) return [option, ...rest]
      }
    }
    failedAt.set(key, time)
    return null
  }
  const batches = solve(queues.map(() => 0), 0)
  return batches && { order: batches.flat(), join: toJoin(jobs.length, batches) }
}

// ژن ادغام بر اساس اندیس کار است: اولین کار هر دسته false
function toJoin(size: number, batches: number[][]) {
  const join = Array<boolean>(size).fill(true)
  for (const batch of batches) join[batch[0]] = false
  return join
}

export function fitsDeadlines(tasks: Task[], offset: number) {
  return onTimePlan(tasks.map((job) => ({ ...job, due: job.due - offset }))) !== null
}

// سفارش‌هایی که به‌موقع جا می‌شوند مهلت اصلی خود را نگه می‌دارند؛ فقط مهلت سفارش‌های
// عقب‌افتاده، به کمترین مقدار لازم، عقب می‌رود. سپس سفارش جدید باید به‌موقع جا شود.
export function fitsNewOrder(queue: Task[], added: Task[], offset: number) {
  const kept: Task[] = []
  const late: Task[] = []
  for (const job of [...queue].sort((a, b) => a.due - b.due)) {
    if (fitsDeadlines([...kept, job], offset)) kept.push(job)
    else late.push(job)
  }
  const relaxed = (delay: number) => [...kept, ...late.map((job) => ({ ...job, due: job.due + delay }))]
  let low = 0
  let high = offset + 2000
  while (low < high) {
    const mid = (low + high) >> 1
    if (fitsDeadlines(relaxed(mid), offset)) high = mid
    else low = mid + 1
  }
  return fitsDeadlines([...relaxed(low), ...added], offset)
}

export function runGenetic(tasks: Task[], generations: number, lateWeight: number, seed: number, offset = 0) {
  const jobs = tasks.map((job) => ({ ...job, due: job.due - offset }))
  let state = seed || 1
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const index = (size: number) => Math.floor(random() * size)
  const score = (genes: Chromosome) => evaluate(jobs, genes, lateWeight)
  // FIFO: به ترتیب ثبت و بدون دسته‌بندی
  const fifo: Chromosome = { order: jobs.map((_, i) => i), join: jobs.map(() => false) }
  const baseline = score(fifo)
  // SPT: کوتاه‌ترین زمان پخت اول، بدون دسته‌بندی
  const time = (i: number) => jobs[i].duration + jobs[i].qty - 1
  const sptGenes: Chromosome = { order: [...fifo.order].sort((a, b) => time(a) - time(b)), join: fifo.join }
  const spt = score(sptGenes)
  // زودترین موعد اول (EDD) همراه با دسته‌بندی
  const byDue = [...fifo.order].sort((a, b) => jobs[a].due - jobs[b].due || jobs[a].food - jobs[b].food)
  const eddGenes: Chromosome = { order: byDue, join: jobs.map(() => true) }
  const edd = score(eddGenes)
  const history: number[] = []
  if (!jobs.length) return { baseline, spt, batched: baseline, edd: baseline, best: baseline, history, offset }

  // ۱) جمعیت اولیه تصادفی
  // FIFO دسته‌ای: غذاهای یکسان کنار هم (به ترتیب اولین ثبت) و ادغام تا سقف ظرفیت
  const foods = [...new Set(jobs.map((job) => job.food))]
  const batchedGenes: Chromosome = { order: [...fifo.order].sort((a, b) => foods.indexOf(jobs[a].food) - foods.indexOf(jobs[b].food)), join: jobs.map(() => true) }
  const batched = score(batchedGenes)
  const feasible = onTimePlan(jobs)
  const seeds = [fifo, sptGenes, batchedGenes, eddGenes, ...(feasible ? [feasible] : [])]
  let population: Chromosome[] = [...seeds, ...Array.from({ length: POPULATION - seeds.length }, () => {
    const order = [...fifo.order]
    for (let i = order.length - 1; i > 0; i--) {
      const j = index(i + 1)
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    return { order, join: jobs.map(() => random() < 0.5) }
  })]
  let best = baseline
  for (let g = 0; g <= generations; g++) {
    const ranked = population.map((genes) => ({ genes, result: score(genes) }))
      .sort((a, b) => a.result.fitness - b.result.fitness)
    best = ranked[0].result
    history.push(best.fitness)
    if (g === generations) break
    // ۲) انتخاب تورنمنتی (۳ تایی)؛ ranked مرتب است، پس کمترین اندیس برنده است
    const select = () => ranked[Math.min(index(POPULATION), index(POPULATION), index(POPULATION))].genes
    // ۵) نخبه‌گرایی
    const seen = new Set<number>()
    population = []
    for (const { genes, result } of ranked) {
      if (seen.has(result.fitness)) continue
      seen.add(result.fitness)
      population.push(genes)
      if (population.length === ELITES) break
    }
    while (population.length < POPULATION) {
      const first = select()
      const second = select()
      // ۳) Order Crossover
      const [from, to] = [index(jobs.length), index(jobs.length)].sort((a, b) => a - b)
      const slice = first.order.slice(from, to + 1)
      const order = second.order.filter((i) => !slice.includes(i))
      order.splice(from, 0, ...slice)
      const join = first.join.map((gene, i) => (random() < 0.5 ? gene : second.join[i]))
      // ۴) جهش: جابه‌جایی، انتقال یک کار به جای دیگر، و تغییر ژن ادغام
      if (random() < 0.3) {
        const a = index(order.length)
        const b = index(order.length)
        ;[order[a], order[b]] = [order[b], order[a]]
      }
      if (random() < 0.4) {
        const [moved] = order.splice(index(order.length), 1)
        order.splice(index(order.length + 1), 0, moved)
      }
      if (random() < 0.5) {
        const i = index(join.length)
        join[i] = !join[i]
      }
      population.push({ order, join })
    }
  }
  return { baseline, spt, batched, edd, best, history, offset }
}
