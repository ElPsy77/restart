import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmSheet, Field, Navbar, Oyu } from '../components/ui'
import { IconArrowIn, IconArrowOut, IconChevronRight, IconClose, IconCrown, IconLogout, IconSend, IconTask } from '../components/icons'
import fireIcon from '../assets/icons/fire.svg'
import coinIcon from '../assets/icons/coin.svg'
import multiplierIcon from '../assets/icons/multiplier.svg'
import giftIcon from '../assets/icons/gift.svg'
import trashIcon from '../assets/icons/trash.svg'
import instagramIcon from '../assets/icons/contact-instagram.svg'
import telegramIcon from '../assets/icons/contact-telegram.svg'
import phoneIcon from '../assets/icons/contact-phone.svg'
import girlThumbs from '../assets/img/girl-thumbs.webp'
import { useAuth } from '../lib/auth'
import { changePassword, deleteAccount, getTransactions, requestWithdraw, signOut, updateProfile } from '../lib/api'
import { INSTAGRAM, PHONE, SUPPORT_EMAIL, TELEGRAM } from '../lib/contacts'
import { formatPhone } from '../lib/phone'
import { disableReminders, enableReminders, ReminderError, reminderStatus, type ReminderStatus } from '../lib/push'
import { isPremium, premiumDate, priceText } from '../lib/premium'
import { isTeacher } from '../lib/teacherTasks'
import type { Transaction } from '../lib/types'

const money = (n: number) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(n)
const KIND_COLOR: Record<Transaction['kind'], string> = {
  withdraw: 'var(--yellow)',
  income: 'var(--green)',
  cashback: 'var(--blue)',
  streak: 'var(--orange)',
}

type Mode = 'main' | 'balance' | 'withdraw' | 'sent' | 'password'

export default function Profile() {
  const { profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [tx, setTx] = useState<Transaction[]>([])
  const [mode, setMode] = useState<Mode>('main')
  const [amount, setAmount] = useState('')
  const [sentAmount, setSentAmount] = useState(0)
  const [msg, setMsg] = useState('')
  const [confirm, setConfirm] = useState<'logout' | 'delete' | null>(null)
  const [busy, setBusy] = useState(false)
  const [teacher, setTeacher] = useState(false)

  useEffect(() => {
    isTeacher().then(setTeacher)
    getTransactions().then(setTx).catch(() => {})
  }, [])

  if (!profile) return null
  const income = tx.filter((t) => t.amount > 0).reduce((s, t) => s + Number(t.amount), 0)
  const outcome = tx.filter((t) => t.amount < 0).reduce((s, t) => s + Number(t.amount), 0)

  async function changeGrade(g: number) {
    await updateProfile(profile!.id, { grade: g })
    await refreshProfile()
  }

  async function sendWithdraw() {
    const n = Number(amount.replace(/\s/g, '').replace(',', '.'))
    if (!(n > 0)) return setMsg('Соманы дұрыс енгізіңіз')
    if (n > profile!.balance) return setMsg('Шотыңыздағы сома жеткіліксіз')
    setBusy(true)
    try {
      await requestWithdraw(n)
      setSentAmount(n)
      setAmount('')
      setMsg('')
      setMode('sent')
    } catch {
      setMsg('Өтінімді жіберу мүмкін болмады. Қайталап көріңіз.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    await signOut()
    navigate('/login', { replace: true })
  }

  async function removeAccount() {
    setBusy(true)
    try {
      await deleteAccount()
      navigate('/login', { replace: true })
    } catch {
      setBusy(false)
      setConfirm(null)
      window.alert('Аккаунтты жою мүмкін болмады. Кейінірек қайталап көріңіз.')
    }
  }

  /* ---------- Өтінім жіберілді ---------- */
  if (mode === 'sent') {
    return (
      <>
        <div className="screen screen--tabs sent">
          <button className="close-top" onClick={() => setMode('balance')} aria-label="Жабу">
            <IconClose size={24} />
          </button>
          <h1 className="sent__title">Өтінім жіберілді</h1>
          <img className="sent__hero" src={girlThumbs} alt="" />
          <p className="withdraw__sum">
            {money(sentAmount)} <small>₸</small>
          </p>
          <p className="sent__note">Өтінім 3 жұмыс күні ішінде қаралады*</p>
          <div className="spacer" />
          <button className="btn btn--primary btn--oyu btn--none-case" onClick={() => setMode('balance')}>
            <Oyu variant="faint" />
            <span>Керемет!</span>
          </button>
        </div>
        <Navbar />
      </>
    )
  }

  /* ---------- Ақша шығару ---------- */
  if (mode === 'withdraw') {
    const tooMuch = Number(amount.replace(/\s/g, '').replace(',', '.')) > profile.balance
    return (
      <>
        <div className="screen screen--tabs">
          <button className="close-top" onClick={() => setMode('balance')} aria-label="Жабу">
            <IconClose size={24} />
          </button>
          <p className="withdraw__sum">
            {money(profile.balance)} <small>₸</small>
          </p>
          <label className={`field__box withdraw__input ${tooMuch || msg ? 'withdraw__input--error' : ''}`}>
            <input
              inputMode="decimal"
              placeholder="Сома"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value)
                setMsg('')
              }}
            />
          </label>
          {(tooMuch || msg) && <p className="withdraw__error">{tooMuch ? 'Шотыңыздағы сома жеткіліксіз' : msg}</p>}
          <div className="spacer" />
          <button className="btn btn--primary btn--none-case" disabled={!amount || tooMuch || busy} onClick={sendWithdraw}>
            <IconSend size={22} /> Өтінім жіберу
          </button>
        </div>
        <Navbar />
      </>
    )
  }

  /* ---------- Баланс ---------- */
  if (mode === 'balance') {
    return (
      <>
        <div className="screen screen--tabs">
          <div className="row-between">
            <h1 className="page-title">Баланс</h1>
            <button className="close-top close-top--inline" onClick={() => setMode('main')} aria-label="Жабу">
              <IconClose size={24} />
            </button>
          </div>
          <div className="balance">
            <p className="balance__sum">
              {money(profile.balance)} <small>₸</small>
            </p>
            <p className="balance__label">Қолжетімді сома</p>
            <div className="balance__row">
              <div className="balance__box">
                <span className="balance__ico balance__ico--green">
                  <IconArrowIn size={16} />
                </span>
                Табыс
                <b>+{money(income)}₸</b>
              </div>
              <div className="balance__box">
                <span className="balance__ico balance__ico--yellow">
                  <IconArrowOut size={16} />
                </span>
                Шығарылым
                <b>{money(outcome)}₸</b>
              </div>
            </div>
            <button className="btn btn--white btn--none-case balance__send" onClick={() => setMode('withdraw')}>
              <IconSend size={22} /> Өтінім жіберу
            </button>
          </div>
          <h2 className="section-title">Баланс тарихы</h2>
          {tx.length === 0 && <p className="muted">Әзірге операциялар жоқ</p>}
          {tx.map((t) => (
            <div key={t.id} className="tx">
              <div>
                <p className="tx__title">{t.title}</p>
                <p className="tx__date">{new Date(t.created_at).toLocaleDateString('ru-RU')}</p>
              </div>
              <b style={{ color: KIND_COLOR[t.kind] }}>
                {t.amount > 0 ? '+' : ''}
                {money(t.amount)}₸
              </b>
            </div>
          ))}
        </div>
        <Navbar />
      </>
    )
  }

  /* ---------- Құпиясөзді өзгерту ---------- */
  if (mode === 'password') {
    return (
      <>
        <PasswordForm phone={profile.phone} onDone={() => setMode('main')} />
        <Navbar />
      </>
    )
  }

  /* ---------- Профиль ---------- */
  return (
    <>
      <div className="screen screen--tabs profile">
        <div className="profile-hero">
          <Oyu variant="white" />
          <h1>
            {profile.name} {profile.surname}
          </h1>
          <p>{formatPhone(profile.phone)}</p>
        </div>

        <div className="profile-cards">
          <div>
            <img src={fireIcon} alt="" width={30} height={30} />
            <b>{profile.streak}</b>
            <span>Стрик</span>
          </div>
          <div>
            <img src={coinIcon} alt="" width={30} height={30} />
            <b>{profile.points}</b>
            <span>Ұпай</span>
          </div>
          <div>
            <img src={multiplierIcon} alt="" width={26} height={30} />
            <b>{profile.multiplier}</b>
            <span>Көбейткіш</span>
          </div>
        </div>

        <button className="profile-row profile-row--bonus" onClick={() => setMode('balance')}>
          <span className="profile-row__ico profile-row__ico--blue">
            <img src={giftIcon} alt="" width={22} height={22} />
          </span>
          <span className="profile-row__main">
            Бонус
            <small>
              {money(profile.balance)} ₸ · {profile.coins} тиын
            </small>
          </span>
          <span className="profile-row__action">Өтінім беру</span>
          <IconChevronRight size={18} />
        </button>

        <button className="profile-row profile-row--premium" onClick={() => navigate('/premium', { state: { from: '/profile' } })}>
          <span className="profile-row__ico profile-row__ico--premium">
            <IconCrown size={20} />
          </span>
          <span className="profile-row__main">
            Premium
            <small>{isPremium(profile) ? `${premiumDate(profile.premium_until!)} дейін белсенді` : `${priceText} / ай · барлық пәндер`}</small>
          </span>
          <span className="profile-row__action">{isPremium(profile) ? 'Белсенді' : 'Қосу'}</span>
          <IconChevronRight size={18} />
        </button>

        {teacher && (
          <button className="profile-row" onClick={() => navigate('/teacher')}>
            <span className="profile-row__ico profile-row__ico--blue">
              <IconTask size={20} />
            </span>
            <span className="profile-row__main">
              Мұғалім панелі
              <small>Тапсырмалар мен карточкалар құрастыру</small>
            </span>
            <IconChevronRight size={18} />
          </button>
        )}

        <label className="profile-row">
          <span className="profile-row__main">Сынып</span>
          <select className="profile-row__select" value={profile.grade} onChange={(e) => changeGrade(Number(e.target.value))}>
            {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
              <option key={g} value={g}>
                {g} сынып
              </option>
            ))}
          </select>
        </label>

        <ReminderRow />

        <button className="profile-row" onClick={() => setMode('password')}>
          <span className="profile-row__main">Құпиясөзді өзгерту</span>
          <IconChevronRight size={18} />
        </button>

        {(INSTAGRAM || TELEGRAM || PHONE || SUPPORT_EMAIL) && (
          <>
            <h2 className="section-title">Бізбен байланыс</h2>
            {INSTAGRAM && (
              <a className="profile-row" href={`https://instagram.com/${INSTAGRAM}`} target="_blank" rel="noopener noreferrer">
                <img src={instagramIcon} alt="" width={32} height={32} />
                <span className="profile-row__main">{INSTAGRAM}</span>
              </a>
            )}
            {TELEGRAM && (
              <a className="profile-row" href={`https://t.me/${TELEGRAM}`} target="_blank" rel="noopener noreferrer">
                <span className="profile-row__ico profile-row__ico--telegram">
                  <img src={telegramIcon} alt="" width={22} height={22} />
                </span>
                <span className="profile-row__main">@{TELEGRAM}</span>
              </a>
            )}
            {PHONE && (
              <a className="profile-row" href={`tel:${PHONE.replace(/[^\d+]/g, '')}`}>
                <img src={phoneIcon} alt="" width={32} height={32} />
                <span className="profile-row__main">{PHONE}</span>
              </a>
            )}
            {SUPPORT_EMAIL && (
              <a className="profile-row" href={`mailto:${SUPPORT_EMAIL}`}>
                <span className="profile-row__ico profile-row__ico--blue">@</span>
                <span className="profile-row__main">{SUPPORT_EMAIL}</span>
              </a>
            )}
          </>
        )}

        <button className="btn btn--none-case profile-logout" onClick={() => setConfirm('logout')}>
          <IconLogout size={22} /> Жүйеден шығу
        </button>
        <button className="btn btn--none-case btn--danger profile-delete" onClick={() => setConfirm('delete')}>
          <img src={trashIcon} alt="" width={22} height={22} /> Профилді өшіру
        </button>
      </div>
      <Navbar />

      {confirm === 'logout' && (
        <ConfirmSheet
          title="Сіз сенімдісіз бе?"
          text="Сіз аккаунттан шығуды растайсыз ба?"
          actionLabel="Шығу"
          onAction={logout}
          linkLabel="Артқа қайту"
          onLink={() => setConfirm(null)}
        />
      )}
      {confirm === 'delete' && (
        <ConfirmSheet
          title="Профилді өшіру?"
          text="Аккаунт және барлық деректер біржола жойылады"
          danger
          actionLabel="Өшіру"
          onAction={removeAccount}
          linkLabel="Артқа қайту"
          onLink={() => setConfirm(null)}
          busy={busy}
        />
      )}
    </>
  )
}

const REMINDER_ERRORS: Record<ReminderError['code'], string> = {
  denied: 'Хабарламаларға рұқсат берілмеген. Оны браузердің немесе телефонның баптауларынан қосыңыз.',
  unsupported: 'Бұл браузер хабарламаларды қолдамайды.',
  failed: 'Еске салуды қосу мүмкін болмады. Кейінірек қайталап көріңіз.',
}

function ReminderRow() {
  const { profile } = useAuth()
  const [status, setStatus] = useState<ReminderStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    reminderStatus().then(setStatus)
  }, [])

  if (!status || !profile) return null
  const usable = status.support === 'native' || status.support === 'web'

  async function toggle() {
    setBusy(true)
    setError('')
    setNote('')
    try {
      if (status!.on) {
        await disableReminders()
        setStatus({ ...status!, on: false })
      } else {
        await enableReminders(profile!)
        setStatus({ ...status!, on: true })
        setNote('Дайын! Сабақ өтпеген күні 19:00-де еске саламыз.')
      }
    } catch (e) {
      setError(REMINDER_ERRORS[e instanceof ReminderError ? e.code : 'failed'])
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className={`profile-row ${usable ? '' : 'profile-row--muted'}`}>
        <span className="profile-row__ico profile-row__ico--orange">
          <img src={fireIcon} alt="" width={22} height={22} />
        </span>
        <span className="profile-row__main" id="reminder-label">
          Стрик туралы еске салу
          <small>Күн сайын 19:00-де, егер сол күні сабақ өтпесең</small>
        </span>
        {usable && (
          <button
            type="button"
            role="switch"
            aria-checked={status.on}
            aria-labelledby="reminder-label"
            className={`switch ${status.on ? 'switch--on' : ''}`}
            disabled={busy}
            onClick={toggle}
          >
            <span />
          </button>
        )}
      </div>
      {status.support === 'ios-install' && (
        <p className="profile-row__hint">
          iPhone-да еске салу жұмыс істеуі үшін Safari-де «Бөлісу» батырмасын басып, Restart-ты басты экранға қосыңыз да, сол жерден ашыңыз.
        </p>
      )}
      {status.support === 'unsupported' && <p className="profile-row__hint">Бұл браузер хабарламаларды қолдамайды.</p>}
      {note && <p className="profile-row__hint">{note}</p>}
      {error && <p className="profile-row__hint profile-row__hint--error">{error}</p>}
    </>
  )
}

function PasswordForm({ phone, onDone }: { phone: string; onDone: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const mismatch = repeat.length > 0 && next !== repeat
  const short = next.length > 0 && next.length < 8
  const ready = current && next.length >= 8 && next === repeat && !busy

  async function save() {
    setBusy(true)
    setError('')
    try {
      await changePassword(phone, current, next)
      setDone(true)
    } catch (e) {
      setError(e instanceof Error && e.message === 'wrong_password' ? 'Қазіргі құпиясөз қате' : 'Құпиясөзді өзгерту мүмкін болмады')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen screen--tabs">
      <div className="row-between">
        <h1 className="page-title">Құпиясөзді өзгерту</h1>
        <button className="close-top close-top--inline" onClick={onDone} aria-label="Жабу">
          <IconClose size={24} />
        </button>
      </div>
      {done ? (
        <>
          <p className="hint">Құпиясөз өзгертілді ✅</p>
          <div className="spacer" />
          <button className="btn btn--primary" onClick={onDone}>
            Жарайды
          </button>
        </>
      ) : (
        <>
          <div className="password-form">
            <Field label="Қазіргі құпиясөз" password value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
            <Field
              label="Жаңа құпиясөз"
              password
              value={next}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password"
              error={short ? 'Кемінде 8 таңба' : undefined}
            />
            <Field
              label="Жаңа құпиясөзді қайталаңыз"
              password
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
              autoComplete="new-password"
              error={mismatch ? 'Құпиясөз сәйкес келмейді' : undefined}
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          <div className="spacer" />
          <button className="btn btn--primary" disabled={!ready} onClick={save}>
            {busy ? '...' : 'Сақтау'}
          </button>
        </>
      )}
    </div>
  )
}
