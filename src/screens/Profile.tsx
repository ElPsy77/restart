import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Navbar } from '../components/ui'
import { IconArrowIn, IconArrowOut, IconClose, IconLogout, IconSend } from '../components/icons'
import boyImg from '../assets/img/boy.webp'
import girlImg from '../assets/img/girl.webp'
import fireIcon from '../assets/icons/fire.svg'
import coinIcon from '../assets/icons/coin.svg'
import { useAuth } from '../lib/auth'
import { deleteAccount, getTransactions, requestWithdraw, signOut, updateProfile } from '../lib/api'
import { formatPhone } from '../lib/phone'
import type { Transaction } from '../lib/types'

const money = (n: number) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(n)
const KIND_COLOR: Record<Transaction['kind'], string> = {
  withdraw: 'var(--yellow)',
  income: 'var(--green)',
  cashback: 'var(--blue)',
  streak: 'var(--orange)',
}

export default function Profile() {
  const { profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [tx, setTx] = useState<Transaction[]>([])
  const [mode, setMode] = useState<'main' | 'balance' | 'withdraw'>('main')
  const [amount, setAmount] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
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
    const n = Number(amount.replace(',', '.'))
    try {
      await requestWithdraw(n)
      setMsg('Өтінім жіберілді ✅')
      setAmount('')
    } catch {
      setMsg('Сома қате немесе баланс жеткіліксіз')
    }
  }

  if (mode === 'withdraw') {
    return (
      <>
        <div className="screen screen--tabs">
          <button className="close-top" onClick={() => setMode('balance')} aria-label="Жабу">
            <IconClose size={24} />
          </button>
          <p className="withdraw__sum">
            {money(profile.balance)} <small>₸</small>
          </p>
          <label className="field__box withdraw__input">
            <input inputMode="decimal" placeholder="Сома" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          {msg && <p className="hint">{msg}</p>}
          <div className="spacer" />
          <button className="btn btn--primary btn--none-case" disabled={!amount} onClick={sendWithdraw}>
            <IconSend size={22} /> Өтінім жіберу
          </button>
        </div>
        <Navbar />
      </>
    )
  }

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

  return (
    <>
      <div className="screen screen--tabs">
        <div className="profile-head">
          <img src={profile.role === 'girl' ? girlImg : boyImg} alt="" className="profile-head__img" />
          <div>
            <h1 className="page-title">
              {profile.name} {profile.surname}
            </h1>
            <p className="muted">{formatPhone(profile.phone)}</p>
          </div>
        </div>

        <div className="profile-stats">
          <div>
            <img src={fireIcon} alt="" width={26} height={26} />
            <b>{profile.streak}</b>
            <span>Стрик</span>
          </div>
          <div>
            <img src={coinIcon} alt="" width={26} height={26} />
            <b>{profile.coins}</b>
            <span>Тиын</span>
          </div>
          <div>
            <b className="profile-stats__pts">{profile.points}</b>
            <span>Ұпай</span>
          </div>
        </div>

        <button className="balance balance--compact" onClick={() => setMode('balance')}>
          <span className="balance__label">Баланс</span>
          <span className="balance__sum">
            {money(profile.balance)} <small>₸</small>
          </span>
        </button>

        <label className="field profile-grade">
          <span className="field__label">Сынып</span>
          <select className="field__box" value={profile.grade} onChange={(e) => changeGrade(Number(e.target.value))}>
            {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
              <option key={g} value={g}>
                {g} сынып
              </option>
            ))}
          </select>
        </label>

        <div className="spacer" />
        <button
          className="btn btn--none-case logout"
          onClick={async () => {
            await signOut()
            navigate('/login', { replace: true })
          }}
        >
          <IconLogout size={22} /> Шығу
        </button>
        <button
          className="danger-link"
          onClick={async () => {
            if (!window.confirm('Аккаунт және барлық деректер біржола жойылады. Жалғастырасыз ба?')) return
            try {
              await deleteAccount()
              navigate('/login', { replace: true })
            } catch {
              window.alert('Аккаунтты жою мүмкін болмады. Кейінірек қайталап көріңіз.')
            }
          }}
        >
          Аккаунтты жою
        </button>
      </div>
      <Navbar />
    </>
  )
}
