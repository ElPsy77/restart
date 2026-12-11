import abai from '../assets/img/abai.webp'
import ahmet from '../assets/img/ahmet.webp'
import shoqan from '../assets/img/shoqan.webp'
import myrzhakyp from '../assets/img/myrzhakyp.webp'
import type { Chapter } from './types'

export const CHARACTERS: Record<Chapter['character'], string> = { abai, ahmet, shoqan, myrzhakyp }

export const MASCOTS = [abai, ahmet, shoqan, myrzhakyp]

export function randomMascot() {
  return MASCOTS[Math.floor(Math.random() * MASCOTS.length)]
}
