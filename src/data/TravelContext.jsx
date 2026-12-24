import { createContext, useContext, useEffect, useState } from 'react'
import { flightKey } from './travel'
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
  const [recent, setRecent] = useState(() => read('flightiq.recent.v1', x => x?.query && typeof x.label === 'string').slice(0, 6))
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
    if (saved.some(x => x.key === key)) { setNotice('这趟航班已在我的行程中'); return }
    if (saved.length >= 50) { setNotice('最多保存 50 趟行程，请先移除不再需要的记录'); return }
    setSaved(old => [...old, { key, flight, meta: metadata(meta), savedAt: new Date().toISOString() }])
    setNotice('已加入我的行程，保存在当前浏览器')
  }
  function remove(key) { setSaved(old => old.filter(x => x.key !== key)); setNotice('已移除这条行程') }
  function update(key, flight, meta) {
    setSaved(old => old.some(x => x.key === key) ? [...old.filter(x => x.key !== key && x.key !== flightKey(flight)), { key: flightKey(flight), flight, meta: metadata(meta), savedAt: new Date().toISOString() }] : old)
  }
  return <Context.Provider value={{ saved, recent, lastSearch, setLastSearch, remember, save, remove, update, notice, setNotice, storageError }}>{children}</Context.Provider>
}
export const useTravel = () => useContext(Context)
