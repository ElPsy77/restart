// Небольшие элементы интерфейса админки и панели преподавателя: ссылка назад, шаги, строки списка, поля, окно, загрузка файла.
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { uploadFile } from './adminApi'

export function Back({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="adm-back" to={to}>
      ← {children}
    </Link>
  )
}

/** видят ли это ученики */
export function Status({ published }: { published: boolean }) {
  return <span className={`adm-chip ${published ? 'adm-chip--green' : ''}`}>{published ? 'Ученики видят' : 'Ученики не видят'}</span>
}

/** редкие настройки под одной строкой, чтобы не мешали главному */
export function More({ title = 'Дополнительно', open, children }: { title?: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="adm-more" open={open}>
      <summary>{title}</summary>
      <div className="adm-more__body">{children}</div>
    </details>
  )
}

/**
 * Полоса «что дальше»: шаги до публикации, одна подсказка и одна кнопка.
 * current — номер текущего шага; без steps — просто строка с кнопкой.
 */
export function NextStep({ steps, current = 0, children, action }: { steps?: string[]; current?: number; children: ReactNode; action?: ReactNode }) {
  return (
    <section className={`adm-next ${steps ? '' : 'adm-next--quiet'}`}>
      {steps && (
        <ol className="adm-steps">
          {steps.map((s, i) => (
            <li key={s} className={i < current ? 'done' : i === current ? 'on' : ''} aria-current={i === current ? 'step' : undefined}>
              <i>{i < current ? '✓' : i + 1}</i>
              {s}
            </li>
          ))}
        </ol>
      )}
      <div className="adm-next__row">
        <div className="adm-next__text">{children}</div>
        {action}
      </div>
    </section>
  )
}

/** строка списка: нажимается целиком */
export function ItemRow({ to, title, note, side }: { to: string; title: string; note?: ReactNode; side?: ReactNode }) {
  return (
    <li className="adm-item">
      <Link to={to} className="adm-item__link">
        <span className="adm-item__main">
          <b>{title}</b>
          {note && <small>{note}</small>}
        </span>
        {side}
        <span className="adm-item__go" aria-hidden="true">
          ›
        </span>
      </Link>
    </li>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="adm-field">
      <span className="adm-field__label">{label}</span>
      {children}
      {hint && <span className="adm-field__hint">{hint}</span>}
    </label>
  )
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  onDelete,
  wide = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** кнопка «Удалить» в левом углу окна */
  onDelete?: () => void
  wide?: boolean
}) {
  return (
    <div className="adm-modal" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`adm-modal__panel ${wide ? 'adm-modal__panel--wide' : ''}`}>
        <div className="adm-modal__head">
          <h2>{title}</h2>
          <button className="adm-icon-btn" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </div>
        <div className="adm-modal__body">{children}</div>
        {footer && (
          <div className="adm-modal__foot">
            {onDelete && (
              <button className="adm-link adm-link--danger adm-modal__delete" onClick={onDelete}>
                Удалить
              </button>
            )}
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

// Кнопка загрузки файла в хранилище; onUploaded получает ссылку и размер
export function UploadButton({
  folder,
  accept,
  label = 'Загрузить файл',
  onUploaded,
}: {
  folder: string
  accept?: string
  label?: string
  onUploaded: (url: string, file: File, size: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <span className="adm-upload">
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          setBusy(true)
          setError('')
          try {
            const { url, size } = await uploadFile(file, folder)
            onUploaded(url, file, size)
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Не удалось загрузить')
          } finally {
            setBusy(false)
          }
        }}
      />
      <button type="button" className="adm-btn adm-btn--ghost" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'Загрузка…' : label}
      </button>
      {error && <span className="adm-error">{error}</span>}
    </span>
  )
}
