import { Link } from 'react-router-dom'
import { SiteHeader } from '../components/SiteHeader'

export function NotFoundPage() {
  return (
    <>
      <SiteHeader />
      <main className="page">
        <h1 className="page-title">없는 페이지예요</h1>
        <p>주소를 다시 확인하거나 QR을 다시 찍어 보세요.</p>
        <Link className="text-link" to="/">
          처음으로
        </Link>
      </main>
    </>
  )
}
