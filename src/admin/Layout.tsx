// Каркас обеих панелей: /admin и /teacher. Меню слева, на телефоне — под кнопкой «Меню».
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Logo } from '../components/ui'

export interface NavItem {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
  /** сколько дел ждёт решения */
  badge?: number
}

export function PanelLayout({
  name,
  groups,
  links,
  children,
}: {
  name: string
  groups: { title?: string; items: NavItem[] }[]
  links: { to: string; label: string }[]
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const [openAt, setOpenAt] = useState<string | null>(null) // меню открыто, пока не перешли на другую страницу
  const open = openAt === pathname
  const main = useRef<HTMLElement>(null)
  // тело в скобках: в новых Chrome scrollTo возвращает Promise, а React ждёт из эффекта функцию или ничего
  useEffect(() => {
    main.current?.scrollTo(0, 0)
  }, [pathname])

  return (
    // Панель уже на русском. Страница помечена как казахская, и автопереводчик браузера «переводит» русские подписи
    // ещё раз и портит их, поэтому здесь он отключён.
    <div className="adm notranslate" lang="ru" translate="no">
      <aside className={`adm-side ${open ? 'adm-side--open' : ''}`}>
        <div className="adm-brand">
          <Logo size={36} />
          <span>
            Restart
            <small>{name}</small>
          </span>
          <button className="adm-btn adm-btn--ghost adm-menu-btn" aria-expanded={open} onClick={() => setOpenAt(open ? null : pathname)}>
            {open ? 'Закрыть' : 'Меню'}
          </button>
        </div>
        <nav className="adm-nav">
          {groups.map((g, i) => (
            <div key={i} className="adm-nav__group">
              {g.title && <p className="adm-nav__title">{g.title}</p>}
              {g.items.map((s) => (
                <NavLink key={s.to} to={s.to} end={s.end} className={({ isActive }) => (isActive ? 'on' : '')} onClick={() => setOpenAt(null)}>
                  {s.icon}
                  <span>{s.label}</span>
                  {!!s.badge && <b className="adm-badge">{s.badge}</b>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="adm-side__back">
          {links.map((l) => (
            <Link key={l.to} to={l.to}>
              {l.label}
            </Link>
          ))}
        </div>
      </aside>
      <main className="adm-main" ref={main}>
        <div className="adm-page">{children}</div>
      </main>
    </div>
  )
}

/** Заглушки до открытия панели: загрузка и «нет доступа» */
export function PanelMessage({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="adm-center notranslate" lang="ru" translate="no">
      {title && <h1>{title}</h1>}
      {children}
    </div>
  )
}
