import { useNavigate } from 'react-router-dom'
import { Navbar } from '../components/ui'
import { IconClose } from '../components/icons'

export function News() {
  return (
    <>
      <div className="screen screen--tabs">
        <h1 className="title">Жаңалықтар</h1>
        <p className="hint">Жаңалықтар бөлімі жақында қосылады</p>
      </div>
      <Navbar />
    </>
  )
}

export function Notifications() {
  const navigate = useNavigate()
  return (
    <div className="screen">
      <button className="close-top" onClick={() => navigate(-1)} aria-label="Жабу">
        <IconClose size={24} />
      </button>
      <h1 className="title">Хабарламалар</h1>
      <p className="muted center">Жаңа хабарлама жоқ</p>
    </div>
  )
}

// Тексты-заглушки. Перед публикацией в Google Play / App Store
// замените их на реальные документы (политика конфиденциальности обязательна).
export function LegalText({ kind }: { kind: 'terms' | 'privacy' }) {
  return (
    <>
      <h1 className="title">{kind === 'terms' ? 'Пайдалану шарттары' : 'Құпиялылық саясаты'}</h1>
      <div className="legal">
        {kind === 'privacy' ? (
          <>
            <p>Restart қосымшасы тек оқу процесі үшін қажетті деректерді жинайды: аты-жөні, телефон нөмірі, сынып және оқу нәтижелері.</p>
            <p>Деректер үшінші тұлғаларға берілмейді және қорғалған серверде сақталады.</p>
            <p>Аккаунтты және барлық деректерді профиль бетіндегі «Аккаунтты жою» батырмасы арқылы жоюға болады.</p>
          </>
        ) : (
          <>
            <p>Қосымшаны пайдалану арқылы сіз оқу материалдарын тек жеке мақсатта қолдануға келісесіз.</p>
            <p>Тиындар мен кэшбек ережелері әкімшілік тарапынан өзгертілуі мүмкін.</p>
          </>
        )}
      </div>
    </>
  )
}

export function Legal({ kind }: { kind: 'terms' | 'privacy' }) {
  const navigate = useNavigate()
  return (
    <div className="screen">
      <button className="close-top" onClick={() => navigate(-1)} aria-label="Жабу">
        <IconClose size={24} />
      </button>
      <LegalText kind={kind} />
    </div>
  )
}
