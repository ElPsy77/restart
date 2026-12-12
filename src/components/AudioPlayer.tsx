import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { IconForward, IconPause, IconPlay, IconRewind } from './icons'
import girlHeadphones from '../assets/img/girl-headphones.webp'

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// Плеер для заданий с аудио: прослушать и выбрать ответ (макет «Сәйкестендір» с наушниками)
export default function AudioPlayer({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)

  // остановить звук, когда задание сменилось
  useEffect(() => {
    const audio = ref.current
    return () => audio?.pause()
  }, [])

  function toggle() {
    const a = ref.current
    if (!a) return
    if (a.paused) a.play().catch(() => {})
    else a.pause()
  }

  function skip(sec: number) {
    const a = ref.current
    if (a) a.currentTime = Math.min(Math.max(0, a.currentTime + sec), a.duration || 0)
  }

  const pct = duration ? Math.min(100, (time / duration) * 100) : 0

  return (
    <div className="audio">
      <img className="audio__hero" src={girlHeadphones} alt="" />
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
      />
      <input
        className="audio__bar"
        type="range"
        min={0}
        max={duration || 0}
        step={0.01}
        value={time}
        onChange={(e) => {
          if (ref.current) ref.current.currentTime = Number(e.target.value)
        }}
        style={{ '--pct': `${pct}%` } as CSSProperties}
        aria-label="Аудионың орны"
      />
      <div className="audio__row">
        <span>{fmt(time)}</span>
        <div className="audio__controls">
          <button type="button" onClick={() => skip(-5)} aria-label="5 секунд артқа">
            <IconRewind size={22} />
          </button>
          <button type="button" className="audio__play" onClick={toggle} aria-label={playing ? 'Тоқтату' : 'Тыңдау'}>
            {playing ? <IconPause size={24} /> : <IconPlay size={24} />}
          </button>
          <button type="button" onClick={() => skip(5)} aria-label="5 секунд алға">
            <IconForward size={22} />
          </button>
        </div>
        <span>{fmt(duration)}</span>
      </div>
    </div>
  )
}
