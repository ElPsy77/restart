// Подписи вариантов оформления главы и предмета
export const CHARACTERS = { abai: 'Абай', ahmet: 'Ахмет', shoqan: 'Шоқан', myrzhakyp: 'Міржақып' } as const
export const COLORS = { blue: 'Синий', yellow: 'Жёлтый', green: 'Зелёный', purple: 'Фиолетовый' } as const
export const ICONS = { math: 'Математика', book: 'Книга', chemistry: 'Химия' } as const
export const CASCADE = 'Вместе с ним удалятся всё вложенное и прогресс учеников по этим урокам.'
// код предмета уникален и нужен только базе
export const newSlug = () => `s-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
