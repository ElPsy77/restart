// Редактор предметов открывается из двух мест: админка (/admin/content — все предметы)
// и панель преподавателя (/teacher/subjects — только свои). Отличия — здесь.
import { createContext, useContext } from 'react'

export interface ContentScope {
  /** адрес раздела, от него строятся ссылки */
  base: string
  /** id преподавателя; в админке пусто */
  teacherId?: string
}

export const ADMIN_SCOPE: ContentScope = { base: '/admin/content' }
export const ScopeContext = createContext<ContentScope>(ADMIN_SCOPE)
export const useScope = () => useContext(ScopeContext)

/** папка для файлов: преподавателю база разрешает загрузку только в свою */
export const uploadFolder = (scope: ContentScope, folder: string) => (scope.teacherId ? `teachers/${scope.teacherId}` : folder)
