import { useEffect, useState } from 'react'
import { Navbar } from '../components/ui'
import fireIcon from '../assets/icons/fire.svg'
import { useAuth } from '../lib/auth'
import { getLeaderboard } from '../lib/api'
import type { LeaderRow } from '../lib/types'

const TABS = ['Апта', 'Ай', 'Барлығы'] as const
const PODIUM = [
  { place: 2, cls: 'silver', roman: 'II' },
  { place: 1, cls: 'gold', roman: 'I' },
  { place: 3, cls: 'bronze', roman: 'III' },
]

export default function Leaderboard() {
  const { profile } = useAuth()
  const [tab, setTab] = useState<(typeof TABS)[number]>('Апта')
  const [rows, setRows] = useState<LeaderRow[] | null>(null)

  useEffect(() => {
    if (profile) getLeaderboard(profile.grade).then(setRows).catch(() => setRows([]))
  }, [profile])

  if (!profile) return null

  return (
    <>
      <div className="screen screen--tabs">
        <h1 className="title">Үздіктер {profile.grade}-сынып</h1>
        <div className="seg">
          {TABS.map((t) => (
            <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>

        {!rows && <div className="loader" />}
        {rows && (
          <>
            <div className="podium">
              <span className="podium__crown">👑</span>
              {PODIUM.map(({ place, cls, roman }) => {
                const r = rows[place - 1]
                return (
                  <div key={place} className={`podium__item podium__item--${cls}`}>
                    <div className="podium__circle">{roman}</div>
                    <p className="podium__name">
                      {r?.name ?? '—'}
                      {r && place === 1 && r.streak > 0 && (
                        <small>
                          {r.streak}
                          <img src={fireIcon} alt="" width={14} height={14} />
                        </small>
                      )}
                    </p>
                    <span className="podium__pts">{r?.points ?? 0}</span>
                  </div>
                )
              })}
            </div>
            <div className="ranks">
              {rows.map((r, i) => (
                <div key={r.id} className={`rank rank--${i < 3 ? ['gold', 'silver', 'bronze'][i] : 'plain'} ${r.id === profile.id ? 'me' : ''}`}>
                  <span className="rank__n">{i + 1}</span>
                  <div>
                    <p className="rank__name">
                      {r.name} {r.surname}
                    </p>
                    <p className="rank__pts">{r.points} ұпай</p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <Navbar />
    </>
  )
}
