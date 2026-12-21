import { useNavigate } from 'react-router-dom'
import { IconCrown, IconLock } from './icons'
import { priceText } from '../lib/premium'

// Карточка «нужен Premium»: предмет с замком, недельный тест, урок по прямой ссылке
export function PremiumLock({ title, text, from }: { title: string; text: string; from: string }) {
  const navigate = useNavigate()
  return (
    <div className="premium-lock">
      <span className="premium-lock__ico">
        <IconLock size={26} />
      </span>
      <p className="premium-lock__title">{title}</p>
      <p className="premium-lock__text">{text}</p>
      <button className="btn btn--primary btn--none-case premium-lock__btn" onClick={() => navigate('/premium', { state: { from } })}>
        <IconCrown size={20} /> Premium · {priceText} / ай
      </button>
    </div>
  )
}
