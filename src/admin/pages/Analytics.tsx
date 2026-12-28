// Аналитика: регистрации по дням и сколько учеников доходят до конца урока.
import { useEffect, useState } from 'react'
import { getAnalytics, type Analytics as Data } from '../adminApi'

const PERIODS = [7, 30, 90]

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)

const dayLabel = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })

export default function Analytics() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getAnalytics(days)
      .then(setData)
      .catch((e) => setError(e.message))
  }, [days])

  const t = data?.totals
  const cards = [
    { label: 'Учеников всего', value: t?.students },
    { label: 'Новых за 7 дней', value: t?.new_7d },
    { label: 'Занимались за 7 дней', value: t?.active_7d },
    { label: 'Пройдено уроков всего', value: t?.lessons_completed },
  ]
  const periodSignups = data?.signups.reduce((sum, d) => sum + d.count, 0) ?? 0

  return (
    <>
      <h1 className="adm-title">Статистика</h1>
      {error && <p className="adm-error">{error}</p>}

      <div className="adm-cards">
        {cards.map((c) => (
          <div key={c.label} className="adm-card">
            <b>{c.value ?? '…'}</b>
            <span>{c.label}</span>
          </div>
        ))}
      </div>

      {t && (
        <section className="adm-panel">
          <h2 className="adm-subtitle">Путь учеников</h2>
          <Funnel
            steps={[
              { label: 'Зарегистрировались', value: t.students },
              { label: 'Начали хотя бы один урок', value: t.started },
              { label: 'Прошли урок до конца', value: t.completed },
            ]}
          />
        </section>
      )}

      <section className="adm-panel">
        <div className="adm-row">
          <h2 className="adm-subtitle">
            Регистрации по дням{data && <span className="adm-muted"> · {periodSignups} за {days} дн.</span>}
          </h2>
          <div className="adm-seg">
            {PERIODS.map((p) => (
              <button key={p} className={p === days ? 'on' : ''} onClick={() => setDays(p)}>
                {p} дней
              </button>
            ))}
          </div>
        </div>
        {data && <SignupsChart points={data.signups} />}
        {data && (
          <details className="adm-details">
            <summary>Таблица по дням</summary>
            <table className="adm-table adm-table--compact">
              <thead>
                <tr>
                  <th>День</th>
                  <th>Регистраций</th>
                </tr>
              </thead>
              <tbody>
                {[...data.signups].reverse().map((d) => (
                  <tr key={d.day}>
                    <td>{dayLabel(d.day)}</td>
                    <td>{d.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </section>

      <h2 className="adm-subtitle">Уроки: сколько дошли до конца</h2>
      <table className="adm-table">
        <thead>
          <tr>
            <th>Предмет</th>
            <th>Раздел</th>
            <th>Урок</th>
            <th>Начали</th>
            <th>Прошли до конца</th>
            <th>Доля</th>
          </tr>
        </thead>
        <tbody>
          {data?.lessons.map((l) => (
            <tr key={l.id}>
              <td>{l.subject}</td>
              <td>{l.chapter}</td>
              <td>
                {l.number}. {l.title}
              </td>
              <td>{l.started}</td>
              <td>{l.completed}</td>
              <td>{l.started > 0 ? `${pct(l.completed, l.started)}%` : <span className="adm-muted">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="adm-muted adm-note">
        «Начали» — ответили хотя бы на одно задание урока или открыли видеосабақ. Даты — по времени Алматы. Демо-одноклассники в цифры не входят.
      </p>
    </>
  )
}

function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const top = steps[0]?.value ?? 0
  return (
    <div className="adm-funnel">
      {steps.map((s, i) => (
        <div key={s.label} className="adm-funnel__row">
          <span className="adm-funnel__label">{s.label}</span>
          <div className="adm-funnel__track">
            <div className="adm-funnel__bar" style={{ width: `${top > 0 ? Math.max((s.value / top) * 100, s.value > 0 ? 1 : 0) : 0}%` }} />
          </div>
          <span className="adm-funnel__value">
            <b>{s.value}</b>
            {i > 0 && <span className="adm-muted"> · {pct(s.value, top)}%</span>}
          </span>
        </div>
      ))}
    </div>
  )
}

// Столбики по дням: SVG, подсказка при наведении
function SignupsChart({ points }: { points: { day: string; count: number }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 720
  const H = 180
  const pad = { top: 12, right: 8, bottom: 24, left: 28 }
  const max = Math.max(1, ...points.map((p) => p.count))
  const plotW = W - pad.left - pad.right
  const plotH = H - pad.top - pad.bottom
  const slot = plotW / Math.max(points.length, 1)
  const gap = Math.min(2, slot * 0.2)
  const barW = Math.max(slot - gap, 1)
  const y = (v: number) => pad.top + plotH - (v / max) * plotH
  // подписи по оси X: первая, середина, последняя
  const ticks = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])]
  const h = hover != null ? points[hover] : null

  return (
    <div className="adm-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Регистрации по дням" onMouseLeave={() => setHover(null)}>
        {[0, max].map((v) => (
          <g key={v}>
            <line x1={pad.left} x2={W - pad.right} y1={y(v)} y2={y(v)} className="adm-chart__grid" />
            <text x={pad.left - 6} y={y(v) + 4} textAnchor="end" className="adm-chart__axis">
              {v}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const x = pad.left + i * slot + gap / 2
          const top = y(p.count)
          const r = Math.min(4, barW / 2, (pad.top + plotH - top) / 2)
          return (
            <g key={p.day} onMouseEnter={() => setHover(i)}>
              {/* невидимая зона наведения на всю высоту — по тонким столбикам легче попасть */}
              <rect x={pad.left + i * slot} y={pad.top} width={slot} height={plotH} fill="transparent" />
              {p.count > 0 && (
                <path
                  className={`adm-chart__bar ${hover === i ? 'on' : ''}`}
                  d={`M${x},${pad.top + plotH} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${pad.top + plotH} Z`}
                />
              )}
            </g>
          )
        })}
        {ticks.map((i) => (
          <text
            key={i}
            x={pad.left + i * slot + slot / 2}
            y={H - 6}
            textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}
            className="adm-chart__axis"
          >
            {dayLabel(points[i].day)}
          </text>
        ))}
      </svg>
      {h && hover != null && (
        <div className="adm-chart__tip" style={{ left: `${((pad.left + hover * slot + slot / 2) / W) * 100}%` }}>
          <b>{h.count}</b> {dayLabel(h.day)}
        </div>
      )}
    </div>
  )
}
