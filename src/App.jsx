import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout, PublicLayout } from './components/Layout'
import Landing from './pages/Landing'
import PpiuDirectory from './pages/PpiuDirectory'
import PpiuPublic from './pages/PpiuPublic'
import { JamaahAccess, JamaahOtp, JamaahStatus, PpiuPilgrimView } from './pages/Jamaah'
import { PpiuRegister, SignIn } from './pages/PpiuAuth'
import { GroupDetail, GroupNew, PpiuDashboard } from './pages/PpiuApp'
import Verifier from './pages/Verifier'

export default function App() {
  return (
    <Routes>
      <Route path="/masuk" element={<SignIn />} />
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/ppiu" element={<PpiuDirectory />} />
        <Route path="/ppiu/:id" element={<PpiuPublic />} />
        <Route path="/cek" element={<JamaahAccess />} />
        <Route path="/s/:token" element={<JamaahOtp />} />
        <Route path="/s/:token/status" element={<JamaahStatus />} />
        <Route path="/mitra/daftar" element={<PpiuRegister />} />
        {/* Alamat lama tetap jalan */}
        <Route path="/mitra/masuk" element={<Navigate to="/masuk" replace />} />
        <Route path="/verifikator/masuk" element={<Navigate to="/masuk?peran=verifikator" replace />} />
        <Route path="*" element={<Landing />} />
      </Route>
      <Route element={<AppLayout role="ppiu" />}>
        <Route path="/mitra" element={<PpiuDashboard />} />
        <Route path="/mitra/grup/baru" element={<GroupNew />} />
        <Route path="/mitra/grup/:id" element={<GroupDetail />} />
        <Route path="/mitra/jamaah/:id" element={<PpiuPilgrimView />} />
      </Route>
      <Route element={<AppLayout role="verifier" />}>
        <Route path="/verifikator" element={<Verifier />} />
      </Route>
    </Routes>
  )
}
