// Значки меню и кнопок панелей. Рисуются цветом текста.
import type { ReactNode } from 'react'

const icon = (d: ReactNode) => (
  <svg className="adm-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
)

export const ICON = {
  home: icon(<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />),
  lessons: icon(<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zm0 0v13" />),
  homework: icon(<path d="M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm2 5 1.2 1.2L12.5 8M9 15l1.2 1.2L12.5 14M15 9.5h1M15 15.5h1" />),
  cards: icon(<path d="M4 9.5 14 6l4 10.5L8 20zM11 4.8 13 4l7 .5" />),
  teachers: icon(<path d="M3 9l9-4 9 4-9 4zm4 2v4.5c1.5 1.3 3 2 5 2s3.5-.7 5-2V11M21 9v5" />),
  students: icon(<path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm-6 9c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5c1.9.9 3 3 3 5.5" />),
  withdrawals: icon(<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm0 0a2 2 0 0 1 2-2h10v2M16 13.5h.5" />),
  reports: icon(<path d="M12 4 3 19.5h18zM12 10v4.5M12 17v.2" />),
  news: icon(<path d="M4 5h13v14H6a2 2 0 0 1-2-2zm13 4h3v8a2 2 0 0 1-2 2h-1M7.5 9h6M7.5 12.5h6M7.5 16h3.5" />),
  notifications: icon(<path d="M6 17V11a6 6 0 1 1 12 0v6l1.5 1.5h-15zm4 3.5h4" />),
  analytics: icon(<path d="M5 20V12M12 20V5M19 20v-6M3 20h18" />),
}

/** Мини-рисунки типов заданий: как это выглядит у ученика */
export const TYPE_PICTURE = {
  choice: (
    <svg viewBox="0 0 64 44" aria-hidden="true">
      <rect x="6" y="3" width="52" height="10" rx="3" className="pic-line" />
      <rect x="6" y="17" width="52" height="10" rx="3" className="pic-on" />
      <rect x="6" y="31" width="52" height="10" rx="3" className="pic-line" />
    </svg>
  ),
  match: (
    <svg viewBox="0 0 64 44" aria-hidden="true">
      <path d="M22 10 42 34M22 34 42 10" className="pic-wire" />
      <rect x="4" y="4" width="18" height="12" rx="3" className="pic-on" />
      <rect x="4" y="28" width="18" height="12" rx="3" className="pic-line" />
      <rect x="42" y="4" width="18" height="12" rx="3" className="pic-line" />
      <rect x="42" y="28" width="18" height="12" rx="3" className="pic-on" />
    </svg>
  ),
  input: (
    <svg viewBox="0 0 64 44" aria-hidden="true">
      <path d="M12 12v16M8.5 12h7M8.5 28h7" className="pic-wire" />
      <path d="M6 36h52" className="pic-wire" />
    </svg>
  ),
  letters: (
    <svg viewBox="0 0 64 44" aria-hidden="true">
      <rect x="4" y="13" width="16" height="18" rx="3" className="pic-on" />
      <rect x="24" y="13" width="16" height="18" rx="3" className="pic-on" />
      <rect x="44" y="13" width="16" height="18" rx="3" className="pic-line" />
    </svg>
  ),
}
