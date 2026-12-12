import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IconClose } from '../components/icons'
import { SUPPORT_EMAIL } from '../lib/contacts'
import { LEGAL, type LegalKind, type LegalLang } from '../lib/legal'

// Тексты документов — src/lib/legal.ts. Ссылка ?lang=ru открывает русскую версию.
export function LegalText({ kind }: { kind: LegalKind }) {
  const [lang, setLang] = useState<LegalLang>(() =>
    new URLSearchParams(window.location.search).get('lang') === 'ru' ? 'ru' : 'kk',
  )
  const doc = LEGAL[kind][lang]
  return (
    <>
      <h1 className="title">{doc.title}</h1>
      <div className="seg seg--two legal__lang">
        <button type="button" className={lang === 'kk' ? 'on' : ''} onClick={() => setLang('kk')}>
          Қазақша
        </button>
        <button type="button" className={lang === 'ru' ? 'on' : ''} onClick={() => setLang('ru')}>
          Русский
        </button>
      </div>
      <div className="legal" lang={lang}>
        <p className="legal__date">{doc.updated}</p>
        {/* разделы «Байланыс» появятся, когда в src/lib/contacts.ts будет указан email */}
        {doc.sections.filter((s) => !s.contact || SUPPORT_EMAIL).map((s) => (
          <section key={s.h}>
            <h2>{s.h}</h2>
            {s.p?.map((t) => <p key={t}>{t}</p>)}
            {s.ul && (
              <ul>
                {s.ul.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
            {s.after?.map((t) => <p key={t}>{t}</p>)}
            {s.contact && SUPPORT_EMAIL && (
              <p>
                <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
              </p>
            )}
          </section>
        ))}
      </div>
    </>
  )
}

export function Legal({ kind }: { kind: LegalKind }) {
  const navigate = useNavigate()
  // страницу могут открыть по прямой ссылке (магазины приложений) — тогда «назад» некуда
  const close = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/', { replace: true }))
  return (
    <div className="screen">
      <button className="close-top" onClick={close} aria-label="Жабу">
        <IconClose size={24} />
      </button>
      <LegalText kind={kind} />
    </div>
  )
}
