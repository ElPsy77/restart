import { useLayoutEffect, useRef } from 'react'

// Крупный заголовок, который должен уместиться в свою рамку (слоган на баннере раздела).
// Шрифт уменьшается от размера из CSS до --fit-min, пока слова не перестанут вылезать
// по ширине, а текст — выше --fit-height. Пересчёт — при смене ширины, после загрузки шрифтов
// и при замене текста, в том числе автопереводом браузера (перевод длиннее казахского).
// Если не влезает и на минимальном размере, текст просто становится выше (рамка растёт),
// а слишком длинные слова переносятся.
export function useFitText<T extends HTMLElement>() {
  const ref = useRef<T>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    let maxHeight = Infinity
    // scrollHeight не годится: буквы крупного шрифта и так чуть выходят за строки с малым line-height
    const tooWide = () => Array.from(el.children).some((child) => (child as HTMLElement).offsetWidth > el.clientWidth + 1)
    const overflows = () => el.offsetHeight > maxHeight + 1 || tooWide()

    const fit = () => {
      el.style.fontSize = ''
      el.style.overflowWrap = ''
      const css = getComputedStyle(el)
      maxHeight = parseFloat(css.getPropertyValue('--fit-height')) || Infinity
      if (!overflows()) return
      let lo = parseFloat(css.getPropertyValue('--fit-min')) || 24
      let hi = parseFloat(css.fontSize)
      // наибольший размер, при котором всё помещается
      while (hi - lo > 0.5) {
        const mid = (lo + hi) / 2
        el.style.fontSize = `${mid}px`
        if (overflows()) hi = mid
        else lo = mid
      }
      el.style.fontSize = `${Math.floor(lo)}px`
      if (tooWide()) el.style.overflowWrap = 'anywhere'
    }

    let width = -1
    const resize = new ResizeObserver(([entry]) => {
      if (Math.abs(entry.contentRect.width - width) < 0.5) return
      width = entry.contentRect.width
      fit()
    })
    resize.observe(el)
    const mutation = new MutationObserver(fit)
    mutation.observe(el, { childList: true, subtree: true, characterData: true })
    let alive = true
    document.fonts?.ready.then(() => alive && fit())
    document.fonts?.addEventListener('loadingdone', fit)

    return () => {
      alive = false
      resize.disconnect()
      mutation.disconnect()
      document.fonts?.removeEventListener('loadingdone', fit)
    }
  }, [])

  return ref
}
