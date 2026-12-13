import { useCallback, useEffect, useRef, useState } from 'react'

const SESSION_KEY = 'bayyinah-session'

export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY)) || {}
  } catch {
    return {}
  }
}

export function saveSession(session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    // storage unavailable: session lasts until the tab closes
  }
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Bahasa aktif (disimpan oleh i18n); pesan error dari server dipilih sesuai bahasa ini
const isEnglish = () => {
  try {
    return localStorage.getItem('bayyinah-lang') === 'en'
  } catch {
    return false
  }
}

// auth: 'staff' (PPIU / verifikator), 'pilgrim', atau kosong untuk endpoint publik
export async function api(path, { method = 'GET', body, form, auth } = {}) {
  const headers = {}
  const session = loadSession()
  const token = auth === 'staff' ? session.staff?.token : auth === 'pilgrim' ? session.pilgrim?.token : null
  if (token) headers.authorization = 'Bearer ' + token
  if (body) headers['content-type'] = 'application/json'

  let res
  try {
    res = await fetch('/api' + path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) })
  } catch {
    throw new ApiError(0, isEnglish() ? 'Cannot reach the Bayyinah server. Check your connection and try again.' : 'Server Bayyinah tidak bisa dihubungi. Periksa koneksi Anda lalu coba lagi.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const message = isEnglish() ? data.error : data.errorId || data.error
    throw new ApiError(res.status, message || (isEnglish() ? `Request failed (${res.status})` : `Permintaan gagal (${res.status})`))
  }
  return data
}

// Memuat data saat komponen tampil; reload() untuk memuat ulang setelah perubahan
export function useResource(loader, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  const reload = useCallback(() => {
    let alive = true
    setState((s) => ({ ...s, loading: true, error: null }))
    loaderRef.current()
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: null, error, loading: false }))
    return () => {
      alive = false
    }
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reload, deps)
  return { ...state, reload, setData: (data) => setState({ data, error: null, loading: false }) }
}

// Mengambil file terlindungi (bukti, kuitansi) dengan sesi staf, lalu mengembalikan URL lokal untuk ditampilkan
export async function apiFile(path) {
  const token = loadSession().staff?.token
  let res
  try {
    res = await fetch('/api' + path, { headers: token ? { authorization: 'Bearer ' + token } : {} })
  } catch {
    throw new ApiError(0, 'Cannot reach the Bayyinah server. Make sure it is running on port 4000.')
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`)
  }
  const blob = await res.blob()
  return { url: URL.createObjectURL(blob), type: blob.type }
}
