import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { findQr, type QrMaterial } from '../content/qrs'

// 내 영감 노트. 찾은 QR의 자료를 최근에 찾은 것부터 모아 두고, 누르면 그 자료를 다시 연다.
// 글을 쓰다가 아까 본 말씀을 다시 보려고 그 QR까지 걸어가지 않아도 된다.
// QR은 80개쯤이라 다 찾는 게 목표가 아니다. 그래서 전체 수나 아직 못 찾은 QR은 보여 주지 않는다

// 처음에는 최근에 찾은 것 몇 개만 보여 준다. 많이 찾은 사람도 첫 화면이 너무 길어지지 않게 한다
const PREVIEW = 5

export function InspirationNotes({ visited }: { visited: string[] }) {
  // 지난번 첫 화면 이후에 찾은 QR. 이 QR들에만 도장이 쾅 찍히는 모습을 보여 준다
  const [fresh] = useState(() => new Set(visited.slice(readStamped() ?? visited.length)))
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    writeStamped(visited.length)
  }, [visited.length])

  // 지금 자료에 없는 QR(바뀌었거나 지운 QR)을 찾은 기록은 넣지 않는다
  // toReversed는 오래된 아이폰(iOS 15)에 없어서 복사한 뒤 뒤집는다
  const found = [...visited]
    .reverse()
    .map(findQr)
    .filter((qr) => qr !== undefined)
  const shown = expanded ? found : found.slice(0, PREVIEW)
  let freshOrder = 0

  return (
    <section className="notes" aria-labelledby="notes-title">
      <div className="notes__head">
        <h2 id="notes-title" className="section-title">
          내 영감 노트
        </h2>
        {found.length > 0 && <p className="notes__count">찾은 QR {found.length}개</p>}
      </div>

      {found.length === 0 ? (
        <p className="notes__empty">아직 찾은 QR이 없어요. QR을 찾으면 여기에 차곡차곡 모여요.</p>
      ) : (
        <ol className="notes__list">
          {shown.map((qr) => {
            // 새로 찾은 도장은 위에서부터 하나씩 차례로 찍는다
            const stamp = fresh.has(qr.code) ? ({ '--stamp-order': freshOrder++ } as CSSProperties) : undefined
            return (
              <li key={qr.code}>
                <Link to={`/q/${qr.code}`} className="note">
                  <span className={stamp ? 'note__seal note__seal--fresh' : 'note__seal'} style={stamp}>
                    {sealOf(qr.kind)}
                  </span>
                  <span className="note__title">{qr.title}</span>
                  <span className="note__go" aria-hidden="true">
                    ›
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      )}

      {found.length > PREVIEW && (
        <button
          type="button"
          className="button button--quiet notes__more"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? `최근 ${PREVIEW}개만 보기` : `모두 보기 (${found.length}개)`}
        </button>
      )}
    </section>
  )
}

// 도장에 새기는 두 글자
function sealOf(kind: QrMaterial['kind']): string {
  return kind === '예시 작품' ? '작품' : kind
}

// 첫 화면에서 도장을 찍어 보여 준 QR 수. 찾은 QR(visited)은 뒤에 덧붙기만 해서 수만 기억하면 된다.
// 저장 공간을 못 쓰는 브라우저에서는 도장 찍는 모습만 건너뛴다
const STAMPED_KEY = 'victory-declaration-stamped'

function readStamped(): number | null {
  try {
    const raw = window.localStorage.getItem(STAMPED_KEY)
    if (raw === null) return 0
    const count = Number(raw)
    return Number.isInteger(count) && count >= 0 ? count : null
  } catch {
    return null
  }
}

function writeStamped(count: number) {
  try {
    window.localStorage.setItem(STAMPED_KEY, String(count))
  } catch {
    // 도장 찍는 모습을 한 번 더 보여 줄 뿐이라 그냥 둔다
  }
}
