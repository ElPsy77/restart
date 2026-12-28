// Главная панели преподавателя: три дела, с которых всё начинается, и то, что осталось незаконченным.
import { useCallback, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ItemRow, Status } from '../admin/kit'
import { TYPE_PICTURE } from '../admin/icons'
import { gradeText, useLoad } from '../admin/utils'
import { CHARACTERS } from '../lib/characters'
import { useAuth } from '../lib/auth'
import { listAssignments, listDecks, teacherSubjects, type Me } from './teacherApi'

export function TeacherHome({ me }: { me: Me }) {
  const { profile } = useAuth()
  const { data, error } = useLoad(
    useCallback(async () => {
      const [subjects, homework, decks] = await Promise.all([teacherSubjects(me), listAssignments(me), listDecks(me)])
      return { subjects, homework, decks }
    }, [me]),
  )
  const drafts = data && [
    ...data.subjects.filter((s) => !s.subject.published).map((s) => ({ to: `/teacher/subjects/s/${s.subject.id}`, title: s.subject.title, note: 'Предмет' })),
    ...data.homework.filter((a) => !a.published).map((a) => ({ to: `/teacher/assignments/${a.id}`, title: a.title, note: `Домашнее задание. ${gradeText(a.grade)}` })),
    ...data.decks.filter((d) => !d.published).map((d) => ({ to: `/teacher/cards/${d.id}`, title: d.title, note: `Карточки. ${gradeText(d.grade)}` })),
  ]

  return (
    <>
      <h1 className="adm-title">{profile?.name ? `${profile.name}, что подготовим для учеников?` : 'Что подготовим для учеников?'}</h1>
      {error && <p className="adm-error">{error}</p>}
      <div className="tch-start">
        <Start
          picture={
            <span className="tch-pic tch-pic--banner">
              <img src={CHARACTERS.ahmet} alt="" />
              <i />
              <i />
              <i />
            </span>
          }
          title="Предмет с уроками"
          text="Главы, видео и задания. Ученики проходят уроки по порядку и получают очки."
          create="Создать предмет"
          to="/teacher/subjects"
          count={data?.subjects.length}
        />
        <Start
          picture={<span className="tch-pic">{TYPE_PICTURE.choice}</span>}
          title="Домашнее задание"
          text="Вопросы для класса со сроком сдачи. Вы увидите, кто сдал и сколько ответов верных."
          create="Создать задание"
          to="/teacher/assignments"
          count={data?.homework.length}
        />
        <Start
          picture={
            <span className="tch-pic tch-pic--cards">
              <b>алма</b>
              <b>apple</b>
            </span>
          }
          title="Карточки для запоминания"
          text="На одной стороне слово или вопрос, на другой ответ. Для слов, дат и формул."
          create="Создать карточки"
          to="/teacher/cards"
          count={data?.decks.length}
        />
      </div>
      {!!drafts?.length && (
        <>
          <h2 className="adm-subtitle adm-section">Продолжить. Ученики это ещё не видят</h2>
          <ul className="adm-list">
            {drafts.slice(0, 6).map((d) => (
              <ItemRow key={d.to} {...d} side={<Status published={false} />} />
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function Start({ picture, title, text, create, to, count }: { picture: ReactNode; title: string; text: string; create: string; to: string; count?: number }) {
  return (
    <section className="tch-start__item">
      {picture}
      <h2>{title}</h2>
      <p>{text}</p>
      <Link className="adm-btn" to={`${to}?new`}>
        {create}
      </Link>
      {!!count && (
        <Link className="adm-link" to={to}>
          Открыть готовые ({count})
        </Link>
      )}
    </section>
  )
}
