import { useState } from 'react'
import { Oyu, WhiteSheet } from './ui'
import { reportTask } from '../lib/api'

// «Сұрақтан қате таптыңыз ба?» — сообщение об ошибке в задании (или в приложении, если taskId = null)
export default function ReportSheet({ taskId, onClose }: { taskId: number | null; onClose: () => void }) {
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle')

  async function send() {
    setState('busy')
    try {
      await reportTask(taskId, text.trim())
      setState('sent')
      setTimeout(onClose, 1400)
    } catch {
      setState('error')
    }
  }

  return (
    <WhiteSheet onClose={onClose}>
      {state === 'sent' ? (
        <p className="report__done">Рақмет! Хабарламаңыз жіберілді ✅</p>
      ) : (
        <>
          <p className="confirm__title confirm__title--big">{taskId ? 'Сұрақтан қате таптыңыз ба?' : 'Қате байқадыңыз ба?'}</p>
          <textarea
            className="report__input"
            placeholder="Қатені сипаттап жазыңыз"
            value={text}
            maxLength={1000}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
          {state === 'error' && <p className="error-text">Жіберу мүмкін болмады. Қайталап көріңіз.</p>}
          <button className="btn btn--primary btn--oyu" disabled={text.trim().length < 3 || state === 'busy'} onClick={send}>
            <Oyu variant="faint" />
            <span>Жіберу</span>
          </button>
        </>
      )}
    </WhiteSheet>
  )
}
