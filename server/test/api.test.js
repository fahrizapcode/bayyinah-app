import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import request from 'supertest'

process.env.DEMO_TODAY = '2026-10-25'
process.env.DEMO_MODE = 'true'
process.env.UPLOAD_DIR = path.join(os.tmpdir(), 'bayyinah-test-uploads')
// Selalu mode lokal: nilai kosong mencegah dotenv mengisi ulang dari server/.env
for (const k of ['RPC_URL', 'ANCHOR_PRIVATE_KEY', 'REGISTRY_ADDRESS']) process.env[k] = ''

const { createApp } = await import('../src/app.js')
const { verifyProof } = await import('../src/merkle.js')
const { seedDemo } = await import('./fixtures/seed-demo.js')

// Aplikasi dengan data contoh fiktif dari fixture (aplikasi aslinya mulai kosong)
function demoApp() {
  const created = createApp({ dbPath: ':memory:' })
  seedDemo(created.db)
  return created
}

let app
before(() => {
  app = demoApp().app
})

async function staffLogin(email) {
  const step1 = await request(app).post('/api/auth/login').send({ email, password: 'contoh-demo' }).expect(200)
  const step2 = await request(app).post('/api/auth/2fa').send({ challenge: step1.body.challenge, code: step1.body.demoCode }).expect(200)
  return step2.body.token
}

async function pilgrimLogin(code) {
  const otp = await request(app).post('/api/pilgrim/otp').send({ code }).expect(200)
  const s = await request(app).post('/api/pilgrim/session').send({ code, otp: otp.body.demoCode }).expect(200)
  return s.body.token
}

test('public agency list and badge page hide personal data', async () => {
  const list = await request(app).get('/api/ppius?q=hijrah').expect(200)
  assert.equal(list.body.length, 1)
  assert.equal(list.body[0].badge, 'verified')

  const page = await request(app).get('/api/ppius/barokah-mulia').expect(200)
  assert.equal(page.body.ppiu.badge, 'attention')
  assert.ok(page.body.history.length > 0)
  const text = JSON.stringify(page.body)
  assert.ok(!text.includes('DARMAN'), 'pilgrim names must not leak on the public page')
  assert.ok(!text.includes('081297760023'), 'phone numbers must not leak on the public page')
})

test('pilgrim OTP flow rejects a wrong code and accepts the right one', async () => {
  const otp = await request(app).post('/api/pilgrim/otp').send({ code: 'siti' }).expect(200)
  assert.match(otp.body.phone, /\*{4}/)
  const wrong = otp.body.demoCode === '000000' ? '111111' : '000000'
  await request(app).post('/api/pilgrim/session').send({ code: 'siti', otp: wrong }).expect(401)
  const ok = await request(app).post('/api/pilgrim/session').send({ code: 'siti', otp: otp.body.demoCode }).expect(200)
  const me = await request(app).get('/api/pilgrim/me').set('authorization', 'Bearer ' + ok.body.token).expect(200)
  assert.equal(me.body.pilgrim.name, 'Siti Aminah')
  assert.equal(me.body.pilgrim.proofs.ticket.status, 'verified')
  assert.match(me.body.pilgrim.phone, /\*{4}/)
})

test('staff routes require the right role', async () => {
  await request(app).get('/api/ppiu/overview').expect(401)
  const pilgrim = await pilgrimLogin('ahmad')
  await request(app).get('/api/verifier/queue').set('authorization', 'Bearer ' + pilgrim).expect(403)
  const wrong = await request(app).post('/api/auth/login').send({ email: 'admin@alhijrah-wisata.co.id', password: 'wrong' }).expect(401)
  // Pesan error dikirim dalam dua bahasa: `error` (Inggris) dan `errorId` (Indonesia)
  assert.equal(wrong.body.error, 'Email or password is incorrect')
  assert.equal(wrong.body.errorId, 'Email atau kata sandi salah')
  const invalid = await request(app).post('/api/ppius/register').send({ name: 'AB', email: 'x' }).expect(400)
  assert.match(invalid.body.errorId, /Nama minimal 3 karakter/)
})

test('upload → review → pilgrim sees verified → record is provable in a Merkle batch', async () => {
  const ppiu = await staffLogin('admin@alhijrah-wisata.co.id')
  const verifier = await staffLogin('verifikator@bayyinah.id')
  const auth = (t) => ['authorization', 'Bearer ' + t]

  // PPIU unggah kode booking untuk Laila (tiketnya sebelumnya ditolak)
  await request(app).post('/api/ppiu/groups/G-2701/proofs').set(...auth(ppiu))
    .field('type', 'ticket').field('pilgrimIds', JSON.stringify(['laila'])).field('ref', 'GX4P9L · GA 980 CGK–JED')
    .expect(200)

  const queue = await request(app).get('/api/verifier/queue').set(...auth(verifier)).expect(200)
  assert.ok(queue.body.some((q) => q.pilgrim.id === 'laila' && q.type === 'ticket'))

  const review = await request(app).post('/api/verifier/review').set(...auth(verifier)).send({ pilgrimId: 'laila', type: 'ticket', ok: true }).expect(200)
  assert.equal(review.body.status, 'verified')
  await request(app).post('/api/verifier/review').set(...auth(verifier)).send({ pilgrimId: 'laila', type: 'ticket', ok: true }).expect(409)

  // Bukti yang sudah terverifikasi tidak bisa diganti lagi oleh travel
  const replace = await request(app).post('/api/ppiu/groups/G-2701/proofs').set(...auth(ppiu))
    .field('type', 'ticket').field('pilgrimIds', JSON.stringify(['laila'])).field('ref', 'ZZZZZZ · GA 980 CGK–JED')
    .expect(409)
  assert.match(replace.body.error, /already verified/)

  const me = await request(app).get('/api/pilgrim/me').set(...auth(await pilgrimLogin('laila'))).expect(200)
  assert.equal(me.body.pilgrim.proofs.ticket.status, 'verified')
  assert.equal(me.body.pilgrim.proofs.ticket.hash, review.body.hash)

  const pendingRecord = await request(app).get('/api/records/' + review.body.hash).expect(200)
  assert.equal(pendingRecord.body.status, 'pending')
  assert.ok(!JSON.stringify(pendingRecord.body.payload).includes('LAILA'), 'record payload must be pseudonymous')

  const anchored = await request(app).post('/api/verifier/batches/anchor').set(...auth(verifier)).expect(200)
  assert.equal(anchored.body.batch.status, 'local')

  const rec = await request(app).get('/api/records/' + review.body.hash).expect(200)
  assert.equal(rec.body.status, 'local')
  assert.ok(verifyProof(rec.body.batch.root, review.body.hash, rec.body.proof), 'Merkle proof must verify against the batch root')

  const audit = await request(app).get('/api/verifier/audit').set(...auth(verifier)).expect(200)
  assert.equal(audit.body[0].pilgrimName, 'LAILA RAHMAWATI')
})

test('hotel proof needs a contract file; rejection reason reaches the pilgrim', async () => {
  const ppiu = await staffLogin('admin@alhijrah-wisata.co.id')
  const verifier = await staffLogin('verifikator@bayyinah.id')
  await request(app).post('/api/ppiu/groups/G-2701/proofs').set('authorization', 'Bearer ' + ppiu)
    .field('type', 'makkah').field('pilgrimIds', JSON.stringify(['zahra'])).field('ref', 'Hotel Dar Al Tawhid')
    .expect(400)
  await request(app).post('/api/ppiu/groups/G-2701/proofs').set('authorization', 'Bearer ' + ppiu)
    .field('type', 'makkah').field('pilgrimIds', JSON.stringify(['zahra'])).field('ref', JSON.stringify({ id: 'Hotel Dar Al Tawhid · 5 malam', en: 'Hotel Dar Al Tawhid · 5 nights' }))
    .attach('file', Buffer.from('%PDF-1.4 contract'), { filename: 'kontrak.pdf', contentType: 'application/pdf' })
    .expect(200)
  await request(app).post('/api/verifier/review').set('authorization', 'Bearer ' + verifier).send({ pilgrimId: 'zahra', type: 'makkah', ok: false, reasonIndex: 3 }).expect(200)
  const me = await request(app).get('/api/pilgrim/me').set('authorization', 'Bearer ' + (await pilgrimLogin('zahra'))).expect(200)
  assert.equal(me.body.pilgrim.proofs.makkah.status, 'rejected')
  assert.equal(me.body.pilgrim.proofs.makkah.reason.en, 'Contract QR is invalid or expired')
})

test('PPIU can create a group and cannot touch another agency', async () => {
  const ppiu = await staffLogin('admin@alhijrah-wisata.co.id')
  const created = await request(app).post('/api/ppiu/groups').set('authorization', 'Bearer ' + ppiu).send({
    name: 'Umrah Februari', depart: '2027-02-16', return: '2027-02-25', airline: 'Saudia', flight: 'SV 817 CGK–JED',
    hotelMakkah: 'Hotel Zamzam Ajyad', hotelMadinah: 'Hotel Nur Al Madinah', thresholds: { ticket: 60, hotel: 45 },
    members: [{ name: 'Rina Marlina', phone: '081245560912' }],
  }).expect(201)
  assert.equal(created.body.thresholds.visa, 10)
  const g = await request(app).get('/api/ppiu/groups/' + created.body.id).set('authorization', 'Bearer ' + ppiu).expect(200)
  assert.equal(g.body.members[0].proofs.ticket.status, 'waiting')
  await request(app).get('/api/ppiu/groups/G-B1120').set('authorization', 'Bearer ' + ppiu).expect(404)
})

test('agency registration validates the license number', async () => {
  const base = { name: 'Travel Baru', city: 'Depok', picName: 'Budi', email: 'budi@contoh.id', phone: '081200000000', password: 'rahasia-baru-1' }
  await request(app).post('/api/ppius/register').send({ ...base, license: 'abc' }).expect(400)
  await request(app).post('/api/ppius/register').send({ ...base, license: '91299990001', password: 'pendek' }).expect(400)
  const ok = await request(app).post('/api/ppius/register').send({ ...base, license: '91299990001' }).expect(201)
  assert.equal(ok.body.status, 'pending')
  assert.match(ok.body.totp.uri, /^otpauth:\/\/totp\//)
  const list = await request(app).get('/api/ppius?q=baru').expect(200)
  assert.equal(list.body.length, 0, 'pending agencies are not listed publicly')
})

test('a fresh install starts empty; a registered agency signs in only after a verifier approves it', async () => {
  const { createStaffUser } = await import('../src/services.js')
  const { app: fresh, db } = createApp({ dbPath: ':memory:' })
  assert.deepEqual((await request(fresh).get('/api/ppius').expect(200)).body, [], 'no sample agencies in a fresh install')

  createStaffUser(db, { role: 'verifier', email: 'v@bayyinah.test', password: 'kata-sandi-v', displayName: 'Verifikator Uji' })
  const reg = await request(fresh).post('/api/ppius/register').send({
    name: 'Amanah Safar', license: '91277770001', city: 'Depok', picName: 'Rani', email: 'rani@amanah.test', phone: '081211110000', password: 'kata-sandi-p', since: 2015,
  }).expect(201)
  await request(fresh).post('/api/auth/login').send({ email: 'rani@amanah.test', password: 'kata-sandi-p' }).expect(403)

  const login = async (email, password) => {
    const s1 = await request(fresh).post('/api/auth/login').send({ email, password }).expect(200)
    return (await request(fresh).post('/api/auth/2fa').send({ challenge: s1.body.challenge, code: s1.body.demoCode }).expect(200)).body.token
  }
  const verifier = await login('v@bayyinah.test', 'kata-sandi-v')
  const pending = await request(fresh).get('/api/verifier/registrations').set('authorization', 'Bearer ' + verifier).expect(200)
  assert.equal(pending.body.length, 1)
  await request(fresh).post('/api/verifier/registrations/' + reg.body.id).set('authorization', 'Bearer ' + verifier).send({ approve: true }).expect(200)
  await request(fresh).post('/api/verifier/registrations/' + reg.body.id).set('authorization', 'Bearer ' + verifier).send({ approve: true }).expect(409)

  const ppiuToken = await login('rani@amanah.test', 'kata-sandi-p')
  const overview = await request(fresh).get('/api/ppiu/overview').set('authorization', 'Bearer ' + ppiuToken).expect(200)
  assert.equal(overview.body.ppiu.badge, 'new')
  assert.equal(overview.body.ppiu.groupsDone, 0)
  assert.equal(overview.body.ppiu.pilgrimsVerified, 0)
  const page = await request(fresh).get('/api/ppius/' + reg.body.id).expect(200)
  assert.equal(page.body.ppiu.since, 2015)
  assert.equal(page.body.history.length, 1, 'approval starts the badge history')
})

test('agency stats are counted from groups and proofs, not typed in', async () => {
  // Al-Hijrah: grup Oktober sudah pulang (1 grup selesai); jamaah dengan keempat bukti terverifikasi dihitung satu kali
  const { db } = demoApp()
  const expectedVerified = db.prepare(`SELECT COUNT(*) AS n FROM pilgrims p JOIN groups g ON g.id = p.group_id
    WHERE g.ppiu_id = 'al-hijrah' AND NOT EXISTS (SELECT 1 FROM proofs pr WHERE pr.pilgrim_id = p.id AND pr.status != 'verified')`).get().n
  const page = await request(app).get('/api/ppius/al-hijrah').expect(200)
  assert.equal(page.body.ppiu.groupsDone, 1)
  assert.equal(page.body.ppiu.pilgrimsVerified, expectedVerified)
  assert.ok(page.body.groups.every((g) => !g.completed), 'the public page lists only groups that have not returned')
})

test('a batch left pending by an interrupted process is released and re-anchored', async () => {
  const { anchorPending } = await import('../src/anchor.js')
  const { db } = demoApp()
  const quiet = { info() {}, error() {} }
  await anchorPending(db, quiet)

  // Tiru proses yang mati setelah membuat batch tapi sebelum menulisnya
  const hashes = db.prepare('SELECT hash FROM records LIMIT 3').all().map((r) => r.hash)
  const stuckId = Number(db.prepare("INSERT INTO batches (root, record_count, status, created_at) VALUES ('0xdead', 3, 'pending', '2026-10-25T10:00')").run().lastInsertRowid)
  hashes.forEach((h, i) => db.prepare('UPDATE records SET batch_id = ?, leaf_index = ? WHERE hash = ?').run(stuckId, i, h))

  const result = await anchorPending(db, quiet)
  assert.equal(db.prepare('SELECT status FROM batches WHERE id = ?').get(stuckId).status, 'failed')
  assert.equal(result.batch.count, 3)
  assert.equal(result.batch.status, 'local')
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM records WHERE batch_id = ?').get(result.batch.id).n, 3)
})

/* ---------- Setoran, laporan jamaah, file bukti, peringatan terlambat ---------- */

const { checkDeadlines, uploadProof } = await import('../src/services.js')

// Aplikasi terpisah supaya tes yang mengubah data tidak saling memengaruhi
async function freshApp() {
  const created = demoApp()
  const login = async (email) => {
    const a = await request(created.app).post('/api/auth/login').send({ email, password: 'contoh-demo' }).expect(200)
    const b = await request(created.app).post('/api/auth/2fa').send({ challenge: a.body.challenge, code: a.body.demoCode }).expect(200)
    return 'Bearer ' + b.body.token
  }
  const pilgrim = async (code) => {
    const otp = await request(created.app).post('/api/pilgrim/otp').send({ code }).expect(200)
    const s = await request(created.app).post('/api/pilgrim/session').send({ code, otp: otp.body.demoCode }).expect(200)
    return 'Bearer ' + s.body.token
  }
  return { ...created, ppiu: await login('admin@alhijrah-wisata.co.id'), verifier: await login('verifikator@bayyinah.id'), pilgrim }
}

test('group keeps its package price and nights; deposits need a receipt and add up to the price', async () => {
  const { app: a, db, ppiu, pilgrim } = await freshApp()
  const g = await request(a).post('/api/ppiu/groups').set('authorization', ppiu).send({
    name: 'Umrah Maret', depart: '2027-03-10', return: '2027-03-19', airline: 'Saudia', flight: 'SV 817',
    hotelMakkah: 'Hotel A', hotelMadinah: 'Hotel B', price: 30000000, nights: { makkah: 6, madinah: 3 },
    thresholds: { ticket: 60, hotel: 45 }, members: [{ name: 'Rina Marlina', phone: '081245560912' }],
  }).expect(201)
  assert.equal(g.body.price, 30000000)
  assert.deepEqual(g.body.nights, { makkah: 6, madinah: 3 })

  const detail = await request(a).get('/api/ppiu/groups/' + g.body.id).set('authorization', ppiu).expect(200)
  const rina = detail.body.members[0]
  const url = `/api/ppiu/pilgrims/${rina.id}/deposits`
  const receipt = () => [Buffer.from('%PDF-1.4 receipt'), { filename: 'transfer.pdf', contentType: 'application/pdf' }]

  await request(a).post(url).set('authorization', ppiu).field('amount', '5000000').field('paidOn', '2026-10-20').expect(400)
  await request(a).post(url).set('authorization', ppiu).field('amount', '5000000').field('paidOn', '2026-12-31').attach('file', ...receipt()).expect(400)
  await request(a).post(url).set('authorization', ppiu).field('amount', '40000000').field('paidOn', '2026-10-20').attach('file', ...receipt()).expect(400)
  const dep = await request(a).post(url).set('authorization', ppiu).field('amount', '5000000').field('paidOn', '2026-10-20').attach('file', ...receipt()).expect(201)
  assert.equal(dep.body.paid, 5000000)
  assert.equal(db.prepare("SELECT kind FROM records WHERE hash = ?").get(dep.body.hash).kind, 'deposit')

  const me = await request(a).get('/api/pilgrim/me').set('authorization', await pilgrim(rina.token)).expect(200)
  assert.equal(me.body.pilgrim.paid, 5000000)
  assert.equal(me.body.group.price, 30000000)
  assert.equal(me.body.pilgrim.deposits.length, 1)
  assert.ok(db.prepare('SELECT message FROM outbox').all().some((o) => o.message.includes('Rp5.000.000')))

  // PPIU lain tidak bisa mencatat setoran untuk jamaah travel ini
  await request(a).post('/api/ppiu/pilgrims/darman/deposits').set('authorization', ppiu).field('amount', '1000').field('paidOn', '2026-10-20').attach('file', ...receipt()).expect(404)
})

test('pilgrim reports reach the verifier console and can be resolved once', async () => {
  const { app: a, db, ppiu, verifier, pilgrim } = await freshApp()
  await request(a).post('/api/pilgrim/me/reports').set('authorization', await pilgrim('siti')).send({ part: 'ticket', text: 'Nama di tiket salah eja' }).expect(201)
  await request(a).get('/api/verifier/reports').set('authorization', ppiu).expect(403)

  const list = await request(a).get('/api/verifier/reports').set('authorization', verifier).expect(200)
  const rep = list.body.find((r) => r.text === 'Nama di tiket salah eja')
  assert.equal(rep.status, 'open')
  assert.equal(rep.ppiuName.length > 0, true)

  await request(a).post('/api/verifier/reports/' + rep.id).set('authorization', verifier).send({ status: 'resolved' }).expect(200)
  await request(a).post('/api/verifier/reports/' + rep.id).set('authorization', verifier).send({ status: 'dismissed' }).expect(409)
  const after = await request(a).get('/api/verifier/reports').set('authorization', verifier).expect(200)
  assert.equal(after.body.find((r) => r.id === rep.id).status, 'resolved')
  assert.ok(db.prepare('SELECT message FROM outbox').all().some((o) => o.message.includes('ditindaklanjuti')))
})

test('verifier can open an uploaded proof file and every opening is logged', async () => {
  const { app: a, db, ppiu, verifier } = await freshApp()
  const content = '%PDF-1.4 hotel contract ' + Date.now()
  await request(a).post('/api/ppiu/groups/G-2701/proofs').set('authorization', ppiu)
    .field('type', 'madinah').field('pilgrimIds', JSON.stringify(['zahra'])).field('ref', JSON.stringify({ id: 'Hotel · 3 malam', en: 'Hotel · 3 nights' }))
    .attach('file', Buffer.from(content), { filename: 'kontrak-madinah.pdf', contentType: 'application/pdf' })
    .expect(200)

  const url = '/api/verifier/proofs/zahra/madinah/file'
  await request(a).get(url).set('authorization', ppiu).expect(403)
  const file = await request(a).get(url).set('authorization', verifier).buffer(true).parse((res, cb) => {
    const chunks = []
    res.on('data', (c) => chunks.push(c))
    res.on('end', () => cb(null, Buffer.concat(chunks)))
  }).expect(200)
  assert.equal(file.headers['content-type'], 'application/pdf')
  assert.equal(file.body.toString(), content)

  const log = db.prepare('SELECT * FROM file_access').all()
  assert.equal(log.length, 1)
  assert.equal(log[0].pilgrim_id, 'zahra')
  assert.equal(log[0].role, 'verifier')

  // Bukti tanpa file (tiket) tidak punya file untuk dibuka
  await request(a).get('/api/verifier/proofs/siti/ticket/file').set('authorization', verifier).expect(404)
})

test('overdue proofs are warned once on WhatsApp and recorded as late', async () => {
  const { db } = await freshApp()
  const first = checkDeadlines(db)
  assert.ok(first.warned > 0, 'the demo data has overdue proofs')
  const late = db.prepare("SELECT * FROM events WHERE status = 'late'").all()
  assert.equal(late.length, first.warned)
  for (const e of late) assert.ok(db.prepare('SELECT 1 FROM records WHERE hash = ?').get(e.record_hash), 'late status must be recorded for the chain')
  assert.ok(db.prepare('SELECT message FROM outbox').all().some((o) => o.message.startsWith('Peringatan Bayyinah')))

  // Tidak diperingatkan dua kali untuk bukti yang sama
  assert.equal(checkDeadlines(db).warned, 0)

  // Unggah ulang mengosongkan tanda peringatan; kalau ditolak lagi setelah batas lewat, diperingatkan lagi
  const e = late[0]
  uploadProof(db, 'barokah-mulia', 'G-B1120', { type: e.type, pilgrimIds: [e.pilgrim_id], ref: 'Kontrak baru', file: null })
  assert.equal(db.prepare('SELECT late_notified_at FROM proofs WHERE pilgrim_id = ? AND type = ?').get(e.pilgrim_id, e.type).late_notified_at, null)
  assert.equal(checkDeadlines(db).warned, 0, 'a proof being checked is not late')
  db.prepare("UPDATE proofs SET status = 'rejected' WHERE pilgrim_id = ? AND type = ?").run(e.pilgrim_id, e.type)
  assert.equal(checkDeadlines(db).warned, 1)
})

test('a configured but unreachable chain is reported, not a server error, and records stay pending', async () => {
  const { config } = await import('../src/config.js')
  const { anchorPending } = await import('../src/anchor.js')
  const { createRecord } = await import('../src/records.js')
  const quiet = { info() {}, warn() {}, error() {} }
  const f = await freshApp()

  // Satu batch yang sudah di chain (diatur langsung), lalu satu catatan baru yang menunggu
  await anchorPending(f.db, quiet)
  const anchoredHash = f.db.prepare('SELECT hash FROM records LIMIT 1').get().hash
  f.db.prepare("UPDATE batches SET status = 'anchored', chain_id = 31337, chain_batch_id = 1").run()
  createRecord(f.db, 'test', { note: 'waiting for the chain' }, '2026-10-25T12:00')

  const saved = { ...config.chain }
  // Port 1 menolak koneksi, seperti Hardhat yang belum dijalankan.
  // Kunci privat ini adalah akun #0 bawaan Hardhat yang publik, bukan rahasia.
  Object.assign(config.chain, {
    rpcUrl: 'http://127.0.0.1:1',
    privateKey: '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
    registryAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  })
  try {
    const health = await request(f.app).get('/api/health').expect(200)
    assert.equal(health.body.chain.mode, 'unreachable')
    assert.ok(!JSON.stringify(health.body).includes('127.0.0.1'), 'RPC URL is not exposed')

    const batches = await request(f.app).get('/api/verifier/batches').set('Authorization', f.verifier).expect(200)
    assert.equal(batches.body.chain.mode, 'unreachable')
    assert.equal(batches.body.pending, 1)

    const result = await anchorPending(f.db, quiet)
    assert.equal(result.skipped, 'chain unreachable')
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM batches WHERE status = 'failed'").get().n, 0)
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM records WHERE batch_id IS NULL').get().n, 1)

    // Cek keaslian tetap jalan: cocok dengan Merkle root, kontraknya saja yang belum bisa dicek
    const rec = await request(f.app).get('/api/records/' + anchoredHash).expect(200)
    assert.equal(rec.body.status, 'anchored')
    assert.equal(rec.body.matchesRoot, true)
    assert.equal(rec.body.onChain, null)
    assert.equal(rec.body.chain.mode, 'unreachable')
  } finally {
    Object.assign(config.chain, saved)
  }
})

/* ---------- Aturan lencana: tanggal mundur dan grup selesai ---------- */

test('a new group cannot depart before today', async () => {
  const { app: a, ppiu } = await freshApp()
  const group = (depart, ret) => ({
    name: 'Umrah Uji', depart, return: ret, airline: 'Saudia', hotelMakkah: 'Hotel A', hotelMadinah: 'Hotel B',
    thresholds: { ticket: 45, hotel: 30 }, members: [{ name: 'Rina Marlina', phone: '081245560912' }],
  })
  const past = await request(a).post('/api/ppiu/groups').set('authorization', ppiu).send(group('2026-10-01', '2026-10-10')).expect(400)
  assert.match(past.body.errorId, /Tanggal berangkat tidak boleh sebelum hari ini/)
  await request(a).post('/api/ppiu/groups').set('authorization', ppiu).send(group('2026-10-25', '2026-11-03')).expect(201)
})

test('only a finished group with every proof verified counts, even with no active group left', async () => {
  const { registerPpiu, reviewRegistration, createGroup } = await import('../src/services.js')
  const { recomputeBadge, getPpiu } = await import('../src/domain.js')
  const { db } = createApp({ dbPath: ':memory:' })
  const { id } = registerPpiu(db, {
    name: 'Safar Bersih', license: '91288880001', city: 'Bogor', picName: 'Dina', email: 'dina@safar.test', phone: '081233330000', password: 'kata-sandi-d',
  })
  reviewRegistration(db, id, true)
  // Data lama: grup yang sudah pulang (dibuat langsung, tanpa lewat validasi form)
  const g = createGroup(db, id, {
    name: 'Umrah September', depart: '2026-09-01', return: '2026-09-10', airline: 'Saudia', hotelMakkah: 'Hotel A', hotelMadinah: 'Hotel B',
    price: 0, nights: { makkah: 5, madinah: 3 }, thresholds: { ticket: 45, hotel: 30 }, members: [{ name: 'Dodi', phone: '081200001111' }],
  })

  assert.equal(recomputeBadge(db, id), 'new', 'a finished group with missing proofs does not raise the badge')
  assert.equal(getPpiu(db, id).groupsDone, 0)

  db.prepare("UPDATE proofs SET status = 'verified' WHERE pilgrim_id IN (SELECT id FROM pilgrims WHERE group_id = ?)").run(g.id)
  assert.equal(recomputeBadge(db, id), 'verified', 'no active group left, but the clean finished group still counts')
  assert.equal(getPpiu(db, id).groupsDone, 1)
})

test('verifier can preview exactly which records the next batch will hold', async () => {
  const { app: a, db, verifier } = await freshApp()
  const pending = db.prepare('SELECT COUNT(*) AS n FROM records WHERE batch_id IS NULL').get().n
  const res = await request(a).get('/api/verifier/batches/pending').set('authorization', verifier).expect(200)
  assert.equal(res.body.records.length, pending)
  assert.ok(res.body.records.every((r) => r.hash && r.kind && r.payload))
  const badge = res.body.records.find((r) => r.kind === 'badge')
  if (badge) assert.ok(badge.ppiuName, 'badge records name the agency')
  await request(a).get('/api/verifier/batches/pending').expect(401)
})

test('a group with every proof verified makes the agency verified before it departs', async () => {
  const { registerPpiu, reviewRegistration, createGroup } = await import('../src/services.js')
  const { recomputeBadge, getPpiu } = await import('../src/domain.js')
  const { db } = createApp({ dbPath: ':memory:' })
  const { id } = registerPpiu(db, {
    name: 'Safar Awal', license: '91288880002', city: 'Depok', picName: 'Eka', email: 'eka@safar.test', phone: '081233330001', password: 'kata-sandi-e',
  })
  reviewRegistration(db, id, true)
  const g = createGroup(db, id, {
    name: 'Umrah Mei', depart: '2027-05-01', return: '2027-05-10', airline: 'Saudia', hotelMakkah: 'Hotel A', hotelMadinah: 'Hotel B',
    price: 0, nights: { makkah: 5, madinah: 3 }, thresholds: { ticket: 45, hotel: 30 }, members: [{ name: 'Eko', phone: '081200002222' }],
  })
  assert.equal(getPpiu(db, id).badge, 'new', 'proofs still missing')
  db.prepare("UPDATE proofs SET status = 'verified' WHERE pilgrim_id IN (SELECT id FROM pilgrims WHERE group_id = ?)").run(g.id)
  assert.equal(recomputeBadge(db, id), 'verified', 'no need to wait for departure or return')
})

test('creating a group that is already past a proof deadline lowers the badge at once', async () => {
  const { registerPpiu, reviewRegistration, createGroup } = await import('../src/services.js')
  const { getPpiu } = await import('../src/domain.js')
  const { localDate } = await import('../src/config.js')
  const { db } = createApp({ dbPath: ':memory:' })
  const { id } = registerPpiu(db, {
    name: 'Safar Mepet', license: '91288880003', city: 'Bekasi', picName: 'Fia', email: 'fia@safar.test', phone: '081233330002', password: 'kata-sandi-f',
  })
  reviewRegistration(db, id, true)
  const depart = localDate(new Date(Date.now() + 7 * 864e5))
  const ret = localDate(new Date(Date.now() + 16 * 864e5))
  createGroup(db, id, {
    name: 'Umrah Dekat', depart, return: ret, airline: 'Saudia', hotelMakkah: 'Hotel A', hotelMadinah: 'Hotel B',
    price: 0, nights: { makkah: 5, madinah: 3 }, thresholds: { ticket: 60, hotel: 45 }, members: [{ name: 'Fajar', phone: '081200003333' }],
  })
  assert.equal(getPpiu(db, id).badge, 'attention')
})

test('timestamps follow Jakarta time, not the server clock', async () => {
  const { localDate } = await import('../src/config.js')
  // 20:00 UTC is already the next day in WIB
  assert.equal(localDate(new Date('2026-12-14T20:00:00Z')), '2026-12-15')
})

test('verifier revokes a badge with a reason; it stays revoked and is queued for setBadge', async () => {
  const { app: a, db, ppiu, verifier } = await freshApp()
  const { recomputeBadge } = await import('../src/domain.js')
  const id = db.prepare("SELECT id FROM ppius WHERE status = 'active' LIMIT 1").get().id
  await request(a).post(`/api/verifier/ppius/${id}/revoke`).set('authorization', ppiu).send({ reason: 'fake_proof' }).expect(403)
  await request(a).post(`/api/verifier/ppius/${id}/revoke`).set('authorization', verifier).send({ reason: 'other' }).expect(400)

  const res = await request(a).post(`/api/verifier/ppius/${id}/revoke`).set('authorization', verifier)
    .send({ reason: 'fake_proof', detail: 'Tiket G-1 tidak ada di sistem maskapai' }).expect(200)
  assert.equal(res.body.badge, 'revoked')
  const pub = await request(a).get('/api/ppius/' + id).expect(200)
  assert.equal(pub.body.ppiu.badge, 'revoked')
  assert.match(pub.body.history[0].note.id, /Bukti terbukti palsu\. Tiket G-1/)
  assert.equal(db.prepare("SELECT chain_status FROM badge_events WHERE record_hash = ?").get(res.body.hash).chain_status, 'pending')

  assert.equal(recomputeBadge(db, id), 'revoked', 'automatic rules never lift a revoked badge')
  const again = await request(a).post(`/api/verifier/ppius/${id}/revoke`).set('authorization', verifier).send({ reason: 'no_booking' }).expect(409)
  assert.equal(again.body.errorId, 'Lencana travel ini sudah dicabut')
})

test('batch overview shows the automatic anchoring schedule', async () => {
  const { app: a, db, verifier } = await freshApp()
  const { startAutoAnchor } = await import('../src/anchor.js')
  const before = await request(a).get('/api/verifier/batches').set('authorization', verifier).expect(200)
  assert.ok('auto' in before.body)
  const quiet = { warn() {}, error() {}, info() {}, log() {} }
  const realSetInterval = global.setInterval
  global.setInterval = () => 0 // jangan biarkan timer menahan proses tes
  try {
    await startAutoAnchor(db, 60, quiet)
  } finally {
    global.setInterval = realSetInterval
  }
  const res = await request(a).get('/api/verifier/batches').set('authorization', verifier).expect(200)
  assert.equal(res.body.auto.everyMinutes, 60)
  const gap = Date.parse(res.body.auto.nextRunAt) - Date.parse(res.body.auto.lastRunAt)
  assert.ok(Math.abs(gap - 60 * 60_000) < 1000)
  assert.equal(res.body.pending, 0, 'the first automatic run anchored the pending records')
})

test('badge page compares the app badge with the one stored in the contract', async () => {
  const { compareChainBadge } = await import('../src/domain.js')
  assert.equal(compareChainBadge('verified', 2, 0), 'match')
  assert.equal(compareChainBadge('verified', 3, 0), 'mismatch', 'changed in the database without going on-chain')
  assert.equal(compareChainBadge('attention', 2, 1), 'pending', 'a newer badge is still waiting for setBadge')
  assert.equal(compareChainBadge('new', 0, 0), 'mismatch', 'never written on-chain and nothing queued')

  const { app: a, db } = await freshApp()
  const id = db.prepare("SELECT id FROM ppius WHERE status = 'active' LIMIT 1").get().id
  const res = await request(a).get(`/api/ppius/${id}/chain-badge`).expect(200)
  assert.equal(res.body.state, 'local', 'tests run without a chain')
  assert.match(res.body.key, /^0x[0-9a-f]{64}$/)
  await request(a).get('/api/ppius/tidak-ada/chain-badge').expect(404)
})
