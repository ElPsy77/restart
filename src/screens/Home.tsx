import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BottomSheet, Navbar, Oyu, TopStats } from '../components/ui'
import ReportSheet from '../components/ReportSheet'
import { PremiumLock } from '../components/PremiumLock'
import { IconCheck, IconChevronRight, IconLock, IconTask } from '../components/icons'
import burgerIcon from '../assets/icons/burger.svg'
import lessonBlue from '../assets/icons/lesson-blue.svg'
import lessonYellow from '../assets/icons/lesson-yellow-active.svg'
import playBlue from '../assets/icons/play-blue.svg'
import playYellow from '../assets/icons/play-yellow.svg'
import shadowEllipse from '../assets/img/shadow-ellipse.svg'
import { useAuth } from '../lib/auth'
import { useDesktop } from '../lib/useDesktop'
import { useFitText } from '../lib/useFitText'
import { getChapters, getProgress, getSubjects, hasIntro } from '../lib/api'
import { CHARACTERS } from '../lib/characters'
import { isPremium } from '../lib/premium'
import { getTeacherFeed, type TeacherFeed } from '../lib/teacherTasks'
import type { Chapter, Lesson, LessonProgress, Subject } from '../lib/types'

const SUBJECT_KEY = 'restart.subject'

export default function Home() {
  const { profile } = useAuth()
  const desktop = useDesktop()
  const navigate = useNavigate()
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [subjectId, setSubjectId] = useState<number | null>(() => Number(localStorage.getItem(SUBJECT_KEY)) || null)
  const [chapters, setChapters] = useState<Chapter[] | null>(null)
  const [progress, setProgress] = useState<Map<number, LessonProgress>>(new Map())
  const [picker, setPicker] = useState(false)
  const [needVideo, setNeedVideo] = useState<Lesson | null>(null)
  const [report, setReport] = useState(false)
  const [error, setError] = useState('')
  const [feed, setFeed] = useState<TeacherFeed | null>(null)

  const grade = profile?.grade

  useEffect(() => {
    if (grade == null) return
    getSubjects(grade)
      .then((s) => {
        setSubjects(s)
        if (s.length === 0) setChapters([])
        setSubjectId((cur) => (cur && s.some((x) => x.id === cur) ? cur : (s[0]?.id ?? null)))
      })
      .catch(() => setError('Деректерді жүктеу мүмкін болмады'))
  }, [grade])

  useEffect(() => {
    getProgress()
      .then((p) => setProgress(new Map(p.map((x) => [x.lesson_id, x]))))
      .catch(() => {})
  }, [])

  // задания и карточки от преподавателя: если их нет или запрос не удался, полоски на экране просто нет
  useEffect(() => {
    if (grade == null) return
    getTeacherFeed()
      .then(setFeed)
      .catch(() => setFeed(null))
  }, [grade])

  useEffect(() => {
    if (!subjectId || !profile) return
    localStorage.setItem(SUBJECT_KEY, String(subjectId))
    setChapters(null)
    getChapters(subjectId, profile.grade)
      .then(setChapters)
      .catch(() => setError('Деректерді жүктеу мүмкін болмады'))
  }, [subjectId, profile])

  if (!profile) return null
  const subject = subjects.find((s) => s.id === subjectId)
  const premium = isPremium(profile)
  // предмет только для Premium: вместо уроков — предложение купить Premium
  const locked = !!subject?.premium && !premium

  // Урок открыт, если предыдущий в разделе пройден
  const isUnlocked = (chapter: Chapter, idx: number) => idx === 0 || progress.get(chapter.lessons[idx - 1].id)?.completed

  function openLesson(lesson: Lesson) {
    // урок без видео и материалов открывается сразу, без экрана «Видеосабақ»
    if (hasIntro(lesson) && !progress.get(lesson.id)?.video_watched) setNeedVideo(lesson)
    else navigate(`/lesson/${lesson.id}`)
  }

  return (
    <>
      <div className="screen screen--tabs home">
        {/* на компьютере статистика — в шапке */}
        {!desktop && <TopStats profile={profile} />}

        <button className="subject-bar" onClick={() => setPicker(true)}>
          <img src={burgerIcon} alt="" width={32} height={30} />
          <span>{subject?.title ?? '...'}</span>
        </button>

        {feed && feed.assignments.length + feed.decks.length > 0 && <TeacherBar feed={feed} onOpen={() => navigate('/tasks')} />}

        {error && <p className="error-text">{error}</p>}
        {!chapters && !error && <div className="loader" />}
        {chapters?.length === 0 && <p className="hint">Бұл пән бойынша сабақтар әзірге жоқ</p>}

        {locked && chapters && chapters.length > 0 && (
          <PremiumLock
            title={`${subject!.title} — Premium пәні`}
            text={`Бұл пәнде ${chapters.reduce((n, ch) => n + ch.lessons.length, 0)} сабақ бар. Олар Premium жазылымымен ашылады.`}
            from="/"
          />
        )}

        {!locked && chapters?.map((ch) => {
          const yellow = ch.color === 'yellow'
          const doneCount = ch.lessons.filter((l) => progress.get(l.id)?.completed).length
          return (
            <section key={ch.id} className="chapter">
              <div className="chapter__info">
                <p className="chapter__meta">
                  Тарау {ch.number}, Тақырып {ch.topic_number}
                </p>
                <p className="chapter__title">{ch.title}</p>
                <span className="chapter__count">
                  {doneCount}/{ch.lessons.length}
                </span>
              </div>
              <hr className="chapter__line" />
              <div className={`banner banner--${ch.color}`}>
                <Oyu variant="white" />
                <BannerSlogan text={ch.slogan} right={yellow} />
                <div className={`banner__hero ${yellow ? 'banner__hero--left' : ''}`}>
                  <img src={shadowEllipse} alt="" className="banner__shadow" />
                  <img src={CHARACTERS[ch.character]} alt="" className="banner__img" />
                </div>
                <div className="banner__lessons">
                  {ch.lessons.map((lesson, idx) => {
                    const p = progress.get(lesson.id)
                    const unlocked = isUnlocked(ch, idx)
                    const current = unlocked && !p?.completed
                    return (
                      <button
                        key={lesson.id}
                        className={`lesson-btn ${unlocked ? '' : 'locked'} ${current ? 'current' : ''}`}
                        disabled={!unlocked}
                        onClick={() => openLesson(lesson)}
                        aria-label={`Сабақ ${lesson.number}: ${lesson.title}`}
                      >
                        {current && hasIntro(lesson) && !p?.video_watched ? (
                          <span className="lesson-btn__play">
                            <img src={yellow ? playYellow : playBlue} alt="" />
                          </span>
                        ) : (
                          <img src={yellow ? lessonYellow : lessonBlue} alt="" />
                        )}
                        {p?.completed && (
                          <span className="lesson-btn__done">
                            <IconCheck size={12} strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            </section>
          )
        })}
      </div>

      <Navbar />

      {picker && (
        <>
          <div className="sheet-backdrop" onClick={() => setPicker(false)} />
          <div className="sheet sheet--white" role="dialog">
            <p className="sheet__title">Пәнді таңдаңыз</p>
            <div className="subject-list">
              {subjects.map((s) => (
                <button
                  key={s.id}
                  className={s.id === subjectId ? 'on' : ''}
                  onClick={() => {
                    setSubjectId(s.id)
                    setPicker(false)
                  }}
                >
                  {s.title}
                  {s.premium && !premium && <IconLock size={18} className="subject-list__lock" aria-label="Premium" />}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {needVideo && (
        <BottomSheet
          tone="yellow"
          title="Ескерту!"
          text="Алдымен видеосабақты көру керек"
          onAction={() => navigate(`/lesson/${needVideo.id}/video`)}
          onClose={() => setNeedVideo(null)}
          footer={
            <button
              className="sheet__close"
              onClick={() => {
                setNeedVideo(null)
                setReport(true)
              }}
            >
              Қате байқадыңыз ба?
            </button>
          }
        />
      )}

      {report && <ReportSheet taskId={null} onClose={() => setReport(false)} />}
    </>
  )
}

// «Мұғалімнен»: сколько заданий ждут и сколько наборов карточек
function TeacherBar({ feed, onOpen }: { feed: TeacherFeed; onOpen: () => void }) {
  const left = feed.assignments.filter((a) => !a.completed_at).length
  const parts = [
    feed.assignments.length > 0 && (left > 0 ? `${left} тапсырма күтіп тұр` : 'Барлық тапсырма орындалды'),
    feed.decks.length > 0 && `${feed.decks.length} карточка жинағы`,
  ]
  return (
    <button className="teacher-bar" onClick={onOpen}>
      <span className="teacher-bar__ico">
        <IconTask size={24} />
      </span>
      <span className="teacher-bar__main">
        Мұғалімнен
        <small>{parts.filter(Boolean).join(' · ')}</small>
      </span>
      <IconChevronRight size={20} />
    </button>
  )
}

// Слоган раздела: по слову на строку (на компьютере — в строку). Шрифт подстраивается под рамку,
// чтобы длинный слоган или его перевод не уходил под кнопки уроков и за край баннера.
function BannerSlogan({ text, right }: { text: string; right: boolean }) {
  const ref = useFitText<HTMLDivElement>()
  return (
    <div ref={ref} className={`banner__slogan ${right ? 'banner__slogan--right' : ''}`}>
      {text.split(' ').map((w, i) => (
        <span key={i}>{w}</span>
      ))}
    </div>
  )
}
