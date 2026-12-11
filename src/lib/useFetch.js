import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'

/** Carga datos de la API: devuelve { data, loading, error, reload }. */
export function useFetch(path) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setState((s) => ({ ...s, loading: true, error: null }))
    api(path)
      .then((data) => active && setState({ data, loading: false, error: null }))
      .catch((err) => active && setState({ data: null, loading: false, error: err.message }))
    return () => {
      active = false
    }
  }, [path, reloadKey])

  const reload = useCallback(() => setReloadKey((k) => k + 1), [])
  return { ...state, reload }
}
