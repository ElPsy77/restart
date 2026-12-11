import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dashes, Field, Oyu } from '../components/ui'
import { IconCheck, IconChevron, IconSchool, IconUserField } from '../components/icons'
import phoneIcon from '../assets/icons/phone.svg'
import lockIcon from '../assets/icons/lock.svg'
import boyImg from '../assets/img/boy.webp'
import girlImg from '../assets/img/girl.webp'
import { formatPhone, isValidPhone } from '../lib/phone'
import { register } from '../lib/api'
import type { Role } from '../lib/types'
import { LegalText } from './Simple'
import { IconClose } from '../components/icons'

const STEPS = 4
const ERRORS: Record<string, string> = {
  phone_taken: 'Бұл нөмір тіркелген. Кіріп көріңіз.',
  invalid_phone: 'Телефон нөмірі қате',
  weak_password: 'Құпиясөз кемінде 8 таңбадан тұруы керек',
}

export default function Register() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [name, setName] = useState('')
  const [surname, setSurname] = useState('')
  const [phone, setPhone] = useState('')
  const [agree, setAgree] = useState(false)
  const [role, setRole] = useState<Role | null>(null)
  const [grade, setGrade] = useState<number | null>(null)
  const [gradeOpen, setGradeOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [legal, setLegal] = useState<'terms' | 'privacy' | null>(null)

  const mismatch = password2.length > 0 && password !== password2
  const valid =
    (step === 1 && name.trim() && surname.trim() && isValidPhone(phone) && agree) ||
    (step === 2 && role) ||
    (step === 3 && grade) ||
    (step === 4 && password.length >= 8 && password === password2)

  function back() {
    if (step === 1) navigate('/login')
    else setStep(step - 1)
  }

  async function next() {
    if (!valid || busy) return
    if (step < STEPS) {
      setStep(step + 1)
      return
    }
    setBusy(true)
    setError('')
    try {
      await register({ name: name.trim(), surname: surname.trim(), phone, role: role!, grade: grade!, password })
      navigate('/', { replace: true })
    } catch (e) {
      const code = (e as Error).message
      setError(ERRORS[code] ?? 'Қате орын алды. Қайталап көріңіз.')
      if (code === 'phone_taken' || code === 'invalid_phone') setStep(1)
    } finally {
      setBusy(false)
    }
  }

  const roleStep = step === 2
  return (
    <div className={`screen auth ${roleStep && role ? 'auth--yellow' : ''}`}>
      <Oyu variant={roleStep && role ? 'white' : 'light'} />

      {step === 1 && (
        <div className="content">
          <h1 className="title">Тіркелу</h1>
          <div className="auth__form">
            <Field
              label="Аты"
              icon={<IconUserField className="field__icon" />}
              placeholder="Атыңызды енгізіңіз"
              autoComplete="given-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Field
              label="Тегі"
              icon={<IconUserField className="field__icon" />}
              placeholder="Тегіңізді енгізіңіз"
              autoComplete="family-name"
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
            />
            <Field
              label="Телефон нөмірі"
              icon={<img className="field__icon" src={phoneIcon} alt="" />}
              placeholder="Телефон нөмірін енгізіңіз"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(formatPhone(e.target.value))}
            />
            <label className="agree">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span className="agree__box">{agree && <IconCheck size={14} strokeWidth={3} />}</span>
              <span>
                Мен{' '}
                <button type="button" className="agree__link" onClick={(e) => { e.preventDefault(); setLegal('terms') }}>
                  пайдалану шарттарымен
                </button>{' '}
                және{' '}
                <button type="button" className="agree__link" onClick={(e) => { e.preventDefault(); setLegal('privacy') }}>
                  құпиялылық саясатымен
                </button>{' '}
                келісемін
              </span>
            </label>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="content">
          <h1 className="title">Рөліңізді Таңдаңыз</h1>
          <p className="subtitle">Сіз кімсіз?</p>
          <div className="roles">
            <button className={`roles__item ${role === 'boy' ? 'on' : ''} ${role === 'girl' ? 'off' : ''}`} onClick={() => setRole('boy')}>
              <img src={boyImg} alt="Ұл бала" />
            </button>
            <button className={`roles__item ${role === 'girl' ? 'on' : ''} ${role === 'boy' ? 'off' : ''}`} onClick={() => setRole('girl')}>
              <img src={girlImg} alt="Қыз бала" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="content">
          <h1 className="title">Сыныбыңызды Таңдаңыз</h1>
          <p className="subtitle">Сіз қай сыныпта оқисыз?</p>
          <div className="auth__form auth__form--grade">
            <div className="field">
              <span className="field__label">Сынып</span>
              <button className="field__box select" onClick={() => setGradeOpen((v) => !v)} aria-expanded={gradeOpen}>
                <IconSchool className="field__icon" />
                <span className={grade ? '' : 'placeholder'}>{grade ? `${grade} сынып` : 'Сынып'}</span>
                <IconChevron size={20} className={`select__chev ${gradeOpen ? 'up' : ''}`} />
              </button>
              {gradeOpen && (
                <ul className="select__list">
                  {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
                    <li key={g}>
                      <button
                        className={g === grade ? 'on' : ''}
                        onClick={() => {
                          setGrade(g)
                          setGradeOpen(false)
                        }}
                      >
                        {g} сынып
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <p className="hint">💡Кейінірек профильде сыныпты өзгертуге болады</p>
        </div>
      )}

      {step === 4 && (
        <div className="content">
          <h1 className="title">Құпиясөз енгізіңіз</h1>
          <div className="auth__form">
            <Field
              label="Құпиясөз"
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
      )}

      <div className="spacer" />
      <div className="content">
        {error && <p className="error-text">{error}</p>}
        <Dashes total={STEPS} current={step} />
        <button className={`btn ${roleStep && role ? 'btn--yellow' : 'btn--primary'}`} disabled={!valid || busy} onClick={next}>
          {busy ? '...' : 'Жалғастыру'}
        </button>
        <button className="link link--blue" onClick={back}>
          Қайту
        </button>
      </div>

      {legal && (
        <div className="overlay">
          <button className="close-top" onClick={() => setLegal(null)} aria-label="Жабу">
            <IconClose size={24} />
          </button>
          <LegalText kind={legal} />
        </div>
      )}
    </div>
  )
}
