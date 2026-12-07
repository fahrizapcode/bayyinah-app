import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { TODAY } from './data'
import { loadSession, saveSession } from './api'

const StoreContext = createContext(null)

const DAY = 86400000
export function daysBetween(fromIso, toIso) {
  return Math.round((new Date(toIso.slice(0, 10)) - new Date(fromIso.slice(0, 10))) / DAY)
}
export function addDays(iso, n) {
  const d = new Date(iso.slice(0, 10))
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export function deadlineOf(group, type) {
  return addDays(group.depart, -group.thresholds[type])
}

// Hitung mundur keberangkatan grup: "H-12", lalu "Berangkat hari ini", "Sudah berangkat", "Selesai"
export function departLabel(group, tr) {
  if (group.completed) return tr('Selesai', 'Completed')
  const d = daysBetween(TODAY, group.depart)
  if (d > 0) return 'H-' + d
  return d === 0 ? tr('Berangkat hari ini', 'Departs today') : tr('Sudah berangkat', 'Departed')
}

// Sisa hari menuju batas waktu, atau berapa hari sudah lewat
export function daysLeftText(days, tr) {
  if (days > 0) return tr(`${days} hari lagi`, `${days} days left`)
  if (days === 0) return tr('hari ini', 'today')
  return tr(`lewat ${-days} hari`, `${-days} days overdue`)
}

// Sama dengan aturan di server/src/domain.js: bukti yang belum ada atau ditolak setelah batasnya lewat jadi "Terlambat"
export function effectiveStatus(proof, group, type) {
  if ((proof.status === 'waiting' || proof.status === 'rejected') && !group.completed) {
    if (daysBetween(TODAY, deadlineOf(group, type)) < 0) return 'late'
  }
  return proof.status
}

export function StoreProvider({ children }) {
  const [session, setSessionState] = useState(loadSession)
  const [toasts, setToasts] = useState([])

  const toast = useCallback((text) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const setSession = useCallback((patch) => {
    setSessionState((s) => {
      const next = { ...s, ...patch }
      saveSession(next)
      return next
    })
  }, [])

  const value = useMemo(() => ({ session, setSession, toast, toasts }), [session, setSession, toast, toasts])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  return useContext(StoreContext)
}
