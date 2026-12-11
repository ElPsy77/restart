import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Navbar, Oyu } from '../components/ui'
import { IconReload } from '../components/icons'
import hubIcon from '../assets/icons/hub.svg'
import reloadYellow from '../assets/icons/reload-yellow.svg'
import trajectoryIcon from '../assets/icons/trajectory.svg'
import mathIcon from '../assets/icons/math.svg'
import { CHARACTERS } from '../lib/characters'
import { supabase } from '../lib/supabase'

interface Weak {
  lesson_id: number
  correct: number
  total: number
  lessons: { title: string; chapters: { number: number; title: string; subjects: { title: string } } }
}

export default function Repeat() {
  const navigate = useNavigate()
  const [weak, setWeak] = useState<Weak[] | null>(null)
  const [soon, setSoon] = useState(false)

  useEffect(() => {
    supabase
      .from('lesson_progress')
      .select('lesson_id, correct, total, lessons(title, chapters(number, title, subjects(title)))')
      .eq('completed', true)
      .then(({ data }) => {
        const rows = ((data ?? []) as unknown as Weak[]).filter((r) => r.total > 0 && r.correct / r.total < 0.8)
        setWeak(rows)
      })
  }, [])

  const daily = weak?.[0]

  return (
    <>
      <div className="screen screen--tabs repeat">
        <button className="promo promo--green" onClick={() => setSoon(true)}>
          <Oyu variant="faint" />
          <span className="promo__head">
            <img src={hubIcon} alt="" width={32} height={32} />
            <span>
              Апталық қорытынды тест
              <small>Жақында</small>
            </span>
          </span>
          <span className="promo__text">Кэшбекті еселендір!</span>
          <img className="promo__hero" src={CHARACTERS.shoqan} alt="" />
        </button>

        <button className="promo promo--yellow" onClick={() => (daily ? navigate(`/lesson/${daily.lesson_id}`) : setSoon(true))}>
          <Oyu variant="faint" />
          <span className="promo__head">
            <span className="promo__ico">
              <img src={reloadYellow} alt="" width={16} height={16} />
            </span>
            <span>
              Күнделікті қайталау
              <small>{daily ? `${daily.lessons.chapters.subjects.title}: ${daily.lessons.chapters.title}` : 'Барлығы жақсы!'}</small>
            </span>
          </span>
          <span className="promo__text">Өзіңді сынап көр!</span>
          <img className="promo__hero" src={CHARACTERS.abai} alt="" />
        </button>

        <button className="promo promo--purple" onClick={() => setSoon(true)}>
          <Oyu variant="faint" />
          <span className="promo__head">
            <img src={trajectoryIcon} alt="" width={32} height={32} />
            <span>
              Жеке Даму Траекториясы
              <small>Жақында</small>
            </span>
          </span>
          <span className="promo__text">Өзіңді сынап көр!</span>
          <img className="promo__hero" src={CHARACTERS.myrzhakyp} alt="" />
        </button>

        <div className="divider">
          <span />
          Қайталау керек тақырыптар
          <span />
        </div>

        {!weak && <div className="loader" />}
        {weak?.length === 0 && <p className="muted center">Қайталау керек тақырып жоқ 🎉</p>}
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

        {soon && <p className="toast" onAnimationEnd={() => setSoon(false)}>Жақында қолжетімді болады</p>}
      </div>
      <Navbar />
    </>
  )
}
