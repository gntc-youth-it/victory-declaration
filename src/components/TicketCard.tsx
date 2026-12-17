import { useState } from 'react'
import eomuk from '../assets/eomuk.webp'
import { redeemTicket, type Ticket } from '../progress/progress'
import { LiveClock, formatDay, formatHourMinute, useNow } from './LiveClock'

// 어묵 교환권. 손목밴드 모양이고, 밴드의 이름 칸에 지금 시각이 움직인다.
// 스태프가 교환 완료를 누르면 시계 대신 도장이 찍히고 다시는 쓸 수 없다.
export function TicketCard({ ticket, headingLevel }: { ticket: Ticket; headingLevel: 1 | 2 }) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2'
  const redeemed = ticket.redeemedAt !== null

  return (
    <section className={redeemed ? 'ticket ticket--redeemed' : 'ticket'} aria-label="어묵 교환권">
      <div className="band ticket__band">
        <p className="band__event">2027 청년봉사선교회 백일장 승리의선포</p>
        <div className="ticket__head">
          <Heading className="ticket__title">어묵 교환권</Heading>
          <img className="ticket__art" src={eomuk} alt="" width={459} height={480} />
        </div>
        <div className="slot ticket__slot">{redeemed ? <Seal /> : <TodayClock />}</div>
      </div>

      {redeemed ? (
        <div className="ticket__notes">
          <p className="ticket__lead">이미 어묵으로 바꾼 교환권이에요.</p>
          <p className="ticket__meta">{formatHourMinute(ticket.redeemedAt!)}에 바꿨어요.</p>
        </div>
      ) : (
        <>
          <div className="ticket__notes">
            <p className="ticket__lead">스태프에게 이 화면을 보여 주세요.</p>
            <p>시계가 움직이면 캡처가 아닌 진짜 교환권이에요.</p>
            <p className="ticket__meta">{formatHourMinute(ticket.wonAt)}에 받았어요.</p>
          </div>
          <StaffRedeem />
        </>
      )}
    </section>
  )
}

function TodayClock() {
  const now = useNow()
  return (
    <>
      <LiveClock now={now} />
      <span className="ticket__day">{formatDay(now)}</span>
    </>
  )
}

function Seal() {
  return (
    <span className="seal" role="img" aria-label="교환 완료 도장">
      <span aria-hidden="true">교환</span>
      <span aria-hidden="true">완료</span>
    </span>
  )
}

// 참가자가 잘못 누르지 않도록 한 번 더 묻는다
function StaffRedeem() {
  const [confirming, setConfirming] = useState(false)

  if (!confirming) {
    return (
      <button type="button" className="button button--quiet" onClick={() => setConfirming(true)}>
        교환 완료 (스태프용)
      </button>
    )
  }
  return (
    <div className="confirm" role="group" aria-label="교환 완료 확인">
      <p>정말 교환을 마칠까요? 되돌릴 수 없어요.</p>
      <div className="confirm__actions">
        <button type="button" className="button button--solid" onClick={() => redeemTicket(new Date())}>
          교환 완료
        </button>
        <button type="button" className="button button--quiet" onClick={() => setConfirming(false)}>
          취소
        </button>
      </div>
    </div>
  )
}
