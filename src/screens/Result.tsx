import { useLocation, useNavigate } from 'react-router-dom'
import { Oyu } from '../components/ui'
import { IconClose } from '../components/icons'
import coinIcon from '../assets/icons/coin.svg'
import starIcon from '../assets/icons/stat-star.svg'
import trendIcon from '../assets/icons/stat-trend.svg'
import starsDecor from '../assets/icons/result-stars.svg'
import type { ResultState } from '../lib/types'

const ORDINALS = ['бірінші', 'екінші', 'үшінші', 'төртінші', 'бесінші', 'алтыншы', 'жетінші', 'сегізінші', 'тоғызыншы', 'оныншы']
const ordinal = (n: number) => ORDINALS[n - 1] ?? `${n}-`
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// «Сіз бірінші деңгейді сәтті аяқтадыңыз. Екінші деңгей ашылды.» — как в макете
function levelText(res: ResultState) {
  if (res.kind === 'weekly') return 'Апталық тест аяқталды. Келесі тест — келесі аптада.'
  if (res.kind === 'assignment') return 'Тапсырма орындалды. Нәтижеңді мұғалім көреді.'
  if (!res.level) return ''
  const done = `Сіз ${ordinal(res.level)} деңгейді сәтті аяқтадыңыз.`
  return res.last ? `${done} Тақырып бітті!` : `${done} ${cap(ordinal(res.level + 1))} деңгей ашылды.`
}

export default function Result() {
  const navigate = useNavigate()
  const res = (useLocation().state as ResultState | null) ?? { correct: 0, total: 0, coins: 0, streak: 0 }
  const pct = res.total ? Math.round((res.correct / res.total) * 100) : 0
  const tone = pct >= 80 ? 'blue' : pct >= 50 ? 'yellow' : 'orange'
  const title = pct >= 80 ? 'Жарайсың!' : pct >= 50 ? 'Талпын!' : 'Қиын болды!'
  const points = res.points ?? res.correct * 10
  const isLesson = !res.kind || res.kind === 'lesson'
  const home = res.kind === 'weekly' ? '/repeat' : res.kind === 'assignment' ? '/tasks' : '/'
  const canRetry = pct < 50 && isLesson && !!res.lessonId
  const r = 70
  const c = 2 * Math.PI * r

  return (
    <div className={`screen result result--${tone}`}>
      <Oyu variant="white" />
      <img className="result__stars" src={starsDecor} alt="" />
      <button className="result__close" onClick={() => navigate(home, { replace: true })} aria-label="Жабу">
        <IconClose size={26} />
      </button>

      <div className="content result__top">
        <div className="result__ring">
          <svg viewBox="0 0 160 160" width="180" height="180">
            <circle cx="80" cy="80" r={r} stroke="rgba(255,255,255,0.35)" strokeWidth="10" fill="none" />
            <circle
              cx="80"
              cy="80"
              r={r}
              stroke="#fff"
              strokeWidth="10"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - pct / 100)}
              transform="rotate(-90 80 80)"
            />
          </svg>
          <span>{pct}%</span>
        </div>
        <h1 className="result__title">{title}</h1>
        {pct >= 50 && levelText(res) && <p className="result__text">{levelText(res)}</p>}
        {pct < 50 && (
          <p className="result__text">
            {res.correct} / {res.total} дұрыс жауап. {isLesson ? 'Сабақты қайталап көр!' : 'Тақырыптарды қайталап көр!'}
          </p>
        )}
      </div>

      <div className="result__panel">
        <div className="result__card">
          <div className="result__stat">
            <span className="result__ico result__ico--blue">
              <img src={starIcon} alt="" width={22} height={22} />
            </span>
            <b>+{points}</b>
            <span>Ұпай</span>
          </div>
          <div className="result__stat">
            <span className="result__ico result__ico--green">
              <img src={trendIcon} alt="" width={30} height={30} />
            </span>
            <b>
              {res.correct}/{res.total}
            </b>
            <span>Дұрыс</span>
          </div>
          <div className="result__stat">
            <span className="result__ico result__ico--yellow">
              <img src={coinIcon} alt="" width={24} height={24} />
            </span>
            <b>+{res.coins}</b>
            <span>Тиын</span>
          </div>
        </div>

        {canRetry ? (
          <>
            <button className="btn btn--yellow btn--oyu" onClick={() => navigate(`/lesson/${res.lessonId}`, { replace: true })}>
              <Oyu variant="faint" />
              <span>Қайталау</span>
            </button>
            <button className="sheet__link" onClick={() => navigate(home, { replace: true })}>
              Артқа қайту
            </button>
          </>
        ) : (
          <button className="btn btn--primary btn--oyu" onClick={() => navigate(home, { replace: true })}>
            <Oyu variant="faint" />
            <span>Жалғастыру</span>
          </button>
        )}
      </div>
    </div>
  )
}
