import { Link } from 'react-router-dom'

// 화면 아래에 늘 붙어 있는 QR 찍기. 동산을 돌아다니며 엄지로 바로 누를 수 있게 한다.
// 내용이 띠 뒤에 가리지 않도록 띠 높이만큼 빈 칸을 둔다
export function ScanBar() {
  return (
    <>
      <div className="scan-bar__space" aria-hidden="true" />
      <nav className="band scan-bar" aria-label="QR 찍기">
        <Link to="/scan" className="button-ink scan-bar__link">
          QR 찍기
        </Link>
      </nav>
    </>
  )
}
