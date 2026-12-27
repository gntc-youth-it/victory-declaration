import '@fontsource/east-sea-dokdo/400.css'
import '@fontsource/gowun-batang/400.css'
import '@fontsource/gowun-batang/700.css'
import './styles.css'
import { StrictMode, Suspense, lazy, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { HomePage } from './pages/HomePage'
import { loadScanPage } from './pages/loadScanPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { QrPage } from './pages/QrPage'
import { TicketPage } from './pages/TicketPage'

// QR 찍기는 누를 때 불러온다. QR을 읽는 코드가 커서 첫 화면을 느리게 하지 않게 한다
const ScanPage = lazy(loadScanPage)

// 다른 화면으로 옮기면 맨 위부터 보여 준다
function ScrollToTop() {
  const { pathname } = useLocation()
  // 최신 브라우저는 scrollTo가 Promise를 돌려주므로, effect가 그 값을 돌려주지 않게 감싼다
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/q/:code" element={<QrPage />} />
        <Route path="/ticket" element={<TicketPage />} />
        <Route
          path="/scan"
          element={
            <Suspense fallback={null}>
              <ScanPage />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
