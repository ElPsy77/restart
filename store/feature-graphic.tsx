// Баннер Google Play (feature graphic, 1024 × 500) из настоящих компонентов приложения.
// Снимок делает scripts/screenshots.mjs (npm run screenshots).
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/components/components.css'
import { Logo, Oyu, Slogan } from '../src/components/ui'
import { CHARACTERS } from '../src/lib/characters'
import shadowEllipse from '../src/assets/img/shadow-ellipse.svg'
import './feature-graphic.css'

const HEROES = ['shoqan', 'abai', 'ahmet'] as const

// eslint-disable-next-line react-refresh/only-export-components -- отдельная страница, не модуль приложения
function FeatureGraphic() {
  return (
    <div className="fg">
      <Oyu variant="white" />
      <div className="fg__text">
        <div className="fg__brand">
          <Logo size={104} />
          <span>Restart</span>
        </div>
        <Slogan />
        <p className="fg__sub">Мектеп пәндері — ойын түрінде</p>
      </div>
      <div className="fg__heroes">
        {HEROES.map((c) => (
          <div key={c} className={`fg__hero fg__hero--${c}`}>
            <img src={shadowEllipse} alt="" className="fg__shadow" />
            <img src={CHARACTERS[c]} alt="" className="fg__img" />
          </div>
        ))}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<FeatureGraphic />)
