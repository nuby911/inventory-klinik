# Klinik El Medika (`inventory-klinik`) — SIM Farmasi & Klinik Terpadu

![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-5.2-000000?logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003B57?logo=sqlite&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-4.8-010101?logo=socket.io&logoColor=white)

Sistem Informasi Manajemen (SIM) internal (*back-office*) terpadu untuk **Klinik El Medika** yang mengintegrasikan pengelolaan inventori farmasi berbasis **FEFO (*First Expired, First Out*)**, penulisan **E-Resep** oleh dokter, serta penyiapan & penyerahan obat oleh apoteker secara *real-time*.

---

## Fitur Utama Berdasarkan Peran

### 1. Portal Admin (`AdminPortal`)
- **Katalog Obat & Manajemen Harga** — Pengelolaan master obat, satuan berjenjang (*multi-unit conversion* ke unit dasar), serta pengaturan **harga beli dan harga jual**.
- **Tata Letak Rak & Zona (`RackLayoutTab`)** — Pemetaan posisi rak penyimpanan obat berdasarkan zona klinik lengkap dengan modal detail isi rak.
- **Restock & Manajemen Batch (`RestockBatchesTab`)** — Pencatatan batch obat masuk beserta tanggal kedaluwarsa untuk mendukung metode FEFO.
- **Manajemen Pengguna (`UserManagementTab`)** — CRUD akun pengguna klinik (Admin, Dokter, Apoteker) dan fitur ganti kata sandi.

### 2. Portal Dokter (`DoctorPortal`)
- **Penulisan E-Resep Real-Time** — Pembuatan resep elektronik dengan *picker* katalog obat (`MedicineCatalogPicker`) dan keranjang resep (`usePrescriptionCart`) yang langsung terkirim ke apotek via Socket.io.
- **Visibilitas Stok Langsung** — Pemantauan ketersediaan stok obat sebelum peresepan.
- **Data Pasien & Riwayat Resep** — Pendaftaran pasien baru (`NewPatientModal`), riwayat peresepan (`DoctorHistoryTab`), serta pembatalan resep (`CancelPrescriptionModal`).

### 3. Portal Farmasi / Apotek (`PharmacyPortal`)
- **Antrean E-Resep & Penyerahan Langsung (Direct Dispensing / OTC)** — Pemrosesan resep dokter maupun layanan obat langsung tanpa resep (`OtcPrescriptionView`).
- **Pemotongan Stok Otomatis FEFO (`fefoService`)** — Sistem otomatis mendahulukan batch dengan tanggal kedaluwarsa terdekat.
- **Etiket & Struk Thermal (`EtiketModal`)** — Pratinjau & cetak etiket obat serta total harga jual pada struk thermal.
- **Peringatan Stok & Kedaluwarsa (`StockAlertsTab`)** — Notifikasi obat mendekati masa kedaluwarsa (default `NEAR_EXPIRY_DAYS=60`) dan stok menipis.
- **Riwayat Penyerahan (`DispensedHistoryTab`)** — Arsip lengkap transaksi obat yang telah diserahkan.

### 4. Analitik, Pelaporan & Keamanan
- **Dashboard Analitik & KPI** — Ringkasan operasional harian menggunakan komponen `DashboardAnalytics` dan `KpiCard`.
- **Laporan Resmi Siap Cetak** — Rekap laporan klinis (`ReportRecapView` / `OfficialReportPrintSheet`) dan laporan logistik (`LogisticsReportView` / `OfficialLogisticsPrintSheet`).
- **Keamanan Backend** — Autentikasi JWT, hashing kata sandi `bcryptjs`, header keamanan `helmet`, `cors` berbasis whitelist `ALLOWED_ORIGINS`, dan `express-rate-limit`.

---

## Teknologi yang Digunakan

| Bagian | Teknologi |
|---|---|
| Frontend (`client/`) | React `19.2`, Vite `8.3`, Tailwind CSS `4.3`, `lucide-react`, `socket.io-client`, `oxlint` |
| Backend (`server/`) | Node.js, Express `5.2`, Socket.io `4.8`, `better-sqlite3` (`13.0`) |
| Keamanan | `jsonwebtoken`, `bcryptjs`, `helmet`, `express-rate-limit`, `cors`, `dotenv` |
| Pengujian & Dev | `node:test` (unit & integration tests), `concurrently` |

---

## Struktur Proyek

```text
inventory-klinik/
├── client/                         # Frontend React + Vite
│   ├── public/                     # Ikon, favicon & aset visual
│   └── src/
│       ├── components/             # clinical/, common/ (print sheet & analytics), pharmacy/, ui/
│       ├── context/                # AuthContext & SocketContext
│       ├── hooks/                  # usePagination, usePrescriptionCart, usePrintMode
│       ├── pages/                  # admin/, auth/, doctor/, pharmacy/
│       ├── services/api.js         # HTTP client API
│       └── utils/                  # brandConfig, clinicalUtils, dateUtils
├── server/                         # Backend Express + SQLite + Socket.io
│   ├── data/                       # Direktori database SQLite lokal
│   ├── src/
│   │   ├── config/database.js      # Inisialisasi better-sqlite3
│   │   ├── controllers/            # auth, batch, medicine, patient, prescription, report, user
│   │   ├── middlewares/            # authMiddleware (JWT & RBAC)
│   │   ├── routes/                 # api.js & 7 sub-router modular
│   │   ├── seeds/                  # initialData.js & populateIndonesianMedicines.js
│   │   ├── services/fefoService.js # Algoritma alokasi batch FEFO
│   │   └── server.js               # Entry point HTTP & Socket.io
│   ├── test/                       # Unit test (FEFO) & 4 integration test suites
│   └── .env.example
├── docs/                           # Dokumen spesifikasi desain & rencana implementasi
├── prd_klinik_almedika.md          # Product Requirements Document
├── package.json                    # Skrip monorepo root (concurrently)
└── README.md
```

---

## Modul Endpoint API (`/api`)

| Prefix | Modul |
|---|---|
| `/api/auth` | Login, sesi pengguna, dan ganti kata sandi |
| `/api/prescriptions` | Pembuatan, antrean, pembatalan, dan penyerahan E-Resep / OTC |
| `/api/medicines` | Master katalog obat, satuan, dan harga beli/jual |
| `/api/batches` | Restock batch, alokasi FEFO, dan pemantauan kedaluwarsa |
| `/api/patients` | Registrasi dan pencarian data pasien |
| `/api/users` | Manajemen akun & peran pengguna (Admin) |
| `/api/reports` | Rekap laporan klinis, logistik, dan analitik |

---

## Prasyarat & Instalasi Lokal

### Prasyarat
- Node.js (versi 20 LTS atau lebih baru, mendukung `node --watch` dan `node:test`)
- npm (dengan build tools standar jika `better-sqlite3` perlu kompilasi native)

### Langkah Menjalankan

1. **Clone repository:**
   ```bash
   git clone https://github.com/nuby911/inventory-klinik.git
   cd inventory-klinik
   ```

2. **Instal dependensi (root, server, dan client):**
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```

3. **Konfigurasi environment server:**
   ```bash
   cp server/.env.example server/.env
   ```
   Variabel utama pada `server/.env`:
   - `PORT` (default `5000`), `NODE_ENV`
   - `JWT_SECRET` (minimal 32 karakter)
   - `ALLOWED_ORIGINS` (default mengizinkan `localhost:5173` & `localhost:5000`)
   - Opsional: `DB_PATH`, `SEED_DEMO_DATA`, `CLINIC_NAME`, `CLINIC_ADDRESS`, `CLINIC_TZ`, `NEAR_EXPIRY_DAYS`, `CLIENT_DIST_PATH`, `TRUST_PROXY`

4. **Jalankan server dan client secara bersamaan:**
   ```bash
   npm run dev
   ```
   - **Backend & Socket.io:** `http://localhost:5000`
   - **Frontend (Vite):** `http://localhost:5173`

   Database SQLite akan otomatis dibuat di `server/data/` saat server dijalankan pertama kali.

---

## Skrip Tersedia (Root)

- `npm run dev` — Menjalankan `server` dan `client` bersamaan dengan `concurrently`.
- `npm run server` — Menjalankan backend dalam mode *watch*.
- `npm run client` — Menjalankan frontend Vite (`--host`).
- `npm run build` — Mem-build frontend ke `client/dist/`.
- `npm start` — Menjalankan backend produksi (`node server/src/server.js`).
- `npm test` — Menjalankan suite unit & integration test backend (`node:test`).
- `npm run lint` — Menjalankan linter `oxlint` pada `client/`.
