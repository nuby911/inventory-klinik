# Admin Medicine Pricing, UI Subtitle Cleanup & Direct Pharmacy Dispensing Implementation Plan

**Goal:** Add Admin-only `buy_price` / `sell_price` tracking & inventory valuation, remove static explanatory subtitles/helper texts across the UI, and remove the 5-Benar verification checklist in Pharmacy dispensing.

**Architecture:** Atomic SQLite migration (`user_version = 3`) adds `buy_price` and `sell_price` (integer Rupiah per `base_unit`, `>= 0`) to `medicines` and `v_medicine_sellable_stock`. `medicineController` enforces Admin-only projection of price fields; `reportController` computes sellable-only inventory valuation. Frontend adds a unit-converting price section in `AddMedicineModal`, price display in `MedicineCatalogTab`, valuation cards/table/CSV/A4 in Logistics Report, removes static subtitles/helpers across views/modals, and enables 1-click dispensing in `PharmacyPortal`.

**Tech Stack:** Express 5, `better-sqlite3`, Node `node:test`, React 19, Vite 8, Tailwind CSS v4, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-admin-pricing-ui-cleanup-design.md`

---

### Task 1: Backend Schema v3, Admin-Only Price API & Logistics Valuation (TDD)
- **Files:** `server/src/config/database.js`, `server/src/controllers/medicineController.js`, `server/src/controllers/reportController.js`, `server/test/integration/auditRemediation.test.js`
- **Steps:**
  1. Write failing integration tests covering `user_version = 3`, price create/update/validation (`400` on negative/float/NaN), RBAC price omission for `dokter`/`apoteker`, and sellable-only valuation in `GET /api/reports/logistics`.
  2. Bump `CURRENT_SCHEMA_VERSION = 3` in `database.js`, add `buy_price`/`sell_price` columns (`INTEGER NOT NULL DEFAULT 0 CHECK (... >= 0)`), and expose them in `v_medicine_sellable_stock`.
  3. Add `parsePriceField` & role-gated projection (`req.user?.role === 'admin'`) in `medicineController.js`.
  4. Add valuation metrics & per-medicine values in `reportController.js` (`getLogisticsReport`).
  5. Run `npm test` in `server/` — all tests must pass.

### Task 2: Frontend Rupiah Formatter, Admin Pricing Calculator & Catalog Display
- **Files:** `client/src/utils/brandConfig.js`, `client/src/pages/admin/AdminPortal.jsx`, `client/src/pages/admin/components/AddMedicineModal.jsx`, `client/src/pages/admin/components/MedicineCatalogTab.jsx`
- **Steps:**
  1. Export cached `formatRupiah(value)` from `brandConfig.js`.
  2. Wire `buy_price` & `sell_price` in `AdminPortal.jsx` (`DEFAULT_NEW_MED_FORM`, `openEditMedModal`, `handleAddMedicineSubmit`).
  3. Add unit-selectable (`base_unit` / `Strip` / `Box`) price inputs, live margin (`Rp` & `%`), pack price preview, and non-blocking low-sell-price warning in `AddMedicineModal.jsx`.
  4. Display Buy/Sell price & margin (or `"Belum diatur"`) in desktop table and mobile cards of `MedicineCatalogTab.jsx`.

### Task 3: Logistics Report Valuation (Screen, CSV & A4 Print)
- **Files:** `client/src/components/common/LogisticsReportView.jsx`, `client/src/components/common/OfficialLogisticsPrintSheet.jsx`
- **Steps:**
  1. Add **Ringkasan Valuasi Aset Gudang** panel + unpriced warning + per-item price/value columns + CSV valuation columns in `LogisticsReportView.jsx`.
  2. Add monochrome valuation summary & table value columns + totals row in `OfficialLogisticsPrintSheet.jsx`.

### Task 4: Global Static Subtitle/Helper Cleanup & Direct Pharmacy Dispensing
- **Files:** `TopBar.jsx`, `DashboardAnalytics.jsx`, `ReportRecapView.jsx`, `LogisticsReportView.jsx`, `StockAlertsTab.jsx`, `RestockBatchesTab.jsx`, `DoctorHistoryTab.jsx`, `PharmacyPortal.jsx`, `OtcPrescriptionView.jsx`, `LoginPage.jsx`, `AddMedicineModal.jsx`, `RestockBatchModal.jsx`, `NewPatientModal.jsx`, `UserModal.jsx`, `ChangePasswordModal.jsx`, `EtiketModal.jsx`, `RackDetailModal.jsx`
- **Steps:**
  1. Remove static `tabInfo.desc` in `TopBar.jsx` and update pharmacist shortcut label.
  2. Remove static section subtitle `<p>` blocks, generic modal `subtitle` props, and static input helper texts across all listed files while preserving dynamic data subtitles, clinical alerts, and validation messages.
  3. Remove `EMPTY_CHECKLIST`, `FIVE_RIGHTS`, checklist state/JSX, and button lock in `PharmacyPortal.jsx` so dispensing button is immediately clickable for `pending` / `preparing`.

### Task 5: Full Verification (Tests, Lint, Build, Playwright & Visual Audit)
- Run `server/npm test`, `client/npm run lint`, `client/npm run build`, and Playwright end-to-end checks on desktop (`1280px`) and mobile (`390px`) against temp DB copy.
