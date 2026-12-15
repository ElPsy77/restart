import { useEffect, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { getNotifications } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useDesktop } from '../lib/useDesktop'
import ornamentWhite from '../assets/img/ornament-banner.svg'
import ornamentFaint from '../assets/img/ornament-card.svg'
import ornamentLight from '../assets/img/ornament-light.svg'
import ornamentLogo from '../assets/img/ornament-logo.svg'
import logoCircle from '../assets/img/logo-circle.svg'
import logoMark from '../assets/img/logo-mark.svg'
import sloganCircle from '../assets/icons/slogan-circle.svg'
import fireIcon from '../assets/icons/fire.svg'
import coinIcon from '../assets/icons/coin.svg'
import tengeIcon from '../assets/icons/tenge.svg'
import bellIcon from '../assets/icons/bell.svg'
import { IconEye, IconEyeOff, IconHome, IconNews, IconRepeat, IconTrophy, IconUser } from './icons'
import type { Profile } from '../lib/types'

/* ---------- Казахский орнамент «ою» (фон) ---------- */
const ORNAMENTS = { white: ornamentWhite, faint: ornamentFaint, light: ornamentLight, logo: ornamentLogo }

export function Oyu({ variant = 'white', className = '' }: { variant?: keyof typeof ORNAMENTS; className?: string }) {
  const src = ORNAMENTS[variant]
  return (
    <div className={`oyu ${className}`} aria-hidden>
      <img src={src} alt="" style={{ left: '-48%', top: '-30%' }} />
      <img src={src} alt="" style={{ left: '8%', top: '-12%' }} />
      <img src={src} alt="" style={{ left: '64%', top: '6%' }} />
    </div>
  )
}

/* ---------- Логотип ---------- */
export function Logo({ size = 180 }: { size?: number }) {
  return (
    <div className="logo" style={{ width: size, height: size }}>
      <img src={logoCircle} alt="" className="logo__bg" />
      <Oyu variant="logo" />
      <img src={logoMark} alt="Restart" className="logo__mark" />
    </div>
  )
}

export function Slogan() {
  return (
    <div className="slogan">
      <span>Bilimdi</span>
      <span className="slogan__accent">
        brandke
        <img src={sloganCircle} alt="" />
      </span>
      <span>ainaldyr</span>
    </div>
  )
}

/* ---------- Поле ввода ---------- */
interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  icon?: ReactNode
  error?: string
  password?: boolean
}

export function Field({ label, icon, error, password, ...input }: FieldProps) {
  const [show, setShow] = useState(false)
  return (
    <label className={`field ${error ? 'field--error' : ''}`}>
      <span className="field__label">{label}</span>
      <span className="field__box">
        {icon}
        <input {...input} type={password ? (show ? 'text' : 'password') : input.type} />
        {password && (
          <button type="button" className="field__eye" onClick={() => setShow((v) => !v)} aria-label="Құпиясөзді көрсету">
            {show ? <IconEyeOff size={20} /> : <IconEye size={20} />}
          </button>
        )}
      </span>
      {error && <span className="field__error">*{error}</span>}
    </label>
  )
}

export function Dashes({ total, current }: { total: number; current: number }) {
  return (
    <div className="dashes" aria-label={`Қадам ${current} / ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < current ? 'on' : ''} />
      ))}
    </div>
  )
}

/* ---------- Нижнее меню (на компьютере — боковое меню и шапка) ---------- */
const TABS = [
  { to: '/', icon: IconHome, label: 'Басты бет', end: true },
  { to: '/repeat', icon: IconRepeat, label: 'Қайталау сабақтары' },
  { to: '/news', icon: IconNews, label: 'Жаңалықтар' },
  { to: '/leaderboard', icon: IconTrophy, label: 'Үздіктер тізімі' },
  { to: '/profile', icon: IconUser, label: 'Профиль' },
]

export function Navbar() {
  const desktop = useDesktop()
  const { profile } = useAuth()
  return (
    <>
      {desktop && (
        <header className="topbar">
          <NavLink to="/" className="topbar__logo" aria-label="Restart — басты бет">
            <Logo size={44} />
          </NavLink>
          {profile && <TopStats profile={profile} />}
        </header>
      )}
      <nav className="navbar">
        {TABS.map(({ to, icon: Icon, label, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `navbar__item ${isActive ? 'active' : ''}`} aria-label={label}>
            <Icon size={28} strokeWidth={1.6} />
            <span className="navbar__label">{label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  )
}

/* ---------- Верхняя панель со статистикой ---------- */
export function TopStats({ profile }: { profile: Profile }) {
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    getNotifications()
      .then((list) => setUnread(list.filter((n) => !n.read).length))
      .catch(() => {})
  }, [])
  return (
    <div className="stats">
      <div className="pill" title="Стрик">
        <img src={fireIcon} alt="" width={22} height={22} />
        {profile.streak}
      </div>
      <div className="pill" title="Тиындар">
        <img src={coinIcon} alt="" width={22} height={22} />
        {profile.coins}
      </div>
      <div className="pill pill--fixed" title="Кэшбек еселігі">
        <b className="pill__x">x</b>
        {profile.multiplier}
      </div>
      <div className="pill pill--fixed" title="Баланс">
        <img src={tengeIcon} alt="" width={13} height={17} />
        {Math.round(profile.balance)}
      </div>
      <NavLink to="/notifications" className="bell" aria-label={unread ? `Хабарламалар: ${unread} жаңа` : 'Хабарламалар'}>
        <img src={bellIcon} alt="" width={16} height={18} />
        {unread > 0 && <span className="bell__badge">{unread > 9 ? '9+' : unread}</span>}
      </NavLink>
    </div>
  )
}

/* ---------- Нижняя всплывающая панель (Дұрыс / Қате / Ескерту) ---------- */
export function BottomSheet({
  tone,
  title,
  text,
  avatar,
  actionLabel = 'Жалғастыру',
  onAction,
  onClose,
  footer,
}: {
  tone: 'green' | 'red' | 'yellow' | 'blue'
  title: string
  text?: string
  avatar?: string
  actionLabel?: string
  onAction: () => void
  /** закрыть по нажатию на затемнённый фон */
  onClose?: () => void
  footer?: ReactNode
}) {
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className={`sheet sheet--${tone}`} role="dialog" aria-live="assertive">
        <Oyu variant="faint" />
        <div className={`sheet__head ${avatar ? 'sheet__head--avatar' : ''}`}>
          {avatar && <img className="sheet__avatar" src={avatar} alt="" />}
          <div>
            <p className="sheet__title">{title}</p>
            {text && <p className="sheet__text">{text}</p>}
          </div>
        </div>
        <button className="btn btn--white sheet__btn" onClick={onAction}>
          {actionLabel}
        </button>
        {footer && <div className="sheet__footer">{footer}</div>}
      </div>
    </>
  )
}

/* ---------- Белая нижняя панель (подтверждения, формы) ---------- */
export function WhiteSheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <>
      <div className="sheet-backdrop sheet-backdrop--top" onClick={onClose} />
      <div className="sheet sheet--white" role="dialog" aria-modal="true">
        <span className="sheet__handle" aria-hidden />
        {children}
      </div>
    </>
  )
}

export function ConfirmSheet({
  title,
  text,
  danger = false,
  actionLabel,
  onAction,
  linkLabel,
  onLink,
  busy = false,
}: {
  title: string
  text: string
  /** текст — крупно и красным (как в макете выхода из урока) */
  danger?: boolean
  actionLabel: string
  onAction: () => void
  linkLabel: string
  onLink: () => void
  busy?: boolean
}) {
  return (
    <WhiteSheet onClose={onLink}>
      <p className={`confirm__title ${danger ? '' : 'confirm__title--big'}`}>{title}</p>
      <p className={`confirm__text ${danger ? 'confirm__text--danger' : ''}`}>{text}</p>
      <button className="btn btn--danger btn--oyu" onClick={onAction} disabled={busy}>
        <Oyu variant="faint" />
        <span>{actionLabel}</span>
      </button>
      <button className="sheet__link" onClick={onLink}>
        {linkLabel}
      </button>
    </WhiteSheet>
  )
}
