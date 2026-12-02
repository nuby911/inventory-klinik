# Spesifikasi Desain: Harga Beli & Jual Admin, Pembersihan Subjudul UI, & Penyerahan Langsung Apoteker

**Tanggal:** 2026-12-02  
**Repositori:** `D:\Project\klinik_Almedika`  
**Status:** Siap Review Pengguna

---

## 1. Ringkasan Tujuan & Batasan

Tiga perubahan terkoordinasi pada Sistem Informasi Klinik El Medika:

1. **Harga Beli & Harga Jual Obat (Khusus Admin):**
   - Admin dapat mencatat dan memperbarui `buy_price` (Harga Beli/Modal) dan `sell_price` (Harga Jual) per satuan terkecil (`base_unit`) dalam bilangan bulat Rupiah (`INTEGER >= 0`).
   - Di modal Tambah/Edit Master Obat, tersedia pemilih satuan input (`Per <base_unit>`, `Per Strip` untuk kategori padat, `Per Box`) agar Admin bisa mengetik harga per kemasan lalu otomatis dibagi rasio ke satuan terkecil, disertai preview margin (`Rp` & `%`) dan estimasi harga tiap kemasan.
   - Data harga bersifat opsional (`0` = *"Belum diatur"* untuk 49 obat lama maupun obat baru). Bila `sell_price > 0`, `buy_price > 0`, dan `sell_price < buy_price`, tampil peringatan kuning halus namun tetap dapat disimpan.
   - **Privasi Ketat (Admin-only):** Harga beli, harga jual, dan valuasi inventori hanya dikembalikan ke pengguna ber-role `admin` di level API dan hanya ditampilkan di portal Admin (Master Obat & Laporan Logistik). Portal Dokter, Apoteker, dan Struk thermal pasien tidak menampilkan maupun menerima data harga.
2. **Pembersihan Teks Penjelasan & Subjudul Statis di Seluruh UI:**
   - Menghapus teks penjelasan statis di bawah judul halaman (`TopBar`), judul kartu/tabel, subtitle modal generik, dan helper text statis di bawah kolom input (seperti *"Zona: A (Tablet)..."*, *"Peringatan aktif bila stok..."*) agar tampilan bersih dan tidak terasa rumit.
   - Tetap mempertahankan label field, placeholder singkat, data dinamis (periode laporan aktif, kode resep + nama pasien di modal detail/batal, hasil hitung rasio/harga), peringatan klinis (alergi, alasan pembatalan), serta banner error/sukses.
3. **Penyerahan Langsung Apoteker (Tanpa Verifikasi 5 Benar):**
   - Menghapus kotak checklist **"Verifikasi Wajib 5 Benar Farmasi"** dan pengunci tombol di `PharmacyPortal.jsx` sehingga Apoteker dapat langsung menekan tombol **"Serahkan Obat & Potong Stok"** pada resep berstatus `pending` atau `preparing`.

---

## 2. Arsitektur & Detail Teknis

### 2.1 Database — Migrasi Atomik `PRAGMA user_version = 3`
File: `server/src/config/database.js`

- Pada skema awal `CREATE TABLE IF NOT EXISTS medicines`:
  - Tambahkan:
    - `buy_price INTEGER NOT NULL DEFAULT 0 CHECK (buy_price >= 0)`
    - `sell_price INTEGER NOT NULL DEFAULT 0 CHECK (sell_price >= 0)`
- Migrasi `currentVersion < 3` dalam transaksi `.immediate()` atomik:
  - Cek kolom tabel `medicines` via `PRAGMA table_info(medicines)`.
  - Jika `buy_price` belum ada: `ALTER TABLE medicines ADD COLUMN buy_price INTEGER NOT NULL DEFAULT 0 CHECK (buy_price >= 0)`.
  - Jika `sell_price` belum ada: `ALTER TABLE medicines ADD COLUMN sell_price INTEGER NOT NULL DEFAULT 0 CHECK (sell_price >= 0)`.
  - `DROP VIEW IF EXISTS v_medicine_sellable_stock` lalu buat ulang view dengan tambahan kolom `m.buy_price` dan `m.sell_price`.
  - Set `PRAGMA user_version = 3`.
- Catatan `ponytail:`: Kolom harga disimpan langsung di `medicines` per `base_unit`; tabel riwayat harga terpisah (`medicine_price_history`) tidak dibuat sampai ada kebutuhan akuntansi HPP/kasir.

### 2.2 Backend API & Privasi Role
1. **Validasi Harga Bersama (`server/src/controllers/medicineController.js`):**
   - Helper `parsePriceField(rawValue, fallback = 0)`:
     - Jika `rawValue === undefined || rawValue === null || rawValue === ''` → kembalikan `{ ok: true, value: fallback }`.
     - Konversi ke `Number(rawValue)`. Jika `!Number.isFinite(n)` atau `n < 0` atau `!Number.isInteger(n)` → kembalikan `{ ok: false, message: '...' }` (respons HTTP `400`).
     - Batas aman integer: `n <= 1_000_000_000` (Rp 1 miliar per satuan terkecil).
   - `POST /api/medicines`: terima opsional `buy_price` & `sell_price` (default `0`), simpan ke tabel `medicines`.
   - `PUT /api/medicines/:id`: terima opsional `buy_price` & `sell_price` (jika tidak dikirim, pertahankan nilai eksisting; jika dikirim valid, perbarui). Respons `data` memuat `buy_price` & `sell_price`.
   - `GET /api/medicines` & `GET /api/medicines/:id`:
     - Hanya menyertakan `buy_price` & `sell_price` dalam query/objek respons ketika `req.user?.role === 'admin'`.
     - Untuk `dokter` dan `apoteker`, properti `buy_price` dan `sell_price` tidak ada (`undefined` / tidak dikirim di JSON).
2. **Valuasi Inventori Laporan Logistik (`server/src/controllers/reportController.js`):**
   - Endpoint `GET /api/reports/logistics` (sudah dibatasi `authorizeRoles('admin')`).
   - Query `medRows` menambahkan `v.buy_price` dan `v.sell_price`.
   - Untuk setiap item `inventoryMovement`:
     - `buy_price: Number(m.buy_price) || 0`
     - `sell_price: Number(m.sell_price) || 0`
     - `stock_buy_value: sellable * buyPrice`
     - `stock_sell_value: sellable * sellPrice`
     - `dispensed_buy_value: dispensed * buyPrice`
     - `dispensed_sell_value: dispensed * sellPrice`
   - Metrik tambahan di `data.metrics`:
     - `totalInventoryBuyValue` (`SUM(sellable * buy_price)`)
     - `totalInventorySellValue` (`SUM(sellable * sell_price)`)
     - `totalInventoryMargin` (`totalInventorySellValue - totalInventoryBuyValue`)
     - `estimatedDispensedBuyValue` (`SUM(dispensed * buy_price)`)
     - `estimatedDispensedSellValue` (`SUM(dispensed * sell_price)`)
     - `unpricedMedicineCount` (jumlah obat yang `buy_price === 0 || sell_price === 0`)

### 2.3 Frontend — Helper Format Rupiah & Master Obat Admin
1. **`client/src/utils/brandConfig.js`:**
   - Tambahkan helper ringkas `formatRupiah(amount)` menggunakan cached `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` (mengembalikan `'Rp 0'` / `'Rp 350'`, atau `'-'` bila bukan angka valid).
2. **`client/src/pages/admin/AdminPortal.jsx`:**
   - Tambahkan `buy_price: 0` dan `sell_price: 0` pada `DEFAULT_NEW_MED_FORM`, `openEditMedModal`, dan payload `handleAddMedicineSubmit`.
3. **`client/src/pages/admin/components/AddMedicineModal.jsx`:**
   - Tambahkan seksi **"Harga Beli & Harga Jual"** di dalam form (di bawah Konversi Satuan, di atas Lokasi Rak & Min Stock, agar rasio Box/Strip langsung tersedia):
     - Pemilih satuan input (segmented pills): `Per <base_unit>` (default), `Per Strip` (hanya jika kategori `padat` dan `strip_ratio > 1`), `Per Box` (jika `box_ratio > 1`).
     - Dua kolom angka (`min="0"`, `step="1"`, `inputMode="numeric"`):
       - **Harga Beli (Modal)** dalam satuan input aktif.
       - **Harga Jual** dalam satuan input aktif.
     - Saat mode `Per Strip` atau `Per Box`, input menyimpan nilai per satuan terkecil secara otomatis ke `newMedForm.buy_price` / `newMedForm.sell_price` dengan `Math.round(inputPrice / activeRatio)`. Saat user mengganti satuan input, angka input dihitung ulang otomatis dari `buy_price * nextRatio` agar konsisten.
     - Ringkasan hitung otomatis (tampil bila `buy_price > 0` atau `sell_price > 0`):
       - Harga per satuan terkecil (mis. `Beli Rp 350 / Tablet · Jual Rp 500 / Tablet`).
       - Margin per satuan terkecil & persentase (mis. `Margin +Rp 150 (+42,9%)` bila `buy_price > 0`).
       - Estimasi harga kemasan (mis. `1 Strip ≈ Rp 5.000 · 1 Box ≈ Rp 50.000`) bila rasio > 1.
     - Peringatan kuning halus bila `buy_price > 0 && sell_price > 0 && sell_price < buy_price`: *"Harga jual lebih rendah dari harga beli."* (non-blocking, tombol Simpan tetap aktif).
4. **`client/src/pages/admin/components/MedicineCatalogTab.jsx`:**
   - Tambahkan kolom **"Harga Beli / Jual"** di tabel desktop (dan baris harga di kartu mobile):
     - Jika keduanya `0`: tampilkan teks muted `"Belum diatur"`.
     - Jika salah satu/keduanya `> 0`: tampilkan `Jual: Rp X / <base_unit>` (tebal `slate-900`) dan `Beli: Rp Y` (sekunder `slate-600`, plus margin `%` ringkas bila keduanya `> 0`).
   - Seluruh angka menggunakan `tabular-nums` dan palet Quiet Clinical netral (tanpa badge warna-warni berlebih).

### 2.4 Frontend — Valuasi Aset di Laporan Logistik, Cetak A4 & CSV
1. **`client/src/components/common/LogisticsReportView.jsx`:**
   - Tambahkan panel **Ringkasan Valuasi Aset Gudang** (3 angka utama netral: **Nilai Modal Stok Aktif**, **Estimasi Nilai Jual Stok**, **Potensi Margin Aset** + estimasi nilai keluar periode berjalan).
   - Jika `metrics.unpricedMedicineCount > 0`, tampilkan keterangan singkat netral/amber: `"{unpricedMedicineCount} sediaan belum memiliki harga beli/jual lengkap."`
   - Pada tabel & kartu **Posisi Stok & Pergerakan Keluar per Rak**, tampilkan harga beli/jual per satuan dan nilai modal stok aktif per sediaan.
   - Ekspor **CSV Logistik** menambahkan 4 kolom: `Harga Beli (Rp)`, `Harga Jual (Rp)`, `Nilai Modal Stok (Rp)`, `Nilai Jual Stok (Rp)`.
2. **`client/src/components/common/OfficialLogisticsPrintSheet.jsx`:**
   - Pada Bagian I (Ringkasan Kondisi Gudang), tambahkan baris ringkasan valuasi monokrom formal (`Nilai Modal Stok Aktif`, `Estimasi Nilai Jual`, `Potensi Margin`, dan `Estimasi Keluar Periode`).
   - Pada Bagian V (Tabel Posisi Stok Akhir), tambahkan kolom `Harga (Beli/Jual)` & `Nilai Modal Stok` beserta total akumulasi di baris footer tabel.

### 2.5 Frontend — Pembersihan Teks Penjelasan & Subjudul Statis
Pembersihan konsisten di semua file tampilan berikut:
- **`client/src/components/common/TopBar.jsx`:**
  - Hapus teks `tabInfo.desc` dari header bar desktop (tetap pertahankan `<h1>` judul dan breadcrumb kategori ringkas).
  - Perbarui `ROLE_SHORTCUTS.apoteker` item `queue_dispensing` agar tidak menyebut `"Verifikasi 5 benar"`.
- **Judul Seksi / Kartu (hapus paragraf `<p>` penjelasan statis):**
  - `DashboardAnalytics.jsx` (hapus *"Status terkini antrean resep dan pemantauan stok obat klinik."*)
  - `ReportRecapView.jsx` (hapus *"Daftar seluruh resep dan status dispensing pada periode terpilih"*; ringkas info periode jadi `Periode: <periodLabel>`)
  - `LogisticsReportView.jsx` (hapus *"Rekapitulasi barang datang (restock)..."*, *"Rekap pergerakan unit keluar (FEFO)..."*; ringkas info periode jadi `Periode: <periodLabel>`)
  - `StockAlertsTab.jsx` (hapus *"Daftar sediaan obat farmasi yang berada di bawah batas minimum..."*)
  - `RestockBatchesTab.jsx` (hapus *"Pelacakan nomor batch, tanggal kedaluwarsa (FEFO), dan lokasi rak fisik."*)
  - `DoctorHistoryTab.jsx` (hapus *"Pantau progres peracikan di farmasi, lihat rincian obat..."*)
  - `PharmacyPortal.jsx` (hapus *"Layani pembelian obat langsung untuk pembeli umum..."* di banner desktop)
  - `OtcPrescriptionView.jsx` (hapus *"Pelayanan obat bebas langsung tanpa rekam medis..."*)
  - `LoginPage.jsx` (hapus *"Masukkan alamat email dan kata sandi akun Anda."*)
- **Subtitle Modal Generik (hapus prop `subtitle` deskriptif statis):**
  - `AddMedicineModal.jsx`, `RestockBatchModal.jsx`, `NewPatientModal.jsx`, `UserModal.jsx`, `ChangePasswordModal.jsx`, `EtiketModal.jsx`, `RackDetailModal.jsx`, dan modal lupa password di `LoginPage.jsx`.
  - *(Tetap dipertahankan: `subtitle` berbasis data dinamis di `CancelPrescriptionModal.jsx` & modal detail resep `DoctorHistoryTab.jsx`.)*
- **Helper Text Statis di Bawah Input Form (dihapus):**
  - `AddMedicineModal.jsx`: hapus *"Zona: A (Tablet), B (Kritis), C (Sirup), D (Salep), E (Injeksi)"*, hapus *"Peringatan aktif bila stok di bawah angka ini"*, hapus sub-label *"Oral padat / Oral cair / Topikal / Steril"* pada tombol bentuk sediaan, dan hapus teks *"Box → Strip → Satuan Terkecil"*.
  - `UserModal.jsx`: hapus sub-label penjelasan di tombol role (`Medis & E-Resep`, dll.) bila terlalu ramai — cukup label role yang tegas.

### 2.6 Frontend — Penyerahan Langsung Apoteker (Tanpa Verifikasi 5 Benar)
File: `client/src/pages/pharmacy/PharmacyPortal.jsx`

- Hapus konstanta `EMPTY_CHECKLIST`, `FIVE_RIGHTS`, state `checklist`, memo `checkedCount`, `allFiveRightsChecked`, dan import ikon `ClipboardCheck` yang tidak lagi terpakai.
- Hapus validasi `if (!allFiveRightsChecked)` pada `handleDispense`.
- Hapus seluruh blok JSX **"Verifikasi Wajib 5 Benar Farmasi"** dan teks pengunci *"Lengkapi seluruh 5 ceklis verifikasi farmasi..."*.
- Tombol **"Serahkan Obat & Potong Stok"** pada resep status `pending` / `preparing` hanya `disabled={dispensing}` sehingga bisa langsung diklik 1 langkah.

---

## 3. Rencana Verifikasi & Pengujian

1. **Backend (`npm test`):**
   - Tambah integration test baru pada `server/test/integration/auditRemediation.test.js`:
     - Memverifikasi migrasi `PRAGMA user_version = 3` dan default `buy_price = 0`, `sell_price = 0`.
     - `POST /api/medicines` & `PUT /api/medicines/:id` menyimpan `buy_price` & `sell_price` dengan benar, serta menolak harga negatif atau non-integer dengan HTTP `400`.
     - Privasi RBAC: `GET /api/medicines` & `GET /api/medicines/:id` untuk `admin` menyertakan `buy_price` & `sell_price`, sedangkan untuk `dokter` dan `apoteker` tidak menyertakan kedua properti tersebut.
     - `GET /api/reports/logistics` menghitung `totalInventoryBuyValue`, `totalInventorySellValue`, `totalInventoryMargin`, dan `unpricedMedicineCount` secara akurat hanya dari `sellable_stock` (mengabaikan stok kedaluwarsa).
   - Pastikan seluruh test lama + baru lulus 100%.
2. **Frontend Lint & Build:**
   - `oxlint`: 0 error, 0 warning.
   - `vite build`: sukses tanpa error.
3. **End-to-End Playwright (DB salinan temporer, tanpa menyentuh DB live):**
   - Admin: buka modal Tambah/Edit Master Obat, uji konverter harga `Per Box` → satuan terkecil, uji peringatan `Harga Jual < Harga Beli`, simpan & verifikasi tampilan di `MedicineCatalogTab`, verifikasi valuasi di `LogisticsReportView` & cetak A4 monokrom (`#report-print-root`), serta pastikan tidak ada helper text `"Zona: A"` / subtitle statis.
   - Apoteker: buka `Antrean Resep Farmasi`, pastikan blok `"Verifikasi Wajib 5 Benar"` sudah tidak ada dan tombol `"Serahkan Obat & Potong Stok"` langsung aktif tanpa perlu mencentang apa pun.
   - Desktop (`1280px`) & Mobile (`390px`): `0px` horizontal overflow & `0` console error.
