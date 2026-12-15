import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Field, Logo, Oyu, Slogan } from '../components/ui'
import phoneIcon from '../assets/icons/phone.svg'
import lockIcon from '../assets/icons/lock.svg'
import { formatPhone, isValidPhone } from '../lib/phone'
import { signIn } from '../lib/api'

export default function Login() {
  const navigate = useNavigate()
  // ?next=/admin — вернуться туда, откуда отправили на вход
  const next = useSearchParams()[0].get('next')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const canSubmit = isValidPhone(phone) && password.length > 0 && !busy

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setError('')
    try {
      await signIn(phone, password)
      navigate(next?.startsWith('/') && !next.startsWith('//') ? next : '/', { replace: true })
    } catch {
      setError('Құпиясөз немесе нөмір қате')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="screen auth auth--login" onSubmit={onSubmit}>
      <Oyu variant="light" />
      <div className="content auth__brand">
        <Logo />
        <Slogan />
      </div>

      <div className="content auth__form">
        <Field
          label="Телефон нөмірі"
          icon={<img className="field__icon" src={phoneIcon} alt="" />}
          placeholder="Телефон нөмірін енгізіңіз"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(formatPhone(e.target.value))}
        />
        <Field
          label="Құпиясөз"
          icon={<img className="field__icon" src={lockIcon} alt="" />}
          placeholder="Құпиясөзді енгізіңіз"
          autoComplete="current-password"
          password
          value={password}
          error={error || undefined}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Link to="/forgot" className="auth__forgot">
          Құпиясөзді ұмыттыңыз ба?
        </Link>
      </div>

      <div className="spacer" />
      <div className="content">
        <button className="btn btn--primary" type="submit" disabled={!canSubmit}>
          {busy ? '...' : 'Жалғастыру'}
        </button>
        <Link to="/register" className="link">
          Аккаунт жоқ па? <b>Тіркелу</b>
        </Link>
      </div>
    </form>
  )
}
