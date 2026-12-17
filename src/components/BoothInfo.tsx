import { booth } from '../content/event'

// 작품을 다 만든 사람이 찾아갈 부스. 첫 화면과 QR 화면 맨 아래에 둔다
export function BoothInfo() {
  return (
    <section className="booth" aria-labelledby="booth-title">
      <h2 id="booth-title" className="section-title">
        작품 부스
      </h2>
      <p className="booth__place">{booth.place}</p>
      <p className="booth__detail">{booth.detail}</p>
    </section>
  )
}
