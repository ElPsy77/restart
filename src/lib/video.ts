// Видео урока: ссылка на YouTube (встраивается плеером) или прямая ссылка на файл.
export function youtubeId(url: string) {
  return url.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/)([\w-]{11})/)?.[1]
}

/** адрес для встраивания; undefined — это не YouTube */
export function youtubeEmbed(url: string) {
  const id = youtubeId(url)
  return id && `https://www.youtube-nocookie.com/embed/${id}`
}

/** прямая ссылка на видеофайл, который откроет браузер */
export const isVideoFile = (url: string) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url)
