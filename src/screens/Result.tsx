import { useLocation, useNavigate } from 'react-router-dom'
import { Oyu } from '../components/ui'
import coinIcon from '../assets/icons/coin.svg'
import fireIcon from '../assets/icons/fire.svg'
import { CHARACTERS } from '../lib/characters'
import type { LessonResult } from '../lib/types'

export default function Result() {
  const navigate = useNavigate()
  const res = (useLocation().state as LessonResult | null) ?? { correct: 0, total: 0, coins: 0, streak: 0 }
  const pct = res.total ? Math.round((res.correct / res.total) * 100) : 0
  const tone = pct >= 80 ? 'blue' : pct >= 50 ? 'yellow' : 'orange'
  const title = pct >= 80 ? 'Керемет!' : pct >= 50 ? 'Жақсы нәтиже!' : 'Тағы тырыс!'
  const r = 70
  const c = 2 * Math.PI * r

  return (
    <div className={`screen result result--${tone}`}>
      <Oyu variant="white" />
      <div className="content result__top">
        <div className="result__ring">
          <svg viewBox="0 0 160 160" width="180" height="180">
            <circle cx="80" cy="80" r={r} stroke="rgba(255,255,255,0.3)" strokeWidth="10" fill="none" />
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
        <p className="result__text">
          {res.correct} / {res.total} дұрыс жауап
        </p>
        <img className="result__hero" src={CHARACTERS.abai} alt="" />
      </div>

      <div className="spacer" />
      <div className="content result__card">
        <div className="result__stat">
          <img src={coinIcon} alt="" width={28} height={28} />
          <b>+{res.coins}</b>
          <span>тиын</span>
        </div>
        <div className="result__stat">
          <img src={fireIcon} alt="" width={28} height={28} />
          <b>{res.streak}</b>
          <span>күн стрик</span>
        </div>
        <div className="result__stat">
          <b className="result__pts">+{res.correct * 10}</b>
          <span>ұпай</span>
        </div>
      </div>
      <button className="btn btn--primary content" onClick={() => navigate('/', { replace: true })}>
        Жалғастыру
      </button>
    </div>
  )
}
