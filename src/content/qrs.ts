// QR마다 보여 줄 자료. 은혜와진리동산 곳곳의 QR을 찍으면 작품에 영감을 줄 말씀, 설교, 예시 작품이 나온다.
// QR 주소는 https://<사이트 주소>/q/<code> 이다.
//
// code는 주소에 그대로 들어가므로 순번(1, 2, 3)처럼 추측할 수 있는 값을 쓰지 않는다.
// 하나만 찾은 사람이 주소만 바꿔 다른 QR의 깜짝 선물을 여는 걸 막기 위해서다.
// 새 code는 영어 소문자와 숫자 8자 정도로 아무렇게나 정하면 된다.
//
// 아래 자료는 모두 예시다. 행사 자료로 바꿔 주세요.

export interface Verse {
  text: string
  reference: string
}

interface Base {
  code: string
  title: string
}

export interface VerseMaterial extends Base {
  kind: '말씀'
  verse: Verse
  // 말씀 아래에 덧붙일 글. 없어도 된다
  paragraphs?: string[]
}

export interface SermonMaterial extends Base {
  kind: '설교'
  preacher: string
  paragraphs: string[]
  // 설교 영상이 있으면 새 창으로 연다
  videoUrl?: string
}

export interface WorkMaterial extends Base {
  kind: '예시 작품'
  author: string
  // 줄바꿈을 그대로 보여 준다. 시는 한 줄씩, 산문은 빈 줄로 문단을 나눈다
  body: string
}

export type QrMaterial = VerseMaterial | SermonMaterial | WorkMaterial

export const qrs: QrMaterial[] = [
  {
    code: 'sewzy6fy',
    kind: '말씀',
    title: '달려갈 길',
    verse: {
      text: '나는 선한 싸움을 싸우고 나의 달려갈 길을 마치고 믿음을 지켰으니',
      reference: '디모데후서 4:7',
    },
  },
  {
    code: '7pyqjkni',
    kind: '말씀',
    title: '승리를 주시는 하나님',
    verse: {
      text: '우리 주 예수 그리스도로 말미암아 우리에게 승리를 주시는 하나님께 감사하노니',
      reference: '고린도전서 15:57',
    },
  },
  {
    code: '3dvwyjpf',
    kind: '말씀',
    title: '세상을 이기는 믿음',
    verse: {
      text: '무릇 하나님께로부터 난 자마다 세상을 이기느니라 세상을 이기는 승리는 이것이니 우리의 믿음이니라',
      reference: '요한일서 5:4',
    },
  },
  {
    code: 'f6q45f8q',
    kind: '설교',
    title: '끝까지 달려가는 사람 (예시)',
    preacher: '설교자 이름 (예시)',
    paragraphs: [
      '예시 설교예요. 이 자리에 설교 요약이나 인상 깊은 문단을 넣어 주세요.',
      '문단은 여러 개 넣을 수 있어요.',
    ],
    videoUrl: 'https://www.youtube.com/',
  },
  {
    code: '5skfu2wp',
    kind: '예시 작품',
    title: '예시 작품 제목',
    author: '작가 이름 (예시)',
    body: '예시 작품이에요.\n이 자리에 작품을 줄바꿈 그대로 넣어 주세요.\n\n시는 한 줄씩 쓰고,\n산문은 빈 줄로 문단을 나누면 돼요.',
  },
  {
    code: 'vnv8j4wj',
    kind: '예시 작품',
    title: '두 번째 예시 작품',
    author: '작가 이름 (예시)',
    body: '예시 작품이에요.\n이 자리에 두 번째 작품을 넣어 주세요.',
  },
]

export function findQr(code: string | undefined): QrMaterial | undefined {
  return qrs.find((qr) => qr.code === code)
}
