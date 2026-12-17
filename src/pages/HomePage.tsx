import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchRemaining } from '../api/treasure'
import slogan from '../assets/slogan.webp'
import { BoothInfo } from '../components/BoothInfo'
import { qrs } from '../content/qrs'
import { useProgress } from '../progress/progress'

export function HomePage() {
  const progress = useProgress()
  const found = qrs.filter((qr) => progress.visited.includes(qr.code)).length

  return (
    <>
      <header className="band hero">
        <div className="hero__names">
          <p className="band__event">2027 청년봉사선교회 백일장</p>
          <h1 className="hero__title">승리의 선포</h1>
        </div>
        <RemainingSlot />
      </header>

      <main className="page">
        <img className="slogan" src={slogan} alt="주님 끝까지 달려가겠습니다" width={1271} height={1176} />

        <section className="how-to" aria-labelledby="how-to-title">
          <h2 id="how-to-title" className="section-title">
            QR 찾기
          </h2>
          <p>은혜와진리동산 곳곳에 QR이 숨어 있어요. 찍어 보면 작품에 영감을 줄 말씀, 설교, 예시 작품이 하나씩 나와요.</p>
          <p>QR마다 깜짝 선물도 한 번씩 열어 볼 수 있어요. 선물은 어묵 교환권이고, 한 사람에 한 장까지 받을 수 있어요.</p>
        </section>

        <section className="found" aria-label="찾은 QR">
          <ol className="found__marks" aria-hidden="true">
            {qrs.map((qr) => (
              <li key={qr.code} className={progress.visited.includes(qr.code) ? 'found__mark found__mark--on' : 'found__mark'} />
            ))}
          </ol>
          <p>{found === 0 ? '아직 찾은 QR이 없어요' : `${qrs.length}개 중 ${found}개를 찾았어요`}</p>
        </section>

        {progress.ticket && (
          <Link to="/ticket" className="band band--link">
            <span>내 어묵 교환권</span> <span className="slot">보기</span>
          </Link>
        )}

        <BoothInfo />
      </main>
    </>
  )
}

type Remaining = { state: 'loading' } | { state: 'loaded'; remaining: number } | { state: 'failed' }

function RemainingSlot() {
  const [remaining, setRemaining] = useState<Remaining>({ state: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    fetchRemaining(controller.signal)
      .then((value) => setRemaining({ state: 'loaded', remaining: value }))
      .catch(() => {
        if (!controller.signal.aborted) setRemaining({ state: 'failed' })
      })
    return () => controller.abort()
  }, [])

  return (
    <div className="slot hero__slot" aria-live="polite">
      {remaining.state === 'loaded' && remaining.remaining > 0 && (
        <p>
          <span className="hero__slot-label">남은 어묵</span> <span className="hero__slot-count">{remaining.remaining}개</span>
        </p>
      )}
      {remaining.state === 'loaded' && remaining.remaining === 0 && <p className="hero__slot-note">어묵 교환권이 모두 나갔어요</p>}
      {remaining.state === 'failed' && <p className="hero__slot-note">남은 어묵 수를 불러오지 못했어요</p>}
    </div>
  )
}
