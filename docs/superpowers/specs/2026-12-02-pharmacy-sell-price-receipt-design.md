# Desain: Harga Jual Obat di Portal Apoteker & Struk Penjualan Thermal

**Tanggal:** 2026-12-02  
**Status:** Disetujui untuk review spesifikasi  
**Lingkup:** Backend (Skema SQLite v5, FEFO Dispensing, API Obat/Resep/Struk) & Frontend (Portal Apoteker, Pembelian Umum OTC, Struk Thermal 80mm/58mm)

---

## 1. Tujuan & Batasan

### Tujuan
1. Memungkinkan **Apoteker** melihat **harga jual (`sell_price`)** satuan dan **total harga obat** saat melayani:
   - **Pembelian Umum (OTC)** di katalog pilih obat dan keranjang belanja.
   - **Antrean & Penyiapan Resep** (baik Resep Dokter maupun transaksi OTC).
2. Menampilkan rincian **harga per item** dan **TOTAL HARGA OBAT** pada cetak **Struk Penyerahan Obat** (thermal 80mm & 58mm), disertai tombol toggle cepat *"Harga"* di modal cetak agar Apoteker dapat menyembunyikan harga dalam 1 klik bila diperlukan (misalnya resep pasien BPJS/paket).
3. Menjaga integritas historis nominal struk dengan mengunci snapshot harga jual saat obat diserahkan (dispensing), sehingga perubahan harga oleh Admin di masa mendatang tidak mengubah struk transaksi lama.

### Batasan & Non-Goals
- **Kerahasiaan Harga Beli Mutlak:** `buy_price` (harga beli/modal) dan margin tetap **100% eksklusif untuk `admin`**. Tidak boleh muncul pada payload API maupun UI untuk `apoteker` dan `dokter`.
- **Role Dokter Tidak Berubah:** `dokter` tetap tidak menerima `buy_price` maupun `sell_price` pada endpoint obat, resep, maupun etiket.
- **Bukan Kasir Penuh (Non-Goal):** Tidak ada input uang diterima, hitung kembalian, metode pembayaran (Tunai/QRIS), diskon, pajak, atau biaya jasa/konsultasi. Alur serahkan obat tetap ringkas 1 klik.
- **Label Tempel Per Obat Tetap Klinis:** Mode cetak *Label Per Obat* (etiket stiker Permenkes 73) tidak pernah menampilkan harga.
- **Kebersihan UI:** Tidak menambahkan teks penjelasan panjang atau subtitle statis; semua angka harga menggunakan `tabular-nums` dan formatter `formatRupiah`.

---

## 2. Arsitektur Data & Migrasi Skema (v5)

### 2.1 Perubahan Tabel `prescription_items`
Tambahkan 1 kolom nullable pada tabel `prescription_items` di `server/src/config/database.js`:

```sql
unit_sell_price INTEGER DEFAULT NULL CHECK (unit_sell_price IS NULL OR unit_sell_price >= 0)
```

- **Versi skema:** Naikkan `CURRENT_SCHEMA_VERSION = 5`.
- **Guard migrasi defensif:** Early-return pada `initSchema()` hanya terjadi jika:
  ```js
  currentVersion >= CURRENT_SCHEMA_VERSION &&
  hasCol('medicines', 'buy_price') &&
  hasCol('medicines', 'sell_price') &&
  hasCol('prescription_items', 'unit_sell_price')
  ```
- **DDL baru & migrasi DB lama:** Tambahkan `unit_sell_price` pada `CREATE TABLE IF NOT EXISTS prescription_items` dan `ALTER TABLE prescription_items ADD COLUMN unit_sell_price INTEGER DEFAULT NULL CHECK (unit_sell_price IS NULL OR unit_sell_price >= 0)` di dalam transaksi migrasi atomik.

### 2.2 Semantik Nilai `unit_sell_price` (Snapshot Harga)
Penggunaan `NULL` vs integer `>= 0` membedakan secara tegas status harga item:

| Status Resep | Nilai `pi.unit_sell_price` | Harga Efektif yang Ditampilkan |
|---|---|---|
| `pending` / `preparing` / `cancelled` (belum diserahkan) | `NULL` | Harga jual aktif terkini dari `medicines.sell_price` |
| `completed` (diserahkan setelah migrasi v5) | Integer terkunci (`>= 0`) | `pi.unit_sell_price` (terkunci permanen, termasuk bila terkunci di `0`) |
| `completed` (riwayat lama sebelum migrasi v5) | `NULL` | Fallback ke `COALESCE(m.sell_price, 0)` |

Rumus SQL tunggal yang berlaku di seluruh endpoint pembacaan:
```sql
COALESCE(pi.unit_sell_price, m.sell_price, 0) AS unit_sell_price
```

### 2.3 Penguncian Atomik Saat Dispensing (`fefoService.js`)
Di dalam transaksi `.immediate()` pada `dispensePrescriptionFEFO(prescriptionId, pharmacistUserId)` — tepat sebelum `UPDATE prescriptions SET status = 'completed'` — jalankan 1 statement atomik:

```sql
UPDATE prescription_items
SET unit_sell_price = COALESCE(
  (SELECT sell_price FROM medicines WHERE id = prescription_items.medicine_id),
  0
)
WHERE prescription_id = ? AND unit_sell_price IS NULL
```

Karena transaksi Pembelian Umum langsung (`direct_dispense: true`) juga memanggil `dispensePrescriptionFEFO`, baik resep antrean maupun penjualan OTC langsung otomatis mengunci snapshot harga secara atomik bersama pemotongan stok FEFO.

---

## 3. Kontrak API & Matriks Privasi Role

### 3.1 Matriks Akses Field Harga

| Endpoint | `admin` | `apoteker` | `dokter` |
|---|---|---|---|
| `GET /api/medicines` & `GET /api/medicines/:id` | `buy_price`, `sell_price` | `sell_price` saja (`buy_price` tidak dikirim) | Tidak mengirim field harga |
| `GET /api/prescriptions/:id` | `items[].unit_sell_price`, `items[].subtotal`, `total_sell_price`, `has_unpriced_items` | `items[].unit_sell_price`, `items[].subtotal`, `total_sell_price`, `has_unpriced_items` | Tidak mengirim field harga |
| `GET /api/prescriptions/:id/etiket` | `unitSellPrice`, `quantityBaseUnit`, `baseUnit`, `subtotal` | `unitSellPrice`, `quantityBaseUnit`, `baseUnit`, `subtotal` | Tidak mengirim field harga |
| `GET /api/reports/logistics` | `buy_price`, `sell_price`, valuasi stok | `403 Forbidden` | `403 Forbidden` |

### 3.2 Detail Perubahan Controller
1. **`server/src/controllers/medicineController.js`**
   - Ubah proyeksi kolom harga di `getMedicines` dan `getMedicineById`:
     - `role === 'admin'` -> `buy_price, sell_price,`
     - `role === 'apoteker'` -> `sell_price,`
     - lainnya (`dokter`) -> `''` (kosong; properti `buy_price` dan `sell_price` tidak ada di objek JSON).
   - Pada `updateMedicine`, emit event Socket.io `stock:updated` (jika `io` tersedia) agar perubahan harga jual oleh Admin langsung tersinkron secara real-time di katalog Apoteker.
2. **`server/src/controllers/prescriptionController.js`**
   - **`getPrescriptionById`:**
     - Cek `const canViewSellPrice = req.user?.role === 'apoteker' || req.user?.role === 'admin';`.
     - Jika `canViewSellPrice`, ikut query `COALESCE(pi.unit_sell_price, m.sell_price, 0) AS unit_sell_price` dan hitung di server:
       - `item.subtotal = item.quantity_base_unit * item.unit_sell_price`
       - `total_sell_price = sum(items.subtotal)`
       - `has_unpriced_items = items.some((it) => it.unit_sell_price === 0)`
     - Jika `dokter`, field `unit_sell_price`, `subtotal`, `total_sell_price`, dan `has_unpriced_items` tidak disertakan sama sekali.
   - **`getEtiketData`:**
     - Query ikut mengambil `pi.quantity_base_unit`, `m.base_unit`, dan `COALESCE(pi.unit_sell_price, m.sell_price, 0) AS unit_sell_price`.
     - Jika `canViewSellPrice` (`apoteker` / `admin`), sertakan properti berikut pada tiap objek item etiket:
       - `unitSellPrice`: integer Rupiah per `base_unit`
       - `quantityBaseUnit`: integer jumlah dalam satuan dasar
       - `baseUnit`: string satuan dasar (`Tablet`, `Botol`, dll.)
       - `subtotal`: `quantityBaseUnit * unitSellPrice`
     - Jika `dokter`, keempat properti harga tersebut dihilangkan.

---

## 4. Rancangan Antarmuka (Frontend)

### 4.1 Katalog & Keranjang Pembelian Umum (OTC)
- **`client/src/hooks/usePrescriptionCart.js`**
  - Simpan `sell_price: Number(med.sell_price) || 0` pada item saat `addMedicine(med)` dipanggil.
- **`client/src/components/clinical/MedicineCatalogPicker.jsx`**
  - Tambah prop opsional `showPrice = false` (default `false`, sehingga portal Dokter tidak terpengaruh).
  - Saat `showPrice === true`, tampilkan harga jual di baris info bawah kartu obat sebelah info breakdown stok:
    - Jika `sell_price > 0`: **`Rp 750`** `/Tablet` (`font-semibold text-slate-900 tabular-nums`).
    - Jika `sell_price === 0`: `Harga belum diatur` (`text-slate-500`).
- **`client/src/components/clinical/PrescriptionItemCard.jsx`**
  - Tambah prop opsional `showPrice = false` dan `unitSellPrice` (default `item.sell_price ?? 0`).
  - Saat `showPrice === true`, tampilkan baris ringkas di bawah grid satuan/jumlah (atau sejajar di header item) berupa:
    - Jika `unitSellPrice > 0`: `@ Rp 750 /Tablet` di kiri dan subtotal tebal **`Rp 7.500`** di kanan (`tabular-nums`).
    - Jika `unitSellPrice === 0`: `Harga belum diatur` (`text-xs text-slate-500`).
- **`client/src/components/pharmacy/OtcPrescriptionView.jsx`**
  - Aktifkan `showPrice` pada `MedicineCatalogPicker` dan `PrescriptionItemCard`.
  - Bangun lookup harga terbaru `priceByMedId` dari prop `medicines` agar bila Admin baru memperbarui harga (event socket `stock:updated`), total keranjang langsung sinkron tanpa perlu hapus item.
  - Tambahkan strip ringkasan **Total Harga Obat** tepat di atas bar tombol `Kosongkan / Simpan ke Antrean / Serahkan Langsung (FEFO)` saat `cart.items.length > 0`:
    - Kiri: label `Total Harga Obat` (+ teks kecil `Sebagian obat belum diatur harganya` jika campuran `> 0` dan `0`).
    - Kanan: nominal total tebal `text-base font-bold text-[#0f3d6b] tabular-nums` (atau `Belum diatur` bila semua item `0`).
  - Pada tombol sticky mobile `"Obat di Keranjang"`, tampilkan nominal total di samping `"Lanjut"` bila `total > 0`.

### 4.2 Detail Resep di Antrean Farmasi
- **`client/src/pages/pharmacy/PharmacyPortal.jsx`**
  - Pada tiap item di bagian **Daftar Obat Resep**:
    - Tampilkan rincian harga ringkas di bawah baris kebutuhan/rak:
      - Jika `item.unit_sell_price > 0`: `Rp 750 /Tablet` · subtotal tebal **`Rp 7.500`** (`tabular-nums`).
      - Jika `item.unit_sell_price === 0`: `Harga belum diatur` (`text-slate-500`).
  - Di bawah daftar obat (tepat sebelum bar aksi *Cetak Struk / Batalkan / Serahkan*), tampilkan baris ringkas **Total Harga Obat** dengan nominal tebal `tabular-nums` (dan catatan singkat bila `selectedRx.has_unpriced_items` aktif).
  - Setelah `dispensePrescription(rxId)` berhasil, panggil `loadRxDetail(rxId)` agar detail resep menampilkan snapshot harga terkunci yang identik dengan struk cetak.

### 4.3 Cetak Struk Thermal (`EtiketModal.jsx`)
- **Kontrol Modal (Khusus Mode `Struk Obat`):**
  - State `showPrice` default `true`, otomatis di-reset ke `true` saat modal dibuka untuk resep berbeda (`sessionKey`).
  - Hitung `hasAnyPricedItem = items.some((it) => Number(it.unitSellPrice) > 0)`.
  - Bila `viewMode === 'receipt'` dan `hasAnyPricedItem`, tampilkan tombol toggle ringkas **"Harga"** (`aria-pressed={showPrice}`) di bar kontrol sejajar dengan pemilih lebar `80mm / 58mm`.
  - Mode `labels` (*Label Per Obat*) tidak menampilkan toggle ini dan tidak pernah mencetak harga.
- **Tata Letak Cetak Thermal (`ThermalReceiptContent`, Mode `receipt`):**
  - Aktif hanya bila `showPrice && hasAnyPricedItem`.
  - **Per item obat:** 1 baris ringkas monokrom sejajar kiri-kanan di bawah baris `Nama Obat & Jumlah`:
    - Jika `item.unitSellPrice > 0`: kiri `${item.quantityBaseUnit} ${item.baseUnit} x ${formatRupiah(item.unitSellPrice)}`, kanan **`${formatRupiah(item.subtotal)}`** (`font-bold tabular-nums`).
    - Jika `item.unitSellPrice === 0`: kiri `Harga belum diatur`, kanan `-`.
  - **Blok Total (di dalam ringkasan bawah, tepat di atas `Apoteker`):**
    - Garis putus tipis, lalu baris tebal `TOTAL HARGA OBAT` di kiri dan **`${formatRupiah(totalSellPrice)}`** di kanan (`font-extrabold tabular-nums`).
    - Jika ada campuran item berharga dan item `0` (`hasUnpricedItem`), tampilkan 1 baris kecil `* Sebagian item belum memiliki harga.` di bawah total.
  - **Kompatibilitas 58mm & 80mm:** Menggunakan `flex flex-wrap items-baseline justify-between gap-x-2` dengan `subText` (`9.5px` pada 58mm, `10px` pada 80mm) sehingga tidak terpotong di printer thermal sempit.

---

## 5. Rencana Pengujian & Verifikasi

1. **Test Integrasi Backend (`server/test/integration/auditRemediation.test.js`):**
   - Perbarui verifikasi `PRAGMA user_version` menjadi `5`.
   - Perbarui Suite 11 (privasi harga):
     - `admin` melihat `buy_price` & `sell_price` pada `/api/medicines`.
     - `apoteker` melihat `sell_price`, tetapi `'buy_price' in med === false`.
     - `dokter` tidak melihat `buy_price` maupun `sell_price` pada `/api/medicines`, `/api/prescriptions/:id`, maupun `/api/prescriptions/:id/etiket`.
   - Tambahkan test integrasi **Snapshot Harga Dispensing & Struk**:
     - Buat resep saat `sell_price = 750`, cek `GET /api/prescriptions/:id` (pending) menampilkan `unit_sell_price = 750` & `subtotal`.
     - Ubah `sell_price` ke `800` sebelum dispense -> resep `pending` mengikuti `800`.
     - Lakukan dispense (`POST /api/prescriptions/:id/dispense`) -> kunci `unit_sell_price = 800`.
     - Admin naikkan `sell_price` menjadi `1200` setelah dispense -> `GET /api/prescriptions/:id` & `GET /api/prescriptions/:id/etiket` tetap mengembalikan **`800`** (snapshot terkunci tidak berubah).
     - Test OTC `direct_dispense: true` langsung mengunci snapshot harga dan mengembalikannya pada `GET /api/prescriptions/:id/etiket`.
2. **Lint & Build Frontend:** `npm run lint` (`0 warning, 0 error`) dan `npm run build`.
3. **Verifikasi E2E & Visual Playwright:**
   - Desktop `1280px` & Mobile `390px`: Portal Apoteker Pembelian Umum (katalog harga, subtotal keranjang, total tagihan), Detail Antrean Resep (harga per item + total), serta modal Struk Thermal mode `80mm` & `58mm` (toggle Harga ON vs OFF, serta mode `Label Per Obat` bebas harga).
   - Pastikan `0px` horizontal overflow dan `0` console error.
