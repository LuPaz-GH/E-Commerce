// Productos vistos recientemente (se guardan en el navegador).
const KEY = 'mitienda-recent'
const MAX = 12

export function getRecent() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? []
  } catch {
    return []
  }
}

export function addRecent(id) {
  const list = [id, ...getRecent().filter((x) => x !== id)].slice(0, MAX)
  localStorage.setItem(KEY, JSON.stringify(list))
}
