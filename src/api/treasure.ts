// 보물 API(gntc-youth-be). 로그인 없이 누구나 부른다.
// 당첨은 서버가 정하고, 서버에 남은 어묵 교환권이 없으면 SOLD_OUT을 준다.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://api.gntc-youth.com'

export type DrawResult = 'WIN' | 'LOSE' | 'SOLD_OUT'

const DRAW_RESULTS: readonly string[] = ['WIN', 'LOSE', 'SOLD_OUT']

export async function fetchRemaining(signal?: AbortSignal): Promise<number> {
  const response = await fetch(`${API_BASE_URL}/treasure`, { signal })
  if (!response.ok) throw new Error(`남은 개수 조회 실패: ${response.status}`)
  const body: { remaining?: unknown } = await response.json()
  if (typeof body.remaining !== 'number') throw new Error('남은 개수 응답 모양이 다름')
  return body.remaining
}

// 본문과 헤더를 붙이지 않아서 브라우저가 사전 요청(OPTIONS) 없이 바로 보낸다
export async function drawTreasure(): Promise<DrawResult> {
  const response = await fetch(`${API_BASE_URL}/treasure/draw`, { method: 'POST' })
  if (!response.ok) throw new Error(`뽑기 실패: ${response.status}`)
  const body: { result?: unknown } = await response.json()
  if (typeof body.result !== 'string' || !DRAW_RESULTS.includes(body.result)) {
    throw new Error('뽑기 응답 모양이 다름')
  }
  return body.result as DrawResult
}
