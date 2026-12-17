import { useEffect, useState } from 'react'

// 매 초가 바뀌는 순간에 맞춰 다시 그린다
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      timer = setTimeout(() => {
        setNow(new Date())
        schedule()
      }, 1000 - (Date.now() % 1000))
    }
    schedule()
    return () => clearTimeout(timer)
  }, [])
  return now
}

const pad = (value: number) => String(value).padStart(2, '0')

// 교환권이 캡처가 아니라는 표시. 스태프가 멀리서도 읽도록 크게, 숫자 폭은 고정해 흔들리지 않게 한다
export function LiveClock({ now }: { now: Date }) {
  const seconds = pad(now.getSeconds())
  return (
    <span role="timer" aria-label="지금 시각" className="clock">
      <Digits text={`${pad(now.getHours())}:${pad(now.getMinutes())}:`} />
      {/* 초가 바뀔 때마다 새로 그려서 먹이 번지듯 나타나게 한다 */}
      <span key={seconds} className="clock__seconds">
        <Digits text={seconds} />
      </span>
    </span>
  )
}

function Digits({ text }: { text: string }) {
  return [...text].map((char, index) => (
    <span key={index} className={char === ':' ? 'clock__colon' : 'clock__digit'}>
      {char}
    </span>
  ))
}

export function formatDay(date: Date): string {
  return new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' }).format(date)
}

export function formatHourMinute(iso: string): string {
  const date = new Date(iso)
  return `${date.getHours()}시 ${pad(date.getMinutes())}분`
}
