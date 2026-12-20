import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Field, Oyu } from '../components/ui'
import phoneIcon from '../assets/icons/phone.svg'
import lockIcon from '../assets/icons/lock.svg'
import { SUPPORT_EMAIL } from '../lib/contacts'
import { formatPhone, isValidPhone } from '../lib/phone'
import { FnError, getResetConfig, resetPassword, sendResetCode, signIn, type ResetChannel } from '../lib/api'

const CHANNEL_LABEL: Record<ResetChannel, string> = { sms: 'SMS', whatsapp: 'WhatsApp' }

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
    case 'channel_unavailable':
      return 'Бұл тәсіл әзірге қолжетімсіз'
    case 'send_failed':
      return 'Кодты жіберу мүмкін болмады. Кейінірек қайталап көріңіз'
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

// Восстановление пароля: номер → код из SMS → новый пароль.
// Пока ключи SMS-провайдера не заданы в Supabase, показываем контакты поддержки.
export default function Forgot() {
  const navigate = useNavigate()
  const [channels, setChannels] = useState<ResetChannel[] | null>(null)
  const [step, setStep] = useState<'phone' | 'code'>('phone')
  const [phone, setPhone] = useState('')
  const [channel, setChannel] = useState<ResetChannel>('sms')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getResetConfig().then((cfg) => {
      setChannels(cfg.enabled ? cfg.channels : [])
      if (cfg.channels.length > 0) setChannel(cfg.channels[0])
    })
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
      const { retryAfter } = await sendResetCode(phone, channel)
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
  const canReset = /^\d{4,10}$/.test(code) && password.length >= 8 && password === password2 && !busy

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

  if (channels === null) {
    return (
      <div className="screen auth">
        <div className="loader" />
      </div>
    )
  }

  if (channels.length === 0) {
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
          <p className="subtitle">Тіркелген телефон нөміріңізді енгізіңіз. Біз оған растау кодын жібереміз.</p>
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
            {channels.length > 1 && (
              <div className="reset-channels" role="radiogroup" aria-label="Кодты қалай алу керек">
                {channels.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={channel === c}
                    className={channel === c ? 'on' : ''}
                    onClick={() => setChannel(c)}
                  >
                    {CHANNEL_LABEL[c]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="spacer" />
        <div className="content">
          {error && <p className="error-text">{error}</p>}
          <button className="btn btn--primary" type="submit" disabled={!isValidPhone(phone) || busy || wait > 0}>
            {busy ? '...' : wait > 0 ? `Код жіберу (${wait})` : 'Код жіберу'}
          </button>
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
          Растау кодын <b>{formatPhone(phone)}</b> нөміріне {CHANNEL_LABEL[channel]} арқылы жібердік.
        </p>
        <div className="auth__form">
          <Field
            label="Растау коды"
            icon={<img className="field__icon" src={lockIcon} alt="" />}
            placeholder="6 саннан тұратын код"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <button type="button" className="auth__forgot reset-resend" onClick={sendCode} disabled={busy || wait > 0}>
            {wait > 0 ? `Кодты қайта жіберу: ${wait} с` : 'Кодты қайта жіберу'}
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
