import { useEffect, useEffectEvent, useRef } from 'react'
import { createPortal } from 'react-dom'
import eomuk from '../assets/eomuk.webp'
import burst from '../assets/ink-burst.webp'

// 방금 당첨된 사람에게 화면 가득 알린다. 이 프로그램에서 가장 신나는 순간이라 크게 보여 준다.
// 교환권 보기나 Esc로 닫으면 그 자리에 나온 교환권으로 간다(onClose)
export function WinNews({ onClose }: { onClose: () => void }) {
  const button = useRef<HTMLButtonElement>(null)
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose()
    // 소식 안에서 누를 곳은 교환권 보기 하나뿐이라, Tab을 눌러도 거기에 머문다
    if (event.key === 'Tab') {
      event.preventDefault()
      button.current?.focus()
    }
  })

  useEffect(() => {
    button.current?.focus()
    // 소식이 떠 있는 동안 뒤 화면은 움직이지도, 눌리지도, 화면 읽기 프로그램에 읽히지도 않게 한다.
    // 소식은 #root 밖(body)에 그리므로 #root만 막으면 된다
    const root = document.getElementById('root')
    root?.setAttribute('inert', '')
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', onKey)
    return () => {
      root?.removeAttribute('inert')
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  return createPortal(
    <div className="win" role="dialog" aria-modal="true" aria-labelledby="win-title" aria-describedby="win-text">
      <div className="win__stage" aria-hidden="true">
        <img className="win__burst" src={burst} alt="" width={640} height={640} />
        <img className="win__art" src={eomuk} alt="" width={459} height={480} />
      </div>
      <h2 id="win-title" className="win__title">
        당첨!
      </h2>
      <p id="win-text" className="win__text">
        어묵 교환권을 받았어요
      </p>
      <button ref={button} type="button" className="button-ink win__close" onClick={onClose}>
        교환권 보기
      </button>
    </div>,
    document.body,
  )
}

// 당첨 소식에 쓰는 그림을 미리 받아 둔다. 선물을 여는 동안 받아 두면 당첨되자마자 그림이 나온다
export function preloadWinNews() {
  for (const src of [burst, eomuk]) {
    new Image().src = src
  }
}
