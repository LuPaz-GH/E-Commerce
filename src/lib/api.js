const TOKEN_KEY = 'mitienda-token'

// Dirección del servidor. En tu compu queda vacía (Vite redirige /api al servidor local).
// Publicada en Netlify: VITE_API_URL = la dirección de Render, por ejemplo https://mitienda-api.onrender.com
const API_URL = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/$/, '')

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY)),
}

/** Llama a la API del servidor y devuelve el JSON, o lanza un Error con el mensaje del servidor. */
export async function api(path, { method = 'GET', body } = {}) {
  const headers = {}
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
  } catch {
    // En Render gratis el servidor "se duerme": la primera visita puede tardar hasta un minuto en despertarlo.
    throw new Error('No se pudo conectar con el servidor. Si recién entrás, esperá unos segundos y probá de nuevo.')
  }

  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error ?? `Error ${res.status}`)
  return data
}
