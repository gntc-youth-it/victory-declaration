import { Link } from 'react-router-dom'

// 첫 화면이 아닌 곳의 머리. 손목밴드에 적힌 그대로 쓰고, 누르면 첫 화면으로 간다
export function SiteHeader() {
  return (
    <header className="band site-header">
      <Link to="/" className="site-header__link">
        2027 청년봉사선교회 백일장 <span className="site-header__name">승리의선포</span>
      </Link>
    </header>
  )
}
