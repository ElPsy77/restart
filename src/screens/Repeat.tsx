import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Navbar, Oyu } from '../components/ui'
import { IconChevronRight, IconReload } from '../components/icons'
import hubIcon from '../assets/icons/hub.svg'
import reloadYellow from '../assets/icons/reload-yellow.svg'
import trajectoryIcon from '../assets/icons/trajectory.svg'
import mathIcon from '../assets/icons/math.svg'
import { CHARACTERS } from '../lib/characters'
import { useAuth } from '../lib/auth'
import { isPremium } from '../lib/premium'
import { supabase } from '../lib/supabase'
import { getThisWeekTest, getTrajectory } from '../lib/api'
import type { TrajectoryRow, WeeklyTest } from '../lib/types'

interface Weak {
  lesson_id: number
  correct: number
  total: number
  lessons: { title: string; chapters: { number: number; title: string; subjects: { title: string } } }
}

const SUBJECT_KEY = 'restart.subject'

export default function Repeat() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [weak, setWeak] = useState<Weak[] | null>(null)
  const [weekly, setWeekly] = useState<WeeklyTest | null | undefined>(undefined)
  const [path, setPath] = useState<TrajectoryRow[] | null>(null)
  const [pathOpen, setPathOpen] = useState(false)

  useEffect(() => {
    supabase
      .from('lesson_progress')
      .select('lesson_id, correct, total, lessons(title, chapters(number, title, subjects(title)))')
      .eq('completed', true)
      .then(({ data }) => {
        // lessons пустой, если преподаватель снял свой предмет с публикации
        const rows = ((data ?? []) as unknown as Weak[]).filter((r) => r.lessons?.chapters?.subjects && r.total > 0 && r.correct / r.total < 0.8)
        setWeak(rows)
      })
    getThisWeekTest()
      .then(setWeekly)
      .catch(() => setWeekly(null))
    getTrajectory()
      .then(setPath)
      .catch(() => setPath([]))
  }, [])

  const daily = weak?.[0]
  const weeklyDone = !!weekly?.completed_at
  // недельный тест — в Premium; уже начатый на этой неделе можно закончить и без него
  const weeklyLocked = !isPremium(profile) && !weekly

  function openSubject(subjectId: number) {
    localStorage.setItem(SUBJECT_KEY, String(subjectId))
    navigate('/')
  }

  return (
    <>
      <div className="screen screen--tabs repeat">
        <div className="promo promo--green">
          <Oyu variant="faint" />
          <span className="promo__head">
            <img src={hubIcon} alt="" width={32} height={32} />
            <span>
              Апталық қорытынды тест
              <small>
                {weeklyDone
                  ? `Нәтиже: ${weekly!.correct}/${weekly!.total} · +${weekly!.points} ұпай`
                  : weeklyLocked
                    ? 'Premium · 10 сұрақ · әр дұрыс жауапқа +20 ұпай'
                    : '10 сұрақ · әр дұрыс жауапқа +20 ұпай'}
              </small>
            </span>
          </span>
          <span className="promo__text">Ұпайыңды еселендір!</span>
          <img className="promo__hero" src={CHARACTERS.shoqan} alt="" />
          {weeklyLocked && weekly !== undefined ? (
            <button className="promo__btn" onClick={() => navigate('/premium', { state: { from: '/repeat' } })}>
              Premium-мен ашу
            </button>
          ) : (
            <button className="promo__btn" disabled={weeklyDone || weekly === undefined} onClick={() => navigate('/weekly-test')}>
              {weeklyDone ? 'Келесі тест — келесі аптада' : 'Тапсыру'}
            </button>
          )}
        </div>

        <button className="promo promo--yellow" onClick={() => (daily ? navigate(`/lesson/${daily.lesson_id}`) : navigate('/'))}>
          <Oyu variant="faint" />
          <span className="promo__head">
            <span className="promo__ico">
              <img src={reloadYellow} alt="" width={16} height={16} />
            </span>
            <span>
              Күнделікті қайталау
              <small>{daily ? `${daily.lessons.chapters.subjects.title}: ${daily.lessons.chapters.title}` : 'Барлығы жақсы! Жаңа сабаққа өт'}</small>
            </span>
          </span>
          <span className="promo__text">Өзіңді сынап көр!</span>
          <img className="promo__hero" src={CHARACTERS.abai} alt="" />
        </button>

        <div className={`promo promo--purple ${pathOpen ? 'promo--open' : ''}`}>
          <Oyu variant="faint" />
          <button className="promo__toggle" onClick={() => setPathOpen((v) => !v)} aria-expanded={pathOpen}>
            <span className="promo__head">
              <img src={trajectoryIcon} alt="" width={32} height={32} />
              <span>
                Жеке Даму Траекториясы
                <small>Пәндер бойынша прогресс</small>
              </span>
            </span>
            <span className="promo__text">Өзіңді сынап көр!</span>
          </button>
          <img className="promo__hero" src={CHARACTERS.myrzhakyp} alt="" />
          {pathOpen && (
            <div className="path">
              {!path && <div className="loader" />}
              {path?.length === 0 && <p className="path__empty">Әзірге сабақтар жоқ</p>}
              {path?.map((p) => {
                const left = p.lessons_total - p.lessons_done
                return (
                  <button key={p.subject_id} className="path__item" onClick={() => openSubject(p.subject_id)}>
                    <span className="path__kicker">Тарау {p.chapter_number}</span>
                    <span className="path__title">{p.title}</span>
                    <span className="path__chips">
                      <span>
                        {p.tasks_correct}/{p.tasks_total} тапсырма
                      </span>
                      <span>{left > 0 ? `${left} сабақ қалды` : 'Барлығы өтілді 🎉'}</span>
                    </span>
                    <span className="path__bar">
                      <i style={{ width: `${p.lessons_total ? (p.lessons_done / p.lessons_total) * 100 : 0}%` }} />
                    </span>
                    <span className="path__go">
                      <IconChevronRight size={18} />
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="divider">
          <span />
          Қайталау керек тақырыптар
          <span />
        </div>

        {!weak && <div className="loader" />}
        {weak?.length === 0 && <p className="muted center">Әзірше қайталау керек тапсырмалар жоқ</p>}
        {weak?.map((w) => (
          <button key={w.lesson_id} className="weak" onClick={() => navigate(`/lesson/${w.lesson_id}`)}>
            <span>
              <span className="weak__head">
                <img src={mathIcon} alt="" width={32} height={32} />
                <span>
                  {w.lessons.chapters.subjects.title}
                  <small>Тарау {w.lessons.chapters.number}</small>
                </span>
              </span>
              <span className="weak__title">{w.lessons.title}</span>
            </span>
            <span className="weak__badge">
              Қайталау керек <IconReload size={14} />
            </span>
          </button>
        ))}
      </div>
      <Navbar />
    </>
  )
}
