import type { Page, Route } from '@playwright/test'

// 테스트에서 부르는 백엔드 주소. playwright.config.ts의 VITE_API_BASE_URL과 같다
const API = 'http://api.test'

export type DrawResult = 'WIN' | 'LOSE' | 'SOLD_OUT'

// 뽑기 응답 하나. 결과 대신 'ERROR'(500)나 'OFFLINE'(연결 실패)를 줄 수 있다
export type DrawReply = DrawResult | 'ERROR' | 'OFFLINE'

export interface FakeTreasureApi {
  // 지금까지 받은 뽑기 요청 수
  drawCount(): number
}

// 남은 개수와 뽑기 응답을 정한다. 뽑기 응답은 순서대로 쓰고, 다 쓰면 마지막 것을 되풀이한다
export async function fakeTreasureApi(
  page: Page,
  { remaining = 12, draws = ['LOSE'] }: { remaining?: number; draws?: DrawReply[] } = {},
): Promise<FakeTreasureApi> {
  let count = 0

  await page.route(`${API}/**`, (route) => route.abort())
  await page.route(`${API}/treasure`, (route) => json(route, { remaining }))
  await page.route(`${API}/treasure/draw`, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 200, headers: corsHeaders })
    }
    const reply = draws[Math.min(count, draws.length - 1)]
    count += 1
    if (reply === 'OFFLINE') return route.abort('internetdisconnected')
    if (reply === 'ERROR') return json(route, { code: 9999, message: '서버 오류' }, 500)
    return json(route, { result: reply })
  })

  return { drawCount: () => count }
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': '*',
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers: corsHeaders,
    body: JSON.stringify(body),
  })
}
