# Pharmacy Sell Price Visibility & Thermal Receipt Pricing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expose medicine sell prices (`sell_price`) exclusively to Pharmacists across OTC checkout, prescription queue details, and 80mm/58mm thermal receipts (with a quick hide-price toggle), while locking historical `unit_sell_price` snapshots atomically at dispensing and keeping `buy_price` strictly Admin-only.

**Architecture:** Bump SQLite schema to v5 to add nullable `prescription_items.unit_sell_price` (`NULL` = unlocked/legacy, integer `>= 0` = locked at dispensing inside `dispensePrescriptionFEFO`). Update role projections so `apoteker` receives `sell_price` (never `buy_price`), `admin` retains both, and `dokter` receives neither, then wire opt-in `showPrice` UI props into Pharmacist components and `EtiketModal`.

**Tech Stack:** Node.js, Express 5, better-sqlite3 (WAL), Socket.io, React 19, Vite 8, Tailwind CSS v4, Playwright (verification).

**Spec:** [2026-12-02-pharmacy-sell-price-receipt-design.md](file:///D:/Project/klinik_Almedika/docs/superpowers/specs/2026-12-02-pharmacy-sell-price-receipt-design.md)

## Global Constraints

- `buy_price` and margin MUST NEVER appear in API responses or UI for `apoteker` or `dokter`.
- `dokter` MUST NOT receive `sell_price`, `unit_sell_price`, `subtotal`, or `total_sell_price` on any endpoint or UI component.
- No cashier/payment fields (no cash received, change calculation, payment method, discount, tax, or consultation fees).
- `EtiketModal` Mode `labels` (*Label Per Obat*) MUST NEVER show prices or the price toggle.
- All currency displays MUST use `formatRupiah` from `client/src/utils/brandConfig.js` and `tabular-nums`.
- Do NOT add static explanatory subtitles or helper paragraphs; preserve quiet clinical surface hierarchy and `0px` horizontal overflow across desktop `1280px` and mobile `390px`.

## Review Focus

- **Locked `Rp 0` snapshot vs legacy `NULL`:** A prescription dispensed when `sell_price = 0` must lock `unit_sell_price = 0` (NOT `NULL`) so later Admin price updates do not retroactively turn a previously unpriced completed receipt into a priced one; pre-v5 legacy rows with `NULL` gracefully fall back to `medicines.sell_price`.
- **Admin price change while OTC cart is open:** Updating `sell_price` via `PUT /api/medicines/:id` broadcasts `stock:updated`, and `OtcPrescriptionView` cross-references live `medicines` prices by `medicine_id` so cart subtotals/totals stay synchronized.
- **Mixed priced & unpriced items in one prescription/receipt:** Item with `sell_price = 0` renders `-` / `Harga belum diatur` without corrupting numeric sum (`NaN`), while total displays sum of priced items plus a concise partial-price footnote; when ALL items are `0`, receipt price rows and toggle hide completely.
- **58mm narrow thermal wrap:** Long Rupiah subtotals alongside unit expressions (e.g., `100 Tablet x Rp 12.500` and `Rp 1.250.000`) use `flex-wrap justify-between gap-x-2` in `subText` so nothing overflows or clips on 58mm receipts.
- **Role privacy boundary on every prescription endpoint:** `GET /api/prescriptions/:id` and `GET /api/prescriptions/:id/etiket` must strip all pricing keys when requested by `dokter`, while returning exact `unit_sell_price`/`subtotal` for `apoteker` and `admin`.

---

## File Structure

- `server/src/config/database.js` — Bump `CURRENT_SCHEMA_VERSION = 5`, add nullable `unit_sell_price` column to `prescription_items` DDL and defensive migration block.
- `server/src/services/fefoService.js` — Add prepared statement `stmtLockItemSellPrices` and invoke inside `dispensePrescriptionFEFO` transaction before marking `completed`.
- `server/src/controllers/medicineController.js` — Split price projection (`admin`: `buy_price, sell_price`; `apoteker`: `sell_price`; `dokter`: none) and emit `stock:updated` on `updateMedicine`.
- `server/src/controllers/prescriptionController.js` — Return role-gated `unit_sell_price`, `subtotal`, `total_sell_price`, `has_unpriced_items` in `getPrescriptionById` and `unitSellPrice`, `quantityBaseUnit`, `baseUnit`, `subtotal` in `getEtiketData`.
- `server/test/integration/auditRemediation.test.js` — Update `user_version` check (`5`), update Suite 11 role-privacy expectations, and add snapshot/legacy/OTC/doctor-privacy integration tests.
- `client/src/hooks/usePrescriptionCart.js` — Carry `sell_price` on cart items when adding a medicine.
- `client/src/components/clinical/MedicineCatalogPicker.jsx` — Optional `showPrice = false` prop to display per-base-unit sell price on medicine cards.
- `client/src/components/clinical/PrescriptionItemCard.jsx` — Optional `showPrice = false` and `unitSellPrice` props to display live unit price and item subtotal.
- `client/src/components/pharmacy/OtcPrescriptionView.jsx` — Enable `showPrice`, resolve live prices from `medicines`, display Total Harga Obat strip and mobile sticky total.
- `client/src/pages/pharmacy/PharmacyPortal.jsx` — Show per-item sell price/subtotal and Total Harga Obat in queue detail; refresh `loadRxDetail(rxId)` after dispensing.
- `client/src/components/pharmacy/EtiketModal.jsx` — Add `"Harga"` toggle (`viewMode === 'receipt'` & `hasAnyPricedItem`), render monochrome per-item price lines and `TOTAL HARGA OBAT` footer on 80mm/58mm receipts.

---

### Task 1: Backend Schema v5, Atomic Price Snapshot, Role-Gated APIs & Integration Tests

**Files:**
- Modify: `server/src/config/database.js:23-24,114-125,143-168`
- Modify: `server/src/services/fefoService.js:46-50,225-232`
- Modify: `server/src/controllers/medicineController.js:79-103,168-181,382-388`
- Modify: `server/src/controllers/prescriptionController.js:107-144,600-755`
- Test: `server/test/integration/auditRemediation.test.js:820-822,891-928,965-970`

**Interfaces:**
- Consumes: `medicines.sell_price` (integer `>= 0` per `base_unit` from schema v4).
- Produces:
  - `GET /api/medicines` & `GET /api/medicines/:id`: `admin` gets `{ buy_price, sell_price }`; `apoteker` gets `{ sell_price }` (no `buy_price` key); `dokter` gets neither key.
  - `PUT /api/medicines/:id`: emits `stock:updated` via `req.app.get('io')` when `io` exists.
  - `POST /api/prescriptions/:id/dispense` (and OTC `direct_dispense: true`): atomically locks `prescription_items.unit_sell_price` (`INTEGER >= 0`).
  - `GET /api/prescriptions/:id`: for `apoteker`/`admin`, returns `{ ...prescription, total_sell_price, has_unpriced_items, items: [{ ...item, unit_sell_price, subtotal }] }`; for `dokter`, omits all four price fields.
  - `GET /api/prescriptions/:id/etiket`: for `apoteker`/`admin`, each item includes `{ unitSellPrice, quantityBaseUnit, baseUnit, subtotal }`; for `dokter`, omits all four keys.

- [ ] **Step 1: Write failing integration tests in `server/test/integration/auditRemediation.test.js`**

Update `user_version` assertion at line 821 to `5`, update Suite 11's role-privacy test (`should expose buy_price & sell_price to admin, sell_price-only to apoteker, and omit both for dokter`), and append two new tests to Suite 11:
1. `should lock unit_sell_price snapshot at dispense (including locked Rp 0), keep legacy NULL fallback, and hide prices from dokter on prescription/etiket`:
   - Set Med 1 `sell_price = 750`, Med 2 `sell_price = 0`.
   - Create standard prescription (Dokter) with Med 1 (`1 Strip` = `10 Butir`) and Med 2 (`5 Butir`).
   - Verify `GET /api/prescriptions/:id` as `dokter` omits `total_sell_price`, `has_unpriced_items`, `items[].unit_sell_price`, and `items[].subtotal`; `GET /api/prescriptions/:id/etiket` as `dokter` omits `unitSellPrice` and `subtotal`.
   - Verify `GET /api/prescriptions/:id` as `apoteker` returns `unit_sell_price = 750`, `subtotal = 7500` for Med 1, `unit_sell_price = 0`, `subtotal = 0` for Med 2, `total_sell_price = 7500`, `has_unpriced_items = true`.
   - Admin updates Med 1 `sell_price = 800` BEFORE dispense -> pending `GET /api/prescriptions/:id` as `apoteker` reflects `800` & `total_sell_price = 8000`.
   - Apoteker dispenses (`POST /api/prescriptions/:id/dispense`).
   - Admin updates Med 1 `sell_price = 1200` and Med 2 `sell_price = 900` AFTER dispense -> `GET /api/prescriptions/:id` and `GET /api/prescriptions/:id/etiket` as `apoteker` MUST STILL return Med 1 `800` (`subtotal = 8000`) and Med 2 `0` (`subtotal = 0`, locked at Rp 0!), `total_sell_price = 8000`.
   - Manually set a completed item's `unit_sell_price = NULL` to simulate a pre-v5 legacy row -> verify `GET /api/prescriptions/:id/etiket` falls back cleanly to current `medicines.sell_price` (`1200`).
2. `should lock unit_sell_price snapshot on OTC direct_dispense and return accurate receipt pricing`:
   - Set Med 1 `sell_price = 600`.
   - Apoteker creates OTC prescription with `direct_dispense: true` (`2 Strip` = `20 Butir`).
   - Admin immediately changes Med 1 `sell_price = 1000`.
   - Verify `GET /api/prescriptions/:id/etiket` as `apoteker` returns `unitSellPrice = 600`, `quantityBaseUnit = 20`, `baseUnit = 'Butir'`, `subtotal = 12000`.

- [ ] **Step 2: Run backend tests to verify the new tests fail**

Run: `cd D:\Project\klinik_Almedika\server; npm test`
Expected: FAIL (`user_version` 4 vs 5, `apoteker` missing `sell_price`, missing snapshot column/fields).

- [ ] **Step 3: Implement schema migration v5 in `server/src/config/database.js`**

- Set `CURRENT_SCHEMA_VERSION = 5`.
- Add `unit_sell_price INTEGER DEFAULT NULL CHECK (unit_sell_price IS NULL OR unit_sell_price >= 0)` to `prescription_items` table DDL.
- Extend early-return guard in `initSchema()` with `hasCol('prescription_items', 'unit_sell_price')`.
- Inside `runMigration`, add `if (!hasCol('prescription_items', 'unit_sell_price')) db.exec('ALTER TABLE prescription_items ADD COLUMN unit_sell_price INTEGER DEFAULT NULL CHECK (unit_sell_price IS NULL OR unit_sell_price >= 0)');`.

- [ ] **Step 4: Implement atomic price snapshot lock in `server/src/services/fefoService.js`**

- Add precompiled statement `stmtLockItemSellPrices`:
  ```sql
  UPDATE prescription_items
  SET unit_sell_price = COALESCE(
    (SELECT sell_price FROM medicines WHERE id = prescription_items.medicine_id),
    0
  )
  WHERE prescription_id = ? AND unit_sell_price IS NULL
  ```
- Execute `stmtLockItemSellPrices.run(prescriptionId)` inside `dispensePrescriptionFEFO`'s `.immediate()` transaction right before `stmtUpdateRxStatus.run(prescriptionId)`.

- [ ] **Step 5: Implement role-gated sell_price projection & socket broadcast in `server/src/controllers/medicineController.js`**

- Create small helper `getMedicinePriceColumns(role)`: returns `'v.buy_price, v.sell_price,'` (or without alias) for `'admin'`, `'v.sell_price,'` for `'apoteker'`, and `''` otherwise. Use in both `getMedicines` and `getMedicineById`.
- In `updateMedicine`, after `updateTx.immediate()`, emit `stock:updated` if `req.app.get('io')` has `emit`.

- [ ] **Step 6: Implement role-gated prescription & etiket pricing in `server/src/controllers/prescriptionController.js`**

- In `getPrescriptionById`: compute `const canViewSellPrice = req.user?.role === 'apoteker' || req.user?.role === 'admin'`. When true, include `COALESCE(pi.unit_sell_price, m.sell_price, 0) AS unit_sell_price` in the item query, attach integer `subtotal = quantity_base_unit * unit_sell_price` per item, and attach `total_sell_price` + `has_unpriced_items` on `data`. When false (`dokter`), omit all four pricing fields.
- In `getEtiketData`: select `pi.quantity_base_unit`, `m.base_unit`, and `COALESCE(pi.unit_sell_price, m.sell_price, 0) AS unit_sell_price`. When `canViewSellPrice` is true, include `unitSellPrice`, `quantityBaseUnit`, `baseUnit`, and `subtotal` on each returned etiket item; when false (`dokter`), omit them.

- [ ] **Step 7: Run full backend test suite to verify Task 1 passes**

Run: `cd D:\Project\klinik_Almedika\server; npm test`
Expected: PASS (all suites green, 0 failures).

---

### Task 2: Pharmacist OTC Catalog, Cart Subtotals & Live Total Bar

**Files:**
- Modify: `client/src/hooks/usePrescriptionCart.js:45-60`
- Modify: `client/src/components/clinical/MedicineCatalogPicker.jsx:15-30,165-189`
- Modify: `client/src/components/clinical/PrescriptionItemCard.jsx:4-41,100-107`
- Modify: `client/src/components/pharmacy/OtcPrescriptionView.jsx:1-25,193-206,340-460`

**Interfaces:**
- Consumes: `med.sell_price` from `GET /api/medicines` (Task 1) and `formatRupiah` from `client/src/utils/brandConfig.js`.
- Produces:
  - `MedicineCatalogPicker({ ..., showPrice = false })`
  - `PrescriptionItemCard({ ..., showPrice = false, unitSellPrice })`
  - Live OTC cart subtotal/total calculation in `OtcPrescriptionView`.

- [ ] **Step 1: Carry `sell_price` in `client/src/hooks/usePrescriptionCart.js`**

Store `sell_price: Number(med.sell_price) || 0` on newly added cart items inside `addMedicine`.

- [ ] **Step 2: Add opt-in `showPrice` display to `client/src/components/clinical/MedicineCatalogPicker.jsx`**

- Import `formatRupiah` from `../../utils/brandConfig`.
- Add prop `showPrice = false`.
- When `showPrice` is true, display sell price cleanly inside the bottom row (stacked with stock breakdown on left so button never wraps):
  - If `(Number(med.sell_price) || 0) > 0`: `{formatRupiah(med.sell_price)} /{med.base_unit}` (`font-semibold text-slate-900 tabular-nums`).
  - Else: `Harga belum diatur` (`text-slate-500`).
- Confirm `DoctorPortal` does NOT pass `showPrice` so Doctor view remains unchanged.

- [ ] **Step 3: Add opt-in `showPrice` & `unitSellPrice` subtotal row to `client/src/components/clinical/PrescriptionItemCard.jsx`**

- Import `formatRupiah` from `../../utils/brandConfig`.
- Add props `showPrice = false` and `unitSellPrice`.
- Resolve `resolvedPrice = Number(unitSellPrice ?? item.sell_price) || 0` and `subtotal = resolvedPrice * (Number(item.quantity_base_unit) || 0)`.
- When `showPrice` is true, render a compact neutral bar below the unit/qty/conversion grid:
  - If `resolvedPrice > 0`: left `@ {formatRupiah(resolvedPrice)} /{item.base_unit}`, right `{formatRupiah(subtotal)}` (`font-bold text-slate-900 tabular-nums`).
  - Else: `Harga belum diatur` (`text-xs text-slate-500`).

- [ ] **Step 4: Wire live prices & Total Harga Obat summary in `client/src/components/pharmacy/OtcPrescriptionView.jsx`**

- Import `formatRupiah` from `../../utils/brandConfig`.
- Build `priceByMedId = useMemo(() => new Map(medicines.map((m) => [m.id, Number(m.sell_price) || 0])), [medicines])` so Admin socket updates sync immediately.
- Compute `{ totalSellPrice, hasUnpricedItems }` via `useMemo` over `cart.items` using `priceByMedId.get(item.medicine_id) ?? item.sell_price ?? 0`.
- Pass `showPrice` to `MedicineCatalogPicker` and `showPrice` + `unitSellPrice` to each `PrescriptionItemCard`.
- When `cart.items.length > 0`, render a quiet neutral summary strip (`bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5`) directly above the action buttons:
  - Label `Total Harga Obat` (plus compact muted line `Sebagian obat belum diatur harganya` only when `hasUnpricedItems && totalSellPrice > 0`).
  - Value `{totalSellPrice > 0 ? formatRupiah(totalSellPrice) : 'Belum diatur'}` (`text-base font-bold text-[#0f3d6b] tabular-nums`).
- On the mobile sticky `"Obat di Keranjang"` button, show `{formatRupiah(totalSellPrice)}` next to `"Lanjut"` when `totalSellPrice > 0`.

- [ ] **Step 5: Run frontend lint & build to verify Task 2 compiles cleanly**

Run: `cd D:\Project\klinik_Almedika\client; npm run lint; npm run build`
Expected: `Found 0 warnings and 0 errors`, Vite build succeeds.

---

### Task 3: Pharmacist Queue Detail Pricing & Thermal Receipt Pricing + Toggle (`80mm`/`58mm`)

**Files:**
- Modify: `client/src/pages/pharmacy/PharmacyPortal.jsx:28,221-241,590-628`
- Modify: `client/src/components/pharmacy/EtiketModal.jsx:1-60,148-241,346-560`

**Interfaces:**
- Consumes: `GET /api/prescriptions/:id` (`total_sell_price`, `has_unpriced_items`, `items[].unit_sell_price`, `items[].subtotal`) and `GET /api/prescriptions/:id/etiket` (`unitSellPrice`, `quantityBaseUnit`, `baseUnit`, `subtotal`) from Task 1.
- Produces: Complete Pharmacist queue pricing display + thermal receipt itemized/total pricing with `Harga` toggle in `EtiketModal`.

- [ ] **Step 1: Add per-item pricing, Total Harga Obat summary & post-dispense detail reload in `client/src/pages/pharmacy/PharmacyPortal.jsx`**

- Import `formatRupiah` from `../../utils/brandConfig`.
- In `handleDispense`, after `await api.dispensePrescription(rxId)`, call `loadRxDetail(rxId)` so the displayed prescription reflects the newly locked `unit_sell_price` snapshot immediately.
- Inside each item card in `Daftar Obat Resep`, when `typeof item.unit_sell_price === 'number'`, display a compact line below `Kebutuhan`:
  - If `item.unit_sell_price > 0`: `{formatRupiah(item.unit_sell_price)} /{item.base_unit}` · bold subtotal `{formatRupiah(item.subtotal ?? item.quantity_base_unit * item.unit_sell_price)}` (`tabular-nums`).
  - Else: `Harga belum diatur` (`text-slate-500`).
- Below the items list (before the action bar), when `typeof selectedRx.total_sell_price === 'number'`, render a quiet neutral summary strip (`bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2`):
  - Left: `Total Harga Obat` (+ compact muted text `Sebagian obat belum diatur harganya` if `selectedRx.has_unpriced_items && selectedRx.total_sell_price > 0`).
  - Right: `{selectedRx.total_sell_price > 0 ? formatRupiah(selectedRx.total_sell_price) : 'Belum diatur'}` (`text-base font-bold text-[#0f3d6b] tabular-nums`).

- [ ] **Step 2: Add thermal receipt pricing & `"Harga"` toggle to `client/src/components/pharmacy/EtiketModal.jsx`**

- Import `formatRupiah` from `../../utils/brandConfig`.
- Add `showPrice` state (`useState(true)`), reset to `true` alongside `viewMode`/`filterType` whenever `sessionKey` changes.
- Compute `hasAnyPricedItem = Array.isArray(etiketData) && etiketData.some((it) => Number(it.unitSellPrice) > 0)`.
- Pass `showPrice={showPrice && hasAnyPricedItem}` into `ThermalReceiptContent` (both modal preview and `#etiket-print-root` print portal).
- In the modal control bar, strictly when `viewMode === 'receipt' && hasAnyPricedItem`, render a compact pill toggle button (`data-testid="toggle-receipt-price"`, `aria-pressed={showPrice}`):
  - Label: `Harga` (active `#155ea3` text-white / inactive `bg-white border-slate-300 text-slate-700`, matching `80mm`/`58mm` styling).
  - Never render this toggle in `viewMode === 'labels'`.
- Inside `ThermalReceiptContent` (`viewMode === 'receipt'` only):
  - Compute `totalSellPrice` (`items.reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0)`) and `hasUnpricedItem` (`items.some((it) => (Number(it.unitSellPrice) || 0) === 0)`).
  - Inside each item block, directly below the `Nama Obat & Jumlah` row, when `showPrice`:
    - If `Number(item.unitSellPrice) > 0`: `flex flex-wrap items-baseline justify-between gap-x-2 tabular-nums` with `${item.quantityBaseUnit} ${item.baseUnit} x ${formatRupiah(item.unitSellPrice)}` on the left (`text-slate-700 ${subText}`) and `${formatRupiah(item.subtotal)}` on the right (`font-bold text-slate-950`).
    - Else: left `Harga belum diatur` (`text-slate-600 ${subText}`), right `-`.
  - In the bottom summary block (right above `Total Item` / `Apoteker`), when `showPrice`:
    - Render bold total row (`flex justify-between gap-2 font-extrabold text-slate-950 pb-1.5 mb-1 border-b border-dashed border-slate-700 tabular-nums`): `TOTAL HARGA OBAT` on left, `{formatRupiah(totalSellPrice)}` on right.
    - If `hasUnpricedItem`, add 1 line `* Sebagian item belum memiliki harga.` in `text-slate-700 ${subText}`.
- Mode `labels` remains 100% unchanged and price-free.

- [ ] **Step 3: Run frontend lint & build to verify Task 3 compiles cleanly**

Run: `cd D:\Project\klinik_Almedika\client; npm run lint; npm run build`
Expected: `Found 0 warnings and 0 errors`, Vite build succeeds.

---

### Task 4: Full Verification (Backend Tests, Lint, Build & Playwright Visual/E2E Audit)

**Files:**
- Scratch test script: `C:\Users\Rubby\.gemini\antigravity-cli\brain\3a7a65b4-4124-4c96-9ffe-b35af3dfc91c\scratch\verify_pharmacy_pricing.py`

**Interfaces:**
- Verifies all deliverables from Tasks 1–3 end-to-end against an isolated backup copy of `klinik_almedika.db`.

- [ ] **Step 1: Run complete backend test suite, frontend lint, and production Vite build**

Run:
- `cd D:\Project\klinik_Almedika\server; npm test`
- `cd D:\Project\klinik_Almedika\client; npm run lint; npm run build`
Expected: All backend tests PASS (`0` failed), `oxlint` reports `0 warnings and 0 errors`, `vite build` exits `0`.

- [ ] **Step 2: Run Playwright E2E & visual audit across Desktop `1280px`, Mobile `390px`, and Thermal `80mm`/`58mm`**

Write and execute `verify_pharmacy_pricing.py` against an isolated temp DB copy with seeded sell prices on at least 2 medicines:
1. **Desktop `1280px` Apoteker OTC (`OtcPrescriptionView`):**
   - Verify medicine cards display `Rp ... /<unit>` and never display `buy_price` / `Beli`.
   - Add 2 items (1 priced, 1 unpriced or 2 priced), verify item subtotal updates live when changing unit/qty and `Total Harga Obat` matches exact sum.
   - Click `Serahkan Langsung (FEFO)`, open `Cetak Struk`, assert `TOTAL HARGA OBAT` and itemized `x Rp` appear in `80mm` and `58mm` modes; capture screenshots (`otc_pricing_desktop.png`, `receipt_80mm_priced.png`, `receipt_58mm_priced.png`).
   - Toggle `"Harga"` OFF -> assert `TOTAL HARGA OBAT` disappears from receipt (`receipt_80mm_hidden.png`).
   - Switch to `Label Per Obat` -> assert toggle disappears and no `Rp ` appears on labels.
2. **Desktop `1280px` Apoteker Antrean Resep (`PharmacyPortal`):**
   - Open completed/pending prescription detail -> assert per-item price/subtotal and `Total Harga Obat` render cleanly with `0px` overflow (`pharmacy_queue_pricing.png`).
3. **Desktop `1280px` Dokter Portal:**
   - Verify catalog cards & prescription pad show ZERO prices (`Rp` absent from catalog/cart).
4. **Mobile `390px` Apoteker OTC & Queue:**
   - Assert `0px` horizontal overflow (`mobile_otc_pricing.png`) and `0` console/page errors.

- [ ] **Step 3: Visually inspect captured screenshots via `read_file`**

Verify alignment, contrast, no clipping on `80mm`/`58mm` thermal receipts, and clean Quiet Clinical layout on desktop and mobile.
