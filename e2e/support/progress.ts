import type { Page } from '@playwright/test'

// 이 브라우저에서 이미 한 일을 미리 넣어 둔다. 사이트가 localStorage에 남기는 것과 같은 모양이다
export interface SeedProgress {
  // 열어 본 QR
  visited?: string[]
  // 깜짝 선물을 연 QR과 결과
  opened?: Record<string, 'WIN' | 'LOSE'>
  ticket?: { qrCode: string; wonAt: string; redeemedAt: string | null } | null
}

export const STORAGE_KEY = 'victory-declaration'

export async function seedProgress(page: Page, { visited = [], opened = {}, ticket = null }: SeedProgress) {
  const value = JSON.stringify({ version: 1, visited, opened, ticket })
  await page.addInitScript(
    ([key, stored]) => {
      // 테스트 안에서 새로고침해도 처음 넣은 값으로 되돌리지 않도록 한 번만 넣는다
      if (!window.sessionStorage.getItem('seeded')) {
        window.localStorage.setItem(key, stored)
        window.sessionStorage.setItem('seeded', '1')
      }
    },
    [STORAGE_KEY, value],
  )
}
