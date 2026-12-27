import { useSyncExternalStore } from 'react'

// 이 브라우저에서 한 일. 로그인이 없어서 한 사람을 브라우저 하나로 본다.
// 시크릿 창이나 사이트 데이터 지우기로 다시 뽑는 건 행사에서 감수하기로 했다.
export type OpenResult = 'WIN' | 'LOSE'

export interface Ticket {
  // 당첨된 QR
  qrCode: string
  wonAt: string
  // 스태프가 교환 완료를 누른 시각. 아직이면 null
  redeemedAt: string | null
}

export interface Progress {
  // 찍어서 열어 본 QR. 찾은 차례대로 뒤에 덧붙는다. 첫 화면의 내 영감 노트에 최근 것부터 보여 준다
  visited: string[]
  // 깜짝 선물을 연 QR과 그 결과. SOLD_OUT이나 실패는 남기지 않아서 그 QR의 기회가 그대로 남는다
  opened: Record<string, OpenResult>
  ticket: Ticket | null
}

const STORAGE_KEY = 'victory-declaration'
const VERSION = 1
const EMPTY: Progress = { visited: [], opened: {}, ticket: null }

const listeners = new Set<() => void>()
// localStorage에 쓸 수 없는 브라우저(막혔거나 꽉 찼거나)에서는 이 창이 열려 있는 동안만 메모리에 기억한다.
// 읽기는 되는데 쓰기만 막히는 브라우저도 있어서, 한 번이라도 쓰지 못하면 그 뒤로는 메모리만 읽는다
let memory: { raw: string | null } | null = null
let cachedRaw: string | null | undefined
let cached: Progress = EMPTY

function readRaw(): string | null {
  if (memory) return memory.raw
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    memory = { raw: null }
    return null
  }
}

function writeRaw(raw: string) {
  if (!memory) {
    try {
      window.localStorage.setItem(STORAGE_KEY, raw)
      return
    } catch {
      // 아래에서 메모리로 옮긴다
    }
  }
  memory = { raw }
}

// 새로고침해도 남는지. 메모리에만 기억하고 있으면 false
export function isProgressSaved(): boolean {
  return memory === null
}

function parse(raw: string | null): Progress {
  if (!raw) return EMPTY
  try {
    const value = JSON.parse(raw)
    if (value?.version !== VERSION || typeof value.opened !== 'object' || value.opened === null) return EMPTY
    const visited = Array.isArray(value.visited) ? value.visited.filter((code: unknown) => typeof code === 'string') : []
    return { visited, opened: value.opened, ticket: value.ticket ?? null }
  } catch {
    return EMPTY
  }
}

export function getProgress(): Progress {
  const raw = readRaw()
  if (raw !== cachedRaw) {
    cachedRaw = raw
    cached = parse(raw)
  }
  return cached
}

function save(next: Progress) {
  writeRaw(JSON.stringify({ version: VERSION, ...next }))
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // 다른 탭에서 바뀐 것도 따라간다
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, getProgress, () => EMPTY)
}

// 같은 QR을 여러 번 찍어도 한 번만 센다
export function recordVisit(qrCode: string) {
  const current = getProgress()
  if (current.visited.includes(qrCode)) return
  save({ ...current, visited: [...current.visited, qrCode] })
}

// 당첨이면 교환권을 만든다. 교환권은 한 장뿐이라 이미 있으면 그대로 둔다
export function recordOpened(qrCode: string, result: OpenResult, now: Date) {
  const current = getProgress()
  const ticket =
    result === 'WIN' && !current.ticket ? { qrCode, wonAt: now.toISOString(), redeemedAt: null } : current.ticket
  save({ ...current, opened: { ...current.opened, [qrCode]: result }, ticket })
}

export function redeemTicket(now: Date) {
  const current = getProgress()
  if (!current.ticket || current.ticket.redeemedAt) return
  save({ ...current, ticket: { ...current.ticket, redeemedAt: now.toISOString() } })
}
