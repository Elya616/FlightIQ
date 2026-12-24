import { createContext, useContext, useEffect, useState } from 'react'
import { flightKey, queryLabel } from './travel'
// Keep context identity when Vite hot-reloads the provider during development.
const Context = import.meta.hot?.data.travelContext || createContext(null)
if (import.meta.hot) import.meta.hot.data.travelContext = Context
function read(key, validate) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(value) ? value.filter(validate).slice(0, 50) : []
  } catch { return [] }
}
function metadata(meta) { return { provider: meta?.provider, updatedAt: meta?.updatedAt, cached: meta?.cached || false } }
export function TravelProvider({ children }) {
  const [saved, setSaved] = useState(() => read('flightiq.trips.v1', x => x?.key && x?.flight?.identifier && x.flight.airports))
  const [recent, setRecent] = useState(() => read('flightiq.recent.v1', x => x?.query && typeof x.label === 'string').slice(0, 6).map(x => ({ ...x, label: queryLabel(x.query) })))
  const [lastSearch, setLastSearch] = useState(null)
  const [notice, setNotice] = useState('')
  const [storageError, setStorageError] = useState(false)
  useEffect(() => {
    try { localStorage.setItem('flightiq.trips.v1', JSON.stringify(saved)); localStorage.setItem('flightiq.recent.v1', JSON.stringify(recent)); setStorageError(false) }
    catch { setStorageError(true) }
  }, [saved, recent])
  useEffect(() => { if (notice) { const id = setTimeout(() => setNotice(''), 4500); return () => clearTimeout(id) } }, [notice])
  function remember(query, label) { setRecent(old => [{ query, label }, ...old.filter(x => JSON.stringify(x.query) !== JSON.stringify(query))].slice(0, 6)) }
  function save(flight, meta) {
    const key = flightKey(flight)
    if (saved.some(x => x.key === key)) { setNotice('This flight is already saved to your trips.'); return }
    if (saved.length >= 50) { setNotice('You can save up to 50 trips. Remove an old record to add another.'); return }
    setSaved(old => [...old, { key, flight, meta: metadata(meta), savedAt: new Date().toISOString() }])
    setNotice('Saved to My trips in this browser.')
  }
  function remove(key) { setSaved(old => old.filter(x => x.key !== key)); setNotice('Trip removed.') }
  function update(key, flight, meta) {
    setSaved(old => old.some(x => x.key === key) ? [...old.filter(x => x.key !== key && x.key !== flightKey(flight)), { key: flightKey(flight), flight, meta: metadata(meta), savedAt: new Date().toISOString() }] : old)
  }
  return <Context.Provider value={{ saved, recent, lastSearch, setLastSearch, remember, save, remove, update, notice, setNotice, storageError }}>{children}</Context.Provider>
}
export const useTravel = () => useContext(Context)
