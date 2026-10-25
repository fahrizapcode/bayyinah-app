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

let app
before(() => {
  app = createApp({ dbPath: ':memory:' }).app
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
  await request(app).post('/api/auth/login').send({ email: 'admin@alhijrah-wisata.co.id', password: 'wrong' }).expect(401)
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
  await request(app).post('/api/ppius/register').send({ name: 'Travel Baru', license: 'abc', city: 'Depok', picName: 'Budi', email: 'budi@contoh.id', phone: '081200000000' }).expect(400)
  const ok = await request(app).post('/api/ppius/register').send({ name: 'Travel Baru', license: '91299990001', city: 'Depok', picName: 'Budi', email: 'budi@contoh.id', phone: '081200000000' }).expect(201)
  assert.equal(ok.body.status, 'pending')
  const list = await request(app).get('/api/ppius?q=baru').expect(200)
  assert.equal(list.body.length, 0, 'pending agencies are not listed publicly')
})
