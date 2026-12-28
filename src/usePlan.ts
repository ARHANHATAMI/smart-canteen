import { useEffect, useMemo, useState } from 'react'
import { runGenetic, type Task } from './genetic-scheduler'

// ژنتیک در Web Worker اجرا می‌شود تا رابط کاربری قفل نشود
export function usePlan(tasks: Task[], generations: number, weight: number, seed: number, offset: number) {
  const args = useMemo(() => [tasks, generations, weight, seed, offset] as const, [tasks, generations, weight, seed, offset])
  const quick = useMemo(() => runGenetic(tasks, 0, weight, seed, offset), [tasks, weight, seed, offset])
  const [result, setResult] = useState<{ args: typeof args; plan: typeof quick } | null>(null)
  useEffect(() => {
    const worker = new Worker(new URL('./planner.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event) => setResult({ args, plan: event.data })
    worker.onerror = () => setResult({ args, plan: runGenetic(...args) })
    worker.postMessage(args)
    return () => worker.terminate()
  }, [args])
  const ready = result?.args === args
  return { plan: ready ? result.plan : quick, pending: !ready }
}
