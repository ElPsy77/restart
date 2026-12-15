import { useEffect, useState } from 'react'

// Ширина, с которой включается версия для компьютера (макеты WEB в Figma). Та же граница — в src/desktop.css.
export const DESKTOP_QUERY = '(min-width: 1024px)'

export function useDesktop() {
  const [desktop, setDesktop] = useState(() => window.matchMedia(DESKTOP_QUERY).matches)
  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY)
    const update = () => setDesktop(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return desktop
}
