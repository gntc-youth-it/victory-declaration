import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BoothInfo } from '../components/BoothInfo'
import { ScanBar } from '../components/ScanBar'
import { SiteHeader } from '../components/SiteHeader'
import { SurpriseGift } from '../components/SurpriseGift'
import { findQr, type QrMaterial } from '../content/qrs'
import { recordVisit } from '../progress/progress'

export function QrPage() {
  const { code } = useParams()
  const qr = findQr(code)

  // 찍어서 열어 본 QR은 첫 화면의 찾은 QR 수에 들어간다
  useEffect(() => {
    if (qr) recordVisit(qr.code)
  }, [qr])

  if (!qr) {
    return (
      <>
        <SiteHeader />
        <main className="page">
          <h1 className="page-title">없는 QR이에요</h1>
          <p>QR을 다시 찍어 보세요. 그래도 이 화면이 나오면 스태프에게 알려 주세요.</p>
          <Link className="text-link" to="/">
            처음으로
          </Link>
        </main>
        <ScanBar />
      </>
    )
  }

  return (
    <>
      <SiteHeader />
      <main className="page">
        <article className="material">
          <p className="material__kind">{qr.kind}</p>
          <h1 className="page-title">{qr.title}</h1>
          <MaterialBody qr={qr} />
        </article>
        {/* 같은 화면에서 다른 QR로 옮겨 가면 방금 연 결과가 남지 않도록 QR마다 새로 그린다 */}
        <SurpriseGift key={qr.code} qrCode={qr.code} />
        <BoothInfo />
      </main>
      <ScanBar />
    </>
  )
}

function MaterialBody({ qr }: { qr: QrMaterial }) {
  switch (qr.kind) {
    case '말씀':
      return (
        <>
          <figure className="verse">
            <blockquote>
              <p>{qr.verse.text}</p>
            </blockquote>
            <figcaption>{qr.verse.reference}</figcaption>
          </figure>
          {qr.paragraphs && <Paragraphs paragraphs={qr.paragraphs} />}
        </>
      )
    case '설교':
      return (
        <>
          <p className="material__by">{qr.preacher}</p>
          <Paragraphs paragraphs={qr.paragraphs} />
          {qr.videoUrl && (
            <a className="text-link" href={qr.videoUrl} target="_blank" rel="noopener noreferrer">
              설교 영상 보기
            </a>
          )}
        </>
      )
    case '예시 작품':
      return (
        <>
          <p className="material__by">{qr.author}</p>
          <p className="work">{qr.body}</p>
        </>
      )
  }
}

function Paragraphs({ paragraphs }: { paragraphs: string[] }) {
  return (
    <div className="material__text">
      {paragraphs.map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  )
}
