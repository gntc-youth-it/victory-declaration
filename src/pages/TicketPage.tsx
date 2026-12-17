import { Link } from 'react-router-dom'
import { SiteHeader } from '../components/SiteHeader'
import { TicketCard } from '../components/TicketCard'
import { useProgress } from '../progress/progress'

export function TicketPage() {
  const { ticket } = useProgress()

  return (
    <>
      <SiteHeader />
      <main className="page">
        {ticket ? (
          <TicketCard ticket={ticket} headingLevel={1} />
        ) : (
          <>
            <h1 className="page-title">어묵 교환권</h1>
            <p>아직 받은 어묵 교환권이 없어요.</p>
            <p>QR을 찾아 깜짝 선물을 열어 보세요.</p>
            <Link className="text-link" to="/">
              처음으로
            </Link>
          </>
        )}
      </main>
    </>
  )
}
