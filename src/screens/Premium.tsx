import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ConfirmSheet, Oyu } from '../components/ui'
import { IconCheck, IconClose, IconCrown } from '../components/icons'
import girlThumbs from '../assets/img/girl-thumbs.webp'
import { useAuth } from '../lib/auth'
import { getSubjects } from '../lib/api'
import { buyPremiumDemo, cancelPremiumDemo, isPremium, PAYMENT_DEMO, PREMIUM_DAYS, premiumDate, priceText } from '../lib/premium'

const ERRORS: Record<string, string> = {
  already_premium: 'Сізде Premium бұрыннан бар',
  payment_failed: 'Төлем өтпеді. Қайта көріңіз',
  cancel_failed: 'Premium-ды өшіру мүмкін болмады. Қайта көріңіз',
}

export default function Premium() {
  const { profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  // откуда пришли (предмет с замком, недельный тест) — туда и вернёмся после покупки
  const from = (useLocation().state as { from?: string } | null)?.from
  const [premiumSubjects, setPremiumSubjects] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [justBought, setJustBought] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)

  const grade = profile?.grade
  useEffect(() => {
    if (grade == null) return
    getSubjects(grade)
      .then((list) => setPremiumSubjects(list.filter((s) => s.premium).map((s) => s.title)))
      .catch(() => {})
  }, [grade])

  if (!profile) return null
  const active = isPremium(profile)
  const close = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/profile', { replace: true }))

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await action()
      await refreshProfile()
      return true
    } catch (e) {
      setError(ERRORS[(e as Error).message] ?? ERRORS.payment_failed)
      await refreshProfile().catch(() => {})
      return false
    } finally {
      setBusy(false)
    }
  }

  async function buy() {
    if (await run(buyPremiumDemo)) setJustBought(true)
  }

  async function cancel() {
    if (await run(cancelPremiumDemo)) {
      setJustBought(false)
      setConfirmCancel(false)
    }
  }

  return (
    <div className="screen premium">
      <div className="premium-hero">
        <Oyu variant="white" />
        <button className="close-top close-top--inline premium__close" onClick={close} aria-label="Жабу">
          <IconClose size={24} />
        </button>
        <span className="premium-hero__badge">
          <IconCrown size={16} strokeWidth={2} /> Premium
        </span>
        <h1>Restart Premium</h1>
        <p>Барлық пәндер мен апталық тест бір жазылымда</p>
        <img src={girlThumbs} alt="" className="premium-hero__img" />
      </div>

      {active ? (
        <div className="premium-status" role="status">
          <span className="premium-status__ico">
            <IconCheck size={18} strokeWidth={3} />
          </span>
          <span>
            <b>{justBought ? 'Premium қосылды!' : 'Сізде Premium бар'}</b>
            <small>{premiumDate(profile.premium_until!)} дейін белсенді</small>
          </span>
        </div>
      ) : (
        <p className="premium-price">
          <b>{priceText}</b> / ай
        </p>
      )}

      <ul className="premium-list">
        <li>
          <span className="premium-list__ico">
            <IconCheck size={14} strokeWidth={3} />
          </span>
          <span>
            Барлық пәндер ашылады
            <small>{premiumSubjects.length ? premiumSubjects.join(', ') : 'Premium белгісі бар пәндер'}</small>
          </span>
        </li>
        <li>
          <span className="premium-list__ico">
            <IconCheck size={14} strokeWidth={3} />
          </span>
          <span>
            Апталық қорытынды тест
            <small>10 сұрақ · әр дұрыс жауапқа +20 ұпай</small>
          </span>
        </li>
        <li>
          <span className="premium-list__ico">
            <IconCheck size={14} strokeWidth={3} />
          </span>
          <span>
            Тегін нұсқадағының бәрі қалады
            <small>Тегін пәндер, стрик, тиындар және үздіктер тізімі</small>
          </span>
        </li>
      </ul>

      <div className="spacer" />
      {error && <p className="error-text">{error}</p>}

      {active ? (
        <>
          <button className="btn btn--primary btn--none-case premium__cta" onClick={() => navigate(from ?? '/', { replace: true })}>
            Сабақтарға өту
          </button>
          {PAYMENT_DEMO && (
            <button className="link premium__cancel" onClick={() => setConfirmCancel(true)}>
              Premium-ды өшіру (тест режимі)
            </button>
          )}
        </>
      ) : (
        <>
          {PAYMENT_DEMO && (
            <p className="premium-demo">
              <b>Тест режимі:</b> ақша алынбайды. Premium {PREMIUM_DAYS} күнге қосылады.
            </p>
          )}
          <button className="btn btn--primary btn--none-case premium__cta" disabled={busy} onClick={buy}>
            <IconCrown size={20} /> {busy ? 'Күте тұрыңыз…' : PAYMENT_DEMO ? 'Premium алу · тест төлемі' : `Premium алу · ${priceText}`}
          </button>
        </>
      )}

      {confirmCancel && (
        <ConfirmSheet
          title="Premium-ды өшіру?"
          text="Тест режимі: Premium бірден өшеді, оны қайта сатып алып көруге болады"
          actionLabel="Өшіру"
          onAction={cancel}
          busy={busy}
          linkLabel="Артқа қайту"
          onLink={() => setConfirmCancel(false)}
        />
      )}
    </div>
  )
}
