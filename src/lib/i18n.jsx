import { createContext, useContext, useEffect, useState } from 'react'

const LangContext = createContext(null)
const STORAGE_KEY = 'bayyinah-lang'

function readLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved === 'en' ? 'en' : 'id'
  } catch {
    return 'id'
  }
}

export function LangProvider({ children }) {
  const [lang, setLang] = useState(readLang)

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem(STORAGE_KEY, lang)
    } catch {
      // storage unavailable: language just won't be remembered
    }
  }, [lang])

  const locale = lang === 'en' ? 'en-GB' : 'id-ID'

  const value = {
    lang,
    setLang,
    // tr('Teks', 'Text') — inline bilingual string
    tr: (id, en) => (lang === 'en' ? en : id),
    // pick({ id, en }) — bilingual value stored in data
    pick: (v) => (v && typeof v === 'object' && 'id' in v ? v[lang] : v),
    fmtDate: (iso, opts) =>
      toDate(iso).toLocaleDateString(locale, opts || { day: 'numeric', month: 'short', year: 'numeric' }),
    fmtDateTime: (iso) =>
      toDate(iso).toLocaleString(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    fmtMoney: (n) => 'Rp' + n.toLocaleString('id-ID'),
  }

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

function toDate(iso) {
  return new Date(iso.includes('T') ? iso : iso + 'T00:00:00')
}

export function useLang() {
  return useContext(LangContext)
}
