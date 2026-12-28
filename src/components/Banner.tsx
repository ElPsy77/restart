// Баннер раздела: слоган, персонаж, цвет. children — кнопки уроков.
// Используется на главной и в редакторе главы, чтобы предпросмотр не отличался от того, что увидит ученик.
import type { ReactNode } from 'react'
import { Oyu } from './ui'
import shadowEllipse from '../assets/img/shadow-ellipse.svg'
import { CHARACTERS } from '../lib/characters'
import { useFitText } from '../lib/useFitText'
import type { Chapter } from '../lib/types'

export function Banner({ color, character, slogan, children }: Pick<Chapter, 'color' | 'character' | 'slogan'> & { children: ReactNode }) {
  const yellow = color === 'yellow'
  return (
    <div className={`banner banner--${color}`}>
      <Oyu variant="white" />
      <BannerSlogan text={slogan} right={yellow} />
      <div className={`banner__hero ${yellow ? 'banner__hero--left' : ''}`}>
        <img src={shadowEllipse} alt="" className="banner__shadow" />
        <img src={CHARACTERS[character]} alt="" className="banner__img" />
      </div>
      <div className="banner__lessons">{children}</div>
    </div>
  )
}

// Слоган раздела: по слову на строку (на компьютере — в строку). Шрифт подстраивается под рамку,
// чтобы длинный слоган или его перевод не уходил под кнопки уроков и за край баннера.
function BannerSlogan({ text, right }: { text: string; right: boolean }) {
  const ref = useFitText<HTMLDivElement>()
  return (
    <div ref={ref} className={`banner__slogan ${right ? 'banner__slogan--right' : ''}`}>
      {text.split(' ').map((w, i) => (
        <span key={i}>{w}</span>
      ))}
    </div>
  )
}
