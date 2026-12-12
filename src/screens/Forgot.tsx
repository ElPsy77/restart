import { useNavigate } from 'react-router-dom'
import { Oyu } from '../components/ui'
import { SUPPORT_EMAIL } from '../lib/contacts'

// Восстановление по коду из WhatsApp появится после подключения SMS/WhatsApp-провайдера.
export default function Forgot() {
  const navigate = useNavigate()
  return (
    <div className="screen auth">
      <Oyu variant="light" />
      <div className="content">
        <h1 className="title">Құпиясөзді қалпына келтіру</h1>
        <p className="hint">
          Құпиясөзді қалпына келтіру үшін мектеп әкімшісіне немесе Restart қолдау қызметіне хабарласыңыз
          {SUPPORT_EMAIL ? (
            <>
              : <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            </>
          ) : (
            '.'
          )}
        </p>
      </div>
      <div className="spacer" />
      <div className="content">
        <button className="btn btn--primary" onClick={() => navigate('/login')}>
          Кіру бетіне оралу
        </button>
      </div>
    </div>
  )
}
