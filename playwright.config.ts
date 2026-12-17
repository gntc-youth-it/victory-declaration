import { defineConfig, devices } from '@playwright/test'

const PORT = 4317

// 인수 테스트. 백엔드는 부르지 않고 테스트마다 응답을 정한다(e2e/support/api.ts).
// 행사장처럼 휴대폰 화면과 한국 시각으로 연다.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // 이미 떠 있는 서버는 VITE_API_BASE_URL이 다를 수 있다(운영 서버를 부르면 진짜 교환권을 쓴다).
    // 그래서 늘 테스트용 서버를 새로 띄우고, 포트가 쓰이고 있으면 멈춘다
    reuseExistingServer: false,
    env: { VITE_API_BASE_URL: 'http://api.test' },
  },
})
