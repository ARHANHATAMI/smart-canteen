import { runGenetic } from './genetic-scheduler'

self.onmessage = (event: MessageEvent<Parameters<typeof runGenetic>>) => self.postMessage(runGenetic(...event.data))
