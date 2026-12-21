import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Field, Oyu } from '../components/ui'
import phoneIcon from '../assets/icons/phone.svg'
import lockIcon from '../assets/icons/lock.svg'
import { SUPPORT_EMAIL } from '../lib/contacts'
import { formatPhone, isValidPhone } from '../lib/phone'
import telegramIcon from '../assets/icons/contact-telegram.svg'
import { FnError, getResetConfig, resetPassword, signIn, startTelegramReset } from '../lib/api'

function errorText(e: unknown): string {
  const code = e instanceof Error ? e.message : ''
  const data = e instanceof FnError ? e.data : {}
  switch (code) {
    case 'unknown_phone':
      return 'Бұл нөмір тіркелмеген'
    case 'invalid_phone':
      return 'Телефон нөмірі қате'
    case 'wait':
      return `Жаңа кодты ${Number(data.retry_after) || 60} секундтан кейін сұрай аласыз`
    case 'too_many':
      return 'Тым көп сұраныс. Бір сағаттан кейін қайталап көріңіз'
    case 'send_failed':
      return 'Telegram-бот уақытша қолжетімсіз. Кейінірек қайталап көріңіз'
    case 'code_not_sent':
      return 'Алдымен Telegram-да нөміріңізді жіберіп, код алыңыз'
    case 'wrong_code':
      return typeof data.attempts_left === 'number' && data.attempts_left > 0
        ? `Код қате. Тағы ${data.attempts_left} мүмкіндік қалды`
        : 'Код қате'
    case 'code_expired':
      return 'Кодтың мерзімі өтті. Жаңа код сұраңыз'
    case 'too_many_attempts':
      return 'Қате код тым көп енгізілді. Жаңа код сұраңыз'
    case 'weak_password':
      return 'Құпиясөз кемінде 8 таңбадан тұруы керек'
    default:
      return 'Қате орын алды. Қайталап көріңіз.'
  }
}

// Восстановление пароля: номер → ссылка на Telegram-бота → бот проверяет номер и присылает код
// → новый пароль. Пока токен бота не задан в Supabase, показываем контакты поддержки.
export default function Forgot() {
  const navigate = useNavigate()
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [step, setStep] = useState<'phone' | 'code'>('phone')
  const [phone, setPhone] = useState('')
  const [link, setLink] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getResetConfig().then((cfg) => setEnabled(cfg.enabled))
  }, [])

  // обратный отсчёт до повторной отправки кода
  useEffect(() => {
    if (resendAt <= Date.now()) return
    const t = setInterval(() => {
      const n = Date.now()
      setNow(n)
      if (n >= resendAt) clearInterval(t)
    }, 1000)
    return () => clearInterval(t)
  }, [resendAt])
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000))

  async function sendCode() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const res = await startTelegramReset(phone)
      setLink(res.link)
      setCode('')
      const retryAfter = res.retryAfter
      setResendAt(Date.now() + retryAfter * 1000)
      setNow(Date.now())
      setStep('code')
    } catch (e) {
      setError(errorText(e))
      if (e instanceof FnError && e.message === 'wait') {
        setResendAt(Date.now() + (Number(e.data.retry_after) || 60) * 1000)
        setNow(Date.now())
      }
    } finally {
      setBusy(false)
    }
  }

  const mismatch = password2.length > 0 && password !== password2
  const canReset = /^\d{6}$/.test(code) && password.length >= 8 && password === password2 && !busy

  async function onReset(e: FormEvent) {
    e.preventDefault()
    if (!canReset) return
    setBusy(true)
    setError('')
    try {
      await resetPassword(phone, code, password)
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
      return
    }
    // пароль изменён — сразу входим с новым паролем
    try {
      await signIn(phone, password)
      navigate('/', { replace: true })
    } catch {
      navigate('/login', { replace: true })
    }
  }

  if (enabled === null) {
    return (
      <div className="screen auth">
        <div className="loader" />
      </div>
    )
  }

  if (!enabled) {
    return (
      <div className="screen auth">
        <Oyu variant="light" />
        <div className="content">
          <h1 className="title">Құпиясөзді қалпына келтіру</h1>
          <p className="hint">
            Құпиясөзді қалпына келтіру үшін мектеп әкімшісіне немесе Restart қолдау қызметіне хабарласыңыз
            {SUPPORT_EMAIL ? (
              <>
                : <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
              </>
            ) : (
              '.'
            )}
          </p>
        </div>
        <div className="spacer" />
        <div className="content">
          <button className="btn btn--primary" onClick={() => navigate('/login')}>
            Кіру бетіне оралу
          </button>
        </div>
      </div>
    )
  }

  if (step === 'phone') {
    return (
      <form
        className="screen auth"
        onSubmit={(e) => {
          e.preventDefault()
          if (isValidPhone(phone)) sendCode()
        }}
      >
        <Oyu variant="light" />
        <div className="content">
          <h1 className="title">Құпиясөзді қалпына келтіру</h1>
          <p className="subtitle">
            Тіркелген телефон нөміріңізді енгізіңіз. Растау кодын Telegram-дағы Restart боты жібереді.
          </p>
          <div className="auth__form">
            <Field
              label="Телефон нөмірі"
              icon={<img className="field__icon" src={phoneIcon} alt="" />}
              placeholder="Телефон нөмірін енгізіңіз"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(formatPhone(e.target.value))}
            />
          </div>
        </div>
        <div className="spacer" />
        <div className="content">
          {error && <p className="error-text">{error}</p>}
          <button className="btn btn--primary btn--none-case" type="submit" disabled={!isValidPhone(phone) || busy || wait > 0}>
            {busy ? '...' : wait > 0 ? `Telegram арқылы код алу (${wait})` : 'Telegram арқылы код алу'}
          </button>
          {SUPPORT_EMAIL && (
            <p className="reset-note">
              Telegram жоқ па? Қолдау қызметіне жазыңыз: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            </p>
          )}
          <Link to="/login" className="link link--blue">
            Кіру бетіне оралу
          </Link>
        </div>
      </form>
    )
  }

  return (
    <form className="screen auth" onSubmit={onReset}>
      <Oyu variant="light" />
      <div className="content">
        <h1 className="title">Жаңа құпиясөз</h1>
        <p className="subtitle">
          Код <b>{formatPhone(phone)}</b> нөмірі тіркелген Telegram аккаунтына келеді.
        </p>
        <ol className="reset-steps">
          <li>«Telegram-ды ашу» батырмасын басыңыз.</li>
          <li>
            Ботта <b>Бастау</b> (Start), сосын <b>📱 Нөмірімді жіберу</b> батырмасын басыңыз.
          </li>
          <li>Бот жіберген 6 саннан тұратын кодты төменге енгізіңіз.</li>
        </ol>
        <a className="btn btn--telegram btn--none-case" href={link} target="_blank" rel="noopener noreferrer">
          <img src={telegramIcon} alt="" width={24} height={24} /> Telegram-ды ашу
        </a>
        <div className="auth__form">
          <Field
            label="Растау коды"
            icon={<img className="field__icon" src={lockIcon} alt="" />}
            placeholder="6 саннан тұратын код"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <button type="button" className="auth__forgot reset-resend" onClick={sendCode} disabled={busy || wait > 0}>
            {wait > 0 ? `Жаңа сілтеме: ${wait} с` : 'Жаңа сілтеме алу'}
          </button>
          <Field
            label="Жаңа құпиясөз"
            icon={<img className="field__icon" src={lockIcon} alt="" />}
            placeholder="Кемінде 8 таңба"
            autoComplete="new-password"
            password
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Field
            label="Құпиясөзді қайта енгізіңіз"
            icon={<img className="field__icon" src={lockIcon} alt="" />}
            placeholder="Құпиясөзді қайталаңыз"
            autoComplete="new-password"
            password
            value={password2}
            error={mismatch ? 'Құпиясөздер сәйкес келмейді' : undefined}
            onChange={(e) => setPassword2(e.target.value)}
          />
        </div>
      </div>
      <div className="spacer" />
      <div className="content">
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn--primary" type="submit" disabled={!canReset}>
          {busy ? '...' : 'Құпиясөзді өзгерту'}
        </button>
        <button
          type="button"
          className="link link--blue"
          onClick={() => {
            setStep('phone')
            setCode('')
            setError('')
          }}
        >
          Нөмірді өзгерту
        </button>
      </div>
    </form>
  )
}
