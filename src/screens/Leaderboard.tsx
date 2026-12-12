import { useEffect, useState } from 'react'
import { Navbar } from '../components/ui'
import fireIcon from '../assets/icons/fire.svg'
import { useAuth } from '../lib/auth'
import { getLeaderboard } from '../lib/api'
import type { LeaderPeriod, LeaderRow } from '../lib/types'

const TABS = ['Апта', 'Ай', 'Барлығы'] as const
const PERIOD: Record<(typeof TABS)[number], LeaderPeriod> = { Апта: 'week', Ай: 'month', Барлығы: 'all' }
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
    if (!profile) return
    let alive = true
    getLeaderboard(profile.grade, PERIOD[tab])
      .then((r) => alive && setRows(r))
      .catch(() => alive && setRows([]))
    return () => {
      alive = false
    }
  }, [profile, tab])

  function pickTab(t: (typeof TABS)[number]) {
    if (t === tab) return
    setRows(null)
    setTab(t)
  }

  if (!profile) return null
  // за неделю и месяц показываем только тех, кто набрал очки в этот период
  const list = rows && (tab === 'Барлығы' ? rows : rows.filter((r) => r.points > 0))

  return (
    <>
      <div className="screen screen--tabs">
        <h1 className="title">Үздіктер {profile.grade}-сынып</h1>
        <div className="seg">
          {TABS.map((t) => (
            <button key={t} className={t === tab ? 'on' : ''} onClick={() => pickTab(t)}>
              {t}
            </button>
          ))}
        </div>

        {!list && <div className="loader" />}
        {list?.length === 0 && <p className="muted center">Бұл кезеңде әзірге ешкім ұпай жинаған жоқ. Бірінші бол!</p>}
        {list && list.length > 0 && (
          <>
            <div className="podium">
              <span className="podium__crown">👑</span>
              {PODIUM.map(({ place, cls, roman }) => {
                const r = list[place - 1]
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
              {list.map((r, i) => (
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
