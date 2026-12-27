// 인쇄용 QR을 만든다.
//
//   npm run qr -- https://<사이트 주소>
//
// qr-out/ 에 QR마다 <code>.svg 를 만들고, 한 번에 인쇄할 수 있게 모아 둔 index.html 을 만든다.
// QR 자료는 src/content/qrs.ts 에서 읽는다. 자료를 바꾸면 QR을 다시 만들 필요는 없지만,
// QR을 더하거나 code를 바꾸면 다시 만들어 인쇄해야 한다.
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import QRCode from 'qrcode'
import { qrs } from '../src/content/qrs.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { out: { type: 'string', default: 'qr-out' } },
})

const site = siteOf(positionals[0])
if (!site) {
  console.error('사이트 주소를 알려 주세요. 예: npm run qr -- https://victory-declaration.vercel.app')
  process.exit(1)
}

const out = resolve(values.out)
await mkdir(out, { recursive: true })

const cards = []
for (const qr of qrs) {
  const url = `${site}/q/${qr.code}`
  // 종이에 인쇄해 휴대폰으로 찍으니 검정과 흰색만 쓰고, 조금 구겨져도 읽히게 오류 복원을 M으로 둔다
  const svg = await QRCode.toString(url, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 4,
    color: { dark: '#000000', light: '#ffffff' },
  })
  await writeFile(join(out, `${qr.code}.svg`), svg)
  cards.push({ ...qr, url })
}

await writeFile(join(out, 'index.html'), sheet(cards))
console.log(`QR ${cards.length}개를 만들었어요: ${out}`)
console.log(`인쇄는 ${join(out, 'index.html')} 을 브라우저에서 열어 인쇄하면 돼요.`)

// https://example.com/ 처럼 끝에 / 가 있어도 같은 주소로 본다
function siteOf(value) {
  if (!value) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`
  } catch {
    return null
  }
}

function escape(text) {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
}

// A4 한 장에 두 줄로 6개씩. 자를 선은 손목밴드처럼 점선으로 둔다
function sheet(cards) {
  const figures = cards
    .map(
      (card) => `    <figure aria-labelledby="title-${card.code}">
      <img src="${card.code}.svg" alt="${escape(card.title)} QR" />
      <figcaption>
        <span class="kind">${escape(card.kind)}</span>
        <strong id="title-${card.code}">${escape(card.title)}</strong>
        <span class="url">${escape(card.url)}</span>
      </figcaption>
    </figure>`,
    )
    .join('\n')

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>승리의 선포 QR 인쇄</title>
  <style>
    @page { size: A4; margin: 12mm; }
    body { margin: 0; font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; color: #000; }
    header { margin: 0 0 6mm; font-size: 11pt; }
    /* 종이에는 필요 없고, 첫 장에 6개가 다 들어가지 못하게 한다 */
    @media print { header { display: none; } }
    /* 글꼴은 컴퓨터마다 높이가 달라서, 세 줄이 늘 한 장(273mm)에 들어가게 줄 높이를 정해 둔다 */
    main { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 90mm; }
    figure { box-sizing: border-box; margin: 0; padding: 0 5mm; display: grid; align-content: center; border: 1px dashed #808285; text-align: center; line-height: 1.3; break-inside: avoid; }
    img { display: block; width: 55mm; height: 55mm; margin: 0 auto 3mm; }
    figcaption { display: grid; gap: 1mm; }
    .kind { font-size: 10pt; color: #444; }
    strong { font-size: 14pt; }
    .url { font-size: 8pt; color: #555; word-break: break-all; }
  </style>
</head>
<body>
  <header>승리의 선포 인쇄용 QR ${cards.length}개</header>
  <main>
${figures}
  </main>
</body>
</html>
`
}
