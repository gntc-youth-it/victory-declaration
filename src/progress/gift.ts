import { drawTreasure, type DrawResult } from '../api/treasure'
import { getProgress, recordOpened } from './progress'

// 깜짝 선물 열기. 뽑기는 서버의 어묵 교환권을 쓰므로 결과를 잃어버리거나 같은 기회로 두 번 뽑지 않게 한다.
// 화면(컴포넌트)이 아니라 여기서 서버에 보내고 결과를 남기는 까닭이다.
//
// - 결과가 오면 바로 남긴다. 여는 모습을 보여 주는 동안 새로고침하거나 창을 닫아도 결과가 남는다
// - 같은 QR을 여는 중이면 서버에 다시 보내지 않고 그 결과를 같이 기다린다. 다른 화면에 갔다 돌아와도 마찬가지다
// - 한 번에 하나씩 연다. 앞에서 교환권을 받았으면 뒤의 선물은 서버에 보내지 않는다

// UNAVAILABLE: 이미 교환권을 받았거나 이 QR의 선물을 이미 열었다(다른 창에서 열었을 수도 있다)
export type GiftOutcome = DrawResult | 'FAILED' | 'UNAVAILABLE'

const pending = new Map<string, Promise<GiftOutcome>>()
let previous: Promise<unknown> = Promise.resolve()

// 이 QR의 선물을 여는 중이면 그 결과
export function pendingGift(qrCode: string): Promise<GiftOutcome> | undefined {
  return pending.get(qrCode)
}

// 서버의 결과를 기다리는 선물이 있는지. 이때 새로고침하면 당첨을 잃어버릴 수 있다
export function isOpeningGift(): boolean {
  return pending.size > 0
}

// 여는 중인 선물의 결과가 모두 남을 때까지 기다린다
export async function waitForGifts(): Promise<void> {
  while (isOpeningGift()) await previous
}

export function openGift(qrCode: string): Promise<GiftOutcome> {
  const existing = pending.get(qrCode)
  if (existing) return existing

  const outcome = previous.then(() => draw(qrCode)).finally(() => pending.delete(qrCode))
  pending.set(qrCode, outcome)
  previous = outcome.catch(() => undefined)
  return outcome
}

async function draw(qrCode: string): Promise<GiftOutcome> {
  // 보낼 때 다시 확인한다. 그사이 다른 창이나 앞의 선물에서 결과가 났을 수 있다
  const { ticket, opened } = getProgress()
  if (ticket || opened[qrCode]) return 'UNAVAILABLE'

  let result: DrawResult
  try {
    result = await drawTreasure()
  } catch {
    return 'FAILED'
  }
  // 다 나갔으면(SOLD_OUT) 남기지 않아서 그 QR의 기회가 그대로 남는다
  if (result === 'WIN' || result === 'LOSE') {
    recordOpened(qrCode, result, new Date())
  }
  return result
}
