# Bayyinah

Verifikasi bukti pemesanan umrah per jamaah. Bayyinah mengecek tiket, hotel Makkah, hotel Madinah, dan visa setiap jamaah ke sumber aslinya, mencatat setiap perubahan status sebagai hash di blockchain **Base**, dan menampilkannya ke jamaah dan keluarga. Bayyinah tidak pernah memegang dana jamaah.

```
.
├── src/         Frontend (React + Vite), bahasa Indonesia & Inggris
├── server/      Backend API (Node + Express + SQLite bawaan Node)
├── contracts/   Smart contract BayyinahRegistry (Solidity + Hardhat)
└── public/      Gambar dan logo
```

## Kebutuhan

- Node.js **22.13 atau lebih baru** (backend memakai `node:sqlite` bawaan Node)
- npm

## 1. Menjalankan secara lokal (tanpa blockchain)

Cara tercepat untuk mencoba semua alur.

```bash
npm run setup
```

```bash
cp server/.env.example server/.env
```

Di `server/.env`, kosongkan `RPC_URL`, `ANCHOR_PRIVATE_KEY`, dan `REGISTRY_ADDRESS`. Server lalu berjalan dalam **mode lokal**: batch Merkle tetap dibuat dan bisa dicek, tapi tidak dikirim ke chain.

```bash
npm run dev
```

Buka http://localhost:5173. Perintah ini menjalankan API di port 4000 dan web di port 5173 sekaligus. Database SQLite dibuat otomatis di `server/data/` dan **mulai kosong**: tidak ada travel, jamaah, atau akun contoh. Semua data berasal dari input di aplikasi.

**Akun verifikator pertama** dibuat lewat terminal:

```bash
npm --prefix server run add-verifier -- email@anda.id kata-sandi-anda "Nama Verifikator"
```

Perintah ini mencetak kunci 2FA untuk aplikasi autentikator. Selama `DEMO_MODE=true`, kode 2FA dan OTP juga terisi otomatis saat masuk.

**Alur memakai aplikasi:**

| Langkah | Siapa | Di mana |
|---|---|---|
| 1. Daftarkan travel, buat kata sandi, pindai QR 2FA | PPIU | `/mitra/daftar` |
| 2. Cocokkan nomor izin, lalu **Setujui** di panel Pendaftaran travel | Verifikator | `/verifikator` |
| 3. Masuk, buat grup dan daftar jamaah, unggah bukti | PPIU | `/mitra/masuk` |
| 4. Cek bukti ke sumbernya, setujui atau tolak | Verifikator | `/verifikator` |
| 5. Masuk dengan kode `BYN-…` dari halaman grup | Jamaah | `/cek` |

Tanggal "hari ini", status grup selesai (tanggal pulang sudah lewat), jumlah grup selesai, dan jumlah jamaah terverifikasi semuanya dihitung dari tanggal asli dan isi database.

Untuk menghapus data (grup, jamaah, bukti, batch, riwayat lencana, file unggahan) tapi **tetap menyimpan akun** dan travel yang punya akun:

```bash
npm --prefix server run clear-data
```

Untuk mengosongkan database sepenuhnya, termasuk akun. Hentikan `npm run dev` dulu:

```bash
npm --prefix server run reset
```

Data contoh fiktif masih ada, tapi hanya dipakai tes otomatis (`server/test/fixtures/`).

## 2. Menjalankan dengan blockchain lokal (Hardhat)

Mensimulasikan blockchain di komputer sendiri. Tidak perlu dompet atau ETH.

**Terminal 1**, jalankan node Hardhat dan biarkan tetap terbuka:

```bash
npm --prefix contracts run node
```

**Terminal 2**, deploy kontrak:

```bash
npm --prefix contracts run deploy:local
```

Salin alamat `BayyinahRegistry deployed to: 0x...` ke `server/.env`:

```env
RPC_URL=http://127.0.0.1:8545
# Akun #0 bawaan Hardhat (publik, hanya untuk node lokal)
ANCHOR_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
REGISTRY_ADDRESS=0x...
```

Lalu kosongkan database, buat akun verifikator, dan jalankan aplikasi:

```bash
npm --prefix server run reset
```

```bash
npm --prefix server run add-verifier -- email@anda.id kata-sandi-anda "Nama Verifikator"
```

```bash
npm run dev
```

Saat start, log API menampilkan `Chain: Hardhat (local)`. Catatan pertama (persetujuan travel) ikut batch berikutnya. Di konsol verifikator ada panel **Batch on-chain** dengan tombol **Tulis batch sekarang**. Di halaman status jamaah, tombol **Cek keaslian** memverifikasi catatan langsung ke kontrak.

> Setiap kali node Hardhat di-restart, chain-nya kosong lagi. Deploy ulang kontrak, perbarui `REGISTRY_ADDRESS`, lalu reset database.

## 3. Deploy ke Base Sepolia (testnet)

1. **Siapkan dompet khusus** untuk Bayyinah (misalnya dari MetaMask), lalu ekspor private key-nya. Jangan pakai dompet pribadi.
2. **Isi ETH testnet Base Sepolia** dari faucet, misalnya lewat halaman *Network Faucets* di [docs Base](https://docs.base.org). Biaya deploy dan menulis batch di testnet sangat kecil.
3. **Isi konfigurasi kontrak:**

   ```bash
   cp contracts/.env.example contracts/.env
   ```

   Isi `DEPLOYER_PRIVATE_KEY`. Opsional: isi `ETHERSCAN_API_KEY` (API key Etherscan V2, satu key untuk semua chain) supaya kode kontrak otomatis terverifikasi di Basescan.

4. **Deploy:**

   ```bash
   npm --prefix contracts run deploy:base-sepolia
   ```

5. **Sambungkan backend.** Di `server/.env`:

   ```env
   RPC_URL=https://sepolia.base.org
   ANCHOR_PRIVATE_KEY=0x...   # kunci dompet yang punya ANCHOR_ROLE (default: deployer)
   REGISTRY_ADDRESS=0x...     # alamat dari langkah 4
   ```

6. Reset database dan jalankan `npm run dev`. Tautan transaksi di konsol verifikator dan di riwayat lencana akan membuka `sepolia.basescan.org`.

Untuk **Base (mainnet)**, langkahnya sama dengan `npm --prefix contracts run deploy:base` dan `RPC_URL=https://mainnet.base.org`. Pakai dompet terpisah untuk admin (`ADMIN_ADDRESS`) dan untuk backend penulis batch (`ANCHOR_ADDRESS`), supaya kunci di server tidak bisa mengubah peran.

## 4. Memakai server wallet Privy (opsional)

Sebagai pengganti `ANCHOR_PRIVATE_KEY`, transaksi bisa ditandatangani oleh **server wallet [Privy](https://privy.io)**. Private key-nya dipegang Privy, jadi tidak ada kunci di `server/.env`. Server meminta Privy menandatangani (`eth_signTransaction`), memeriksa bahwa yang ditandatangani persis transaksi yang diminta, lalu mengirimnya sendiri lewat `RPC_URL`. Karena itu cara ini jalan di Base, Base Sepolia, maupun Hardhat lokal.

1. **Buat app di [dashboard.privy.io](https://dashboard.privy.io)**, lalu ambil **App ID** dan **App secret** dari *App settings → Basics*. Paket gratis Privy cukup untuk demo; cek batasnya di [privy.io/pricing](https://privy.io/pricing).
2. **Isi `server/.env`:**

   ```env
   PRIVY_APP_ID=...
   PRIVY_APP_SECRET=...
   ```

3. **Buat server wallet:**

   ```bash
   npm --prefix server run privy-wallet
   ```

   Salin `PRIVY_WALLET_ID=...` yang tercetak ke `server/.env`. `ANCHOR_PRIVATE_KEY` boleh dikosongkan; bila `PRIVY_WALLET_ID` diisi, Privy yang dipakai.

4. **Deploy kontrak dengan wallet Privy sebagai penulis batch.** Isi `ANCHOR_ADDRESS` di `contracts/.env` dengan alamat yang dicetak di langkah 3, lalu deploy seperti biasa (`deploy:local` atau `deploy:base-sepolia`). Deployer tetap memakai dompet sendiri; Privy hanya dipakai backend untuk menulis batch dan lencana.

5. **Isi saldo ETH untuk gas** ke alamat wallet Privy:
   - Hardhat lokal: `npm --prefix server run fund-local` (mengirim 10 ETH dari akun #0 Hardhat; menolak jaringan selain Hardhat).
   - Base Sepolia: kirim ETH testnet dari faucet ke alamat itu.

6. Jalankan `npm run dev`. Log API menampilkan `Anchorer: 0x... via Privy server wallet`, saldonya, dan peringatan bila wallet belum punya ETH atau belum diberi `ANCHOR_ROLE` di kontrak.

> Demo dengan Privy butuh internet untuk menandatangani. Bila Privy tidak bisa dihubungi atau kredensialnya salah, catatan tetap menunggu dan konsol verifikator menampilkan kode errornya (misalnya `PRIVY_401`), tanpa menghentikan aplikasi.

## 5. Online: frontend di Vercel, backend di Railway

- **Frontend (Vercel):** `vercel.json` meneruskan `/api/*` ke backend Railway, jadi browser hanya bicara dengan satu domain dan CORS tidak perlu diatur. Deploy dengan `npx vercel deploy --prod`; `.vercelignore` memastikan backend, kontrak, dan `.env` tidak ikut terunggah.
- **Backend (Railway):** dibangun dari root repo dengan `server/Dockerfile` (Node 22, karena `node:sqlite`). Atur variabel `RAILWAY_DOCKERFILE_PATH=server/Dockerfile` di service-nya. Database dan file bukti disimpan di volume yang dipasang di `/data`.
- **Variabel backend:** `JWT_SECRET` dan `PSEUDONYM_SALT` (acak, jangan pakai nilai lokal), `RPC_URL`, `REGISTRY_ADDRESS`, `PRIVY_APP_ID`, `PRIVY_APP_SECRET`, `PRIVY_WALLET_ID`, dan `DEMO_MODE=true` selama belum ada WhatsApp sungguhan.
- **Akun verifikator pertama:** isi `SEED_VERIFIER_EMAIL`, `SEED_VERIFIER_PASSWORD`, dan `SEED_VERIFIER_NAME`. Server membuatnya sekali saat start dan melewatinya bila email itu sudah ada. Cara ini dipakai karena hosting tanpa akses shell tidak bisa menjalankan `add-verifier`.
- **Kalau ganti domain backend:** ubah tujuan rewrite `/api/:path*` di `vercel.json`, lalu deploy ulang frontend.

## Cara kerja on-chain

1. Setiap perubahan status bukti (diunggah, terverifikasi, ditolak) dan setiap perubahan lencana PPIU menjadi satu **catatan**. Catatan berisi ID samaran jamaah (HMAC dengan salt rahasia), ID grup, jenis bukti, status, dan hash SHA-256 file bukti. Nama, nomor paspor, dan nomor HP **tidak pernah** masuk ke catatan.
2. Hash catatan (`keccak256`) dikumpulkan setiap `ANCHOR_INTERVAL_MINUTES` (default 60 menit) menjadi satu **Merkle root**, lalu ditulis ke `BayyinahRegistry.anchorBatch()` dalam **satu transaksi**. Biaya per jamaah jadi nyaris nol.
3. Perubahan lencana PPIU juga dikirim ke `setBadge()`, sehingga riwayatnya (termasuk pencabutan) tersimpan sebagai event.
4. Siapa pun bisa memanggil `verifyRecord(batchId, recordHash, proof)` di kontrak untuk membuktikan bahwa sebuah catatan memang ada di batch itu. Endpoint `GET /api/records/:hash` memberikan bukti Merkle-nya.

Kontrak: [contracts/contracts/BayyinahRegistry.sol](contracts/contracts/BayyinahRegistry.sol) · Penulis batch: [server/src/anchor.js](server/src/anchor.js) · Pohon Merkle: [server/src/merkle.js](server/src/merkle.js)

## API

| Metode & path | Akses | Fungsi |
|---|---|---|
| `GET /api/health` | publik | Status server dan mode chain |
| `GET /api/ppius` | publik | Daftar travel aktif dan lencananya |
| `GET /api/ppius/:id` | publik | Halaman lencana: grup aktif (tanpa data pribadi) dan riwayat lencana |
| `POST /api/ppius/register` | publik | Pendaftaran PPIU baru (status `pending`) |
| `GET /api/records/:hash` | publik | Catatan, batch, bukti Merkle, dan hasil cek ke kontrak |
| `POST /api/auth/login` → `POST /api/auth/2fa` | publik | Masuk PPIU/verifikator dengan kata sandi + TOTP |
| `POST /api/pilgrim/otp` → `POST /api/pilgrim/session` | publik | Masuk jamaah dengan OTP WhatsApp |
| `GET /api/pilgrim/me` | jamaah | Status 4 bukti, linimasa, setoran, keluarga |
| `POST /api/pilgrim/me/family`, `/me/reports` | jamaah | Tambah keluarga, laporkan data salah |
| `GET /api/ppiu/overview` | PPIU | Lencana dan semua grup |
| `POST /api/ppiu/groups` | PPIU | Buat grup keberangkatan |
| `GET /api/ppiu/groups/:id` | PPIU | Detail grup dan jamaah |
| `POST /api/ppiu/groups/:id/proofs` | PPIU | Unggah bukti (multipart; kontrak hotel wajib berupa file) |
| `POST /api/ppiu/pilgrims/:id/deposits` | PPIU | Catat setoran jamaah (multipart; bukti transfer wajib, total tidak boleh melebihi harga paket) |
| `POST /api/ppiu/pilgrims/:id/send-link` | PPIU | Kirim tautan status lewat WhatsApp |
| `GET /api/verifier/queue` | verifikator | Antrean bukti yang menunggu dicek |
| `POST /api/verifier/review` | verifikator | Setujui atau tolak bukti |
| `GET /api/verifier/audit` | verifikator | Jejak verifikasi |
| `GET /api/verifier/proofs/:pilgrimId/:type/file`, `/deposits/:id/file` | verifikator | Buka file bukti atau kuitansi setoran (setiap pembukaan dicatat) |
| `GET /api/verifier/file-access` | verifikator | Log siapa membuka file milik jamaah siapa |
| `GET /api/verifier/reports`, `POST /api/verifier/reports/:id` | verifikator | Laporan data salah dari jamaah, tandai selesai atau data sudah benar |
| `GET /api/verifier/batches`, `POST /api/verifier/batches/anchor` | verifikator | Lihat batch on-chain, tulis batch sekarang |

## Peringatan batas waktu

Setiap `DEADLINE_CHECK_MINUTES` (default 60 menit, juga saat server start), server mencari bukti yang batas waktunya sudah lewat tapi belum ada atau ditolak. Untuk setiap bukti itu: status **terlambat** dicatat (ikut batch on-chain dan tampil di linimasa jamaah), jamaah dan keluarganya dikirimi peringatan WhatsApp, travel menerima ringkasan per grup, dan lencana dihitung ulang. Setiap bukti hanya diperingatkan sekali sampai travel mengunggahnya ulang.

## Tes

```bash
npm test
```

Menjalankan tes API backend (selalu mode lokal), tes penanda tangan Privy (memakai API Privy tiruan, tanpa internet), dan tes smart contract.

## Yang masih tiruan di versi ini

- **WhatsApp:** pesan (OTP, tautan status, notifikasi setoran, peringatan terlambat) disimpan di tabel `outbox` dan ditulis ke log server, belum dikirim sungguhan.
- **Cek ke maskapai dan Nusuk:** kolom "Di sumber" di konsol verifikator masih terisi otomatis. Di pilot, verifikator mengeceknya manual sesuai PRD.
- **Impor Excel daftar jamaah** belum ada.
- **Mode demo** (`DEMO_MODE=true`) mengirim kode OTP dan 2FA di respons API. Set `false` di produksi, beserta `JWT_SECRET` dan `PSEUDONYM_SALT` yang acak.
- **Pencocokan nomor izin PPIU** ke daftar resmi Kemenhaj dilakukan manual oleh verifikator sebelum menyetujui pendaftaran.

> Catatan: PRD menyebut Stellar sebagai kandidat chain awal. Implementasi ini memakai Base (sebelumnya Arbitrum; jaringan Arbitrum masih tersedia di `contracts/hardhat.config.js`). Desain batching Merkle-nya tidak terikat ke satu chain, jadi tetap bisa dipindah bila diperlukan.
