import { createContext, useCallback, useContext, useMemo, useReducer, useState } from 'react'
import { TODAY, PROOF_TYPES, fakeHash, groups as seedGroups, pilgrims as seedPilgrims, ppius, VERIFIERS } from './data'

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

// Status yang ditampilkan: bukti yang belum ada atau ditolak setelah batasnya lewat jadi "Terlambat"
export function effectiveStatus(proof, group, type) {
  if ((proof.status === 'waiting' || proof.status === 'rejected') && !group.completed) {
    if (daysBetween(TODAY, deadlineOf(group, type)) < 0) return 'late'
  }
  return proof.status
}

function nowStamp() {
  const t = new Date()
  return `${TODAY}T${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`
}

function reducer(state, action) {
  switch (action.type) {
    case 'upload': {
      const { pilgrimIds, proofType, ref } = action
      const at = nowStamp()
      return {
        ...state,
        pilgrims: state.pilgrims.map((p) => {
          if (!pilgrimIds.includes(p.id)) return p
          const hash = fakeHash(p.id + proofType + at + 'up')
          return {
            ...p,
            proofs: { ...p.proofs, [proofType]: { ...p.proofs[proofType], status: 'checking', ref, uploadedAt: at, hash, reason: null } },
            events: [...p.events, { at, type: proofType, status: 'uploaded', hash, by: 'PPIU' }],
          }
        }),
      }
    }
    case 'review': {
      const { pilgrimId, proofType, ok, reason } = action
      const at = nowStamp()
      const status = ok ? 'verified' : 'rejected'
      const hash = fakeHash(pilgrimId + proofType + at + status)
      return {
        ...state,
        pilgrims: state.pilgrims.map((p) => {
          if (p.id !== pilgrimId) return p
          return {
            ...p,
            proofs: { ...p.proofs, [proofType]: { ...p.proofs[proofType], status, checkedAt: at, verifier: 'v03', hash, reason: ok ? null : reason } },
            events: [...p.events, { at, type: proofType, status, hash, by: VERIFIERS.v03, reason: ok ? null : reason }],
          }
        }),
        audit: [{ at, pilgrimId, pilgrimName: state.pilgrims.find((p) => p.id === pilgrimId).passportName, proofType, status, hash, reason, by: VERIFIERS.v03 }, ...state.audit],
      }
    }
    case 'createGroup': {
      const { group, members } = action
      const pilgrims = members.map((m, i) => {
        const id = group.id.toLowerCase() + '-' + i
        const proofs = {}
        PROOF_TYPES.forEach((t) => {
          proofs[t] = { status: 'waiting', ref: null, uploadedAt: null, checkedAt: null, verifier: null, hash: null, reason: null }
        })
        return { id, token: 'BYN-' + fakeHash(id).slice(0, 4).toUpperCase(), name: m.name, passportName: m.name.toUpperCase(), phone: m.phone, groupId: group.id, paid: 0, family: [], proofs, events: [] }
      })
      return { ...state, groups: [group, ...state.groups], pilgrims: [...state.pilgrims, ...pilgrims] }
    }
    case 'addFamily': {
      return {
        ...state,
        pilgrims: state.pilgrims.map((p) => (p.id === action.pilgrimId ? { ...p, family: [...p.family, action.member] } : p)),
      }
    }
    default:
      return state
  }
}

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, { groups: seedGroups, pilgrims: seedPilgrims, ppius, audit: [] })
  const [toasts, setToasts] = useState([])

  const toast = useCallback((text) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const value = useMemo(() => {
    const groupById = (id) => state.groups.find((g) => g.id === id)
    return {
      ...state,
      dispatch,
      toast,
      toasts,
      groupById,
      ppiuById: (id) => state.ppius.find((p) => p.id === id),
      pilgrimByToken: (token) => state.pilgrims.find((p) => p.token.toLowerCase() === String(token).toLowerCase() || p.id === token),
      pilgrimsOf: (groupId) => state.pilgrims.filter((p) => p.groupId === groupId),
      groupsOf: (ppiuId) => state.groups.filter((g) => g.ppiuId === ppiuId),
      queue: () =>
        state.pilgrims
          .flatMap((p) => PROOF_TYPES.filter((t) => p.proofs[t].status === 'checking').map((t) => ({ pilgrim: p, type: t, group: groupById(p.groupId), proof: p.proofs[t] })))
          .sort((a, b) => a.proof.uploadedAt.localeCompare(b.proof.uploadedAt)),
    }
  }, [state, toast, toasts])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  return useContext(StoreContext)
}
