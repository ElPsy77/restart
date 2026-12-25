// Небольшие элементы интерфейса админки и панели преподавателя: путь, поля, окно, загрузка файла.
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { uploadFile } from './adminApi'

export function Crumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="adm-crumbs">
      {items.map((c, i) => (
        <span key={i}>
          {c.to ? <Link to={c.to}>{c.label}</Link> : c.label}
          {i < items.length - 1 && ' / '}
        </span>
      ))}
    </nav>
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
  wide = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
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
        {footer && <div className="adm-modal__foot">{footer}</div>}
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
