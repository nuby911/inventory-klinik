import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';
import { useSocket } from '../../context/useSocket';
import { generateBatchDefaults, generateMedCode } from './components/AdminZoneConfig';
import MedicineCatalogTab from './components/MedicineCatalogTab';
import RestockBatchesTab from './components/RestockBatchesTab';
import RackLayoutTab from './components/RackLayoutTab';
import UserManagementTab from './components/UserManagementTab';
import AddMedicineModal from './components/AddMedicineModal';
import RestockBatchModal from './components/RestockBatchModal';
import RackDetailModal from './components/RackDetailModal';

export default function AdminPortal({ activeSubTab }) {
  const { socket } = useSocket();

  // Inventory & Batch Data State
  const [medicines, setMedicines] = useState([]);
  const [batches, setBatches] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Search & Filter State for Catalog
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');

  // Modals & Active Selections
  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [selectedMedForRestock, setSelectedMedForRestock] = useState(null);
  const [addMedModalOpen, setAddMedModalOpen] = useState(false);
  const [editingMedId, setEditingMedId] = useState(null);
  const [selectedRackDetail, setSelectedRackDetail] = useState(null);

  // Restock Form State
  const [restockForm, setRestockForm] = useState({
    batch_number: '',
    expired_date: '',
    unit_selected: '',
    quantity_input: 5,
    rack_location: ''
  });

  // Add Medicine Form State
  const [newMedForm, setNewMedForm] = useState({
    name: '',
    code: '',
    category: 'padat',
    base_unit: 'Tablet',
    large_unit_name: 'Box',
    strip_ratio: 10,
    box_ratio: 100,
    rack_location: 'Rak A-01',
    min_stock_alert: 20,
    contraindications: ''
  });

  const handleCategoryChange = (newCat) => {
    let defaultBase = 'Tablet';
    let defaultStrip = 10;
    let defaultBox = 100;
    let defaultRack = 'Rak A-01';

    if (newCat === 'cair') {
      defaultBase = 'Botol';
      defaultBox = 24;
      defaultRack = 'Rak C-01';
    } else if (newCat === 'salep') {
      defaultBase = 'Tube';
      defaultBox = 12;
      defaultRack = 'Rak D-01';
    } else if (newCat === 'injeksi') {
      defaultBase = 'Ampul';
      defaultBox = 10;
      defaultRack = 'Rak E-01';
    }

    setNewMedForm(prev => ({
      ...prev,
      category: newCat,
      base_unit: defaultBase,
      large_unit_name: 'Box',
      strip_ratio: defaultStrip,
      box_ratio: defaultBox,
      rack_location: defaultRack,
      code: generateMedCode(prev.name, newCat)
    }));
  };

  const openAddMedModal = () => {
    setEditingMedId(null);
    setNewMedForm({
      name: '',
      code: generateMedCode('', 'padat'),
      category: 'padat',
      base_unit: 'Tablet',
      large_unit_name: 'Box',
      strip_ratio: 10,
      box_ratio: 100,
      rack_location: 'Rak A-01',
      min_stock_alert: 20,
      contraindications: ''
    });
    setAddMedModalOpen(true);
  };

  const openEditMedModal = (med) => {
    setEditingMedId(med.id);
    const largeUnit = med.units?.find(
      u => !u.is_base_unit && u.conversion_ratio > 1 && u.unit_name.toLowerCase() !== 'strip'
    );
    const stripUnit = med.units?.find(u => u.unit_name.toLowerCase() === 'strip');
    setNewMedForm({
      name: med.name || '',
      code: med.code || '',
      category: med.category || 'padat',
      base_unit: med.base_unit || 'Tablet',
      large_unit_name: largeUnit ? largeUnit.unit_name : 'Box',
      strip_ratio: stripUnit ? Number(stripUnit.conversion_ratio) : 10,
      box_ratio: largeUnit ? Number(largeUnit.conversion_ratio) : 100,
      rack_location: med.rack_location || 'Rak A-01',
      min_stock_alert: med.min_stock_alert || 20,
      contraindications: med.contraindications || ''
    });
    setAddMedModalOpen(true);
  };

  const loadAllData = useCallback(async () => {
    try {
      setLoading(true);
      const [medsRes, batchRes, kpiRes] = await Promise.all([
        api.getMedicines(),
        api.getBatches(),
        api.getMedicineKpis()
      ]);
      setMedicines(Array.isArray(medsRes.data) ? medsRes.data : []);
      setBatches(Array.isArray(batchRes.data) ? batchRes.data : []);
      setKpis(kpiRes.data || null);
    } catch (err) {
      console.error('Gagal mengambil data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Real-time synchronization
  useEffect(() => {
    if (!socket) return;
    const handleLiveRefresh = () => {
      loadAllData();
    };

    socket.on('stock:updated', handleLiveRefresh);
    socket.on('prescription:dispensed', handleLiveRefresh);

    return () => {
      socket.off('stock:updated', handleLiveRefresh);
      socket.off('prescription:dispensed', handleLiveRefresh);
    };
  }, [socket, loadAllData]);

  const openRestock = (med = null) => {
    const targetMed = med || (medicines.length > 0 ? medicines[0] : null);
    setSelectedMedForRestock(targetMed);
    setRestockForm(generateBatchDefaults(targetMed));
    setRestockModalOpen(true);
  };

  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    if (!selectedMedForRestock) return;
    try {
      const res = await api.addBatch({
        medicine_id: selectedMedForRestock.id,
        batch_number: restockForm.batch_number,
        expired_date: restockForm.expired_date,
        quantity_input: Number(restockForm.quantity_input),
        unit_selected: restockForm.unit_selected,
        rack_location: restockForm.rack_location || selectedMedForRestock.rack_location
      });
      setRestockModalOpen(false);
      setFeedback({
        type: 'success',
        message: res?.message || `Stok batch untuk ${selectedMedForRestock.name} berhasil ditambahkan.`
      });
      setTimeout(() => setFeedback(null), 4000);
      loadAllData();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: 'Gagal menambah batch: ' + err.message
      });
    }
  };

  const handleAddMedicineSubmit = async (e) => {
    e.preventDefault();
    try {
      const units = [];
      const boxRatio = Number(newMedForm.box_ratio);
      const stripRatio = Number(newMedForm.strip_ratio);
      const largeUnitName = (newMedForm.large_unit_name || 'Box').trim();

      if (newMedForm.category === 'padat') {
        if (boxRatio > 1) units.push({ unit_name: largeUnitName, conversion_ratio: boxRatio });
        if (stripRatio > 1 && stripRatio !== boxRatio) units.push({ unit_name: 'Strip', conversion_ratio: stripRatio });
      } else {
        if (boxRatio > 1) units.push({ unit_name: largeUnitName, conversion_ratio: boxRatio });
      }

      const payload = {
        name: newMedForm.name,
        code: newMedForm.code,
        category: newMedForm.category,
        base_unit: newMedForm.base_unit,
        min_stock_alert: Number(newMedForm.min_stock_alert) || 10,
        rack_location: newMedForm.rack_location,
        contraindications: newMedForm.contraindications,
        units
      };

      if (editingMedId) {
        await api.updateMedicine(editingMedId, payload);
      } else {
        await api.createMedicine(payload);
      }

      const successMsg = editingMedId
        ? `Master obat '${newMedForm.name}' berhasil diperbarui.`
        : `Master obat baru '${newMedForm.name}' berhasil didaftarkan.`;

      setAddMedModalOpen(false);
      setEditingMedId(null);
      setFeedback({ type: 'success', message: successMsg });
      setTimeout(() => setFeedback(null), 4000);
      loadAllData();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: (editingMedId ? 'Gagal memperbarui obat: ' : 'Gagal menambahkan obat: ') + err.message
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* In-app Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between p-3.5 rounded-xl border text-xs font-semibold shadow-2xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-500 hover:text-slate-800 px-1.5 py-0.5 rounded cursor-pointer font-bold"
            aria-label="Tutup pemberitahuan"
          >
            ✕
          </button>
        </div>
      )}

      {/* Live sync progress indicator */}
      {loading && (
        <div className="bg-blue-50 border border-blue-200 text-blue-800 px-3.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-2 animate-pulse shadow-2xs">
          <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin shrink-0" />
          <span>Memperbarui data inventori & audit log...</span>
        </div>
      )}

      {/* SubTab 1: Master Obat & Multi-Satuan */}
      {activeSubTab === 'inventory_master' && (
        <MedicineCatalogTab
          medicines={medicines}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          loadAllData={loadAllData}
          openAddMedModal={openAddMedModal}
          openEditMedModal={openEditMedModal}
          openRestock={openRestock}
        />
      )}

      {/* SubTab 2: Penerimaan Batch (Restock) */}
      {activeSubTab === 'restock_batches' && (
        <RestockBatchesTab
          batches={batches}
          openRestock={openRestock}
          loadAllData={loadAllData}
        />
      )}

      {/* SubTab 3: Tata Letak Rak Fisik & Manajemen Kompartemen */}
      {activeSubTab === 'logistics_overview' && (
        <RackLayoutTab
          loading={loading}
          loadAllData={loadAllData}
          medicines={medicines}
          batches={batches}
          kpis={kpis}
          openRestock={openRestock}
          setSelectedRackDetail={setSelectedRackDetail}
        />
      )}

      {/* SubTab 5: Kelola Staf & Akun Pengguna */}
      {activeSubTab === 'user_management' && (
        <UserManagementTab />
      )}

      {/* Restock Modal */}
      <RestockBatchModal
        isOpen={restockModalOpen}
        onClose={() => setRestockModalOpen(false)}
        selectedMed={selectedMedForRestock}
        setSelectedMed={setSelectedMedForRestock}
        medicines={medicines}
        restockForm={restockForm}
        setRestockForm={setRestockForm}
        onSubmit={handleRestockSubmit}
      />

      {/* Add / Edit Medicine Modal */}
      <AddMedicineModal
        isOpen={addMedModalOpen}
        onClose={() => {
          setAddMedModalOpen(false);
          setEditingMedId(null);
        }}
        newMedForm={newMedForm}
        setNewMedForm={setNewMedForm}
        handleCategoryChange={handleCategoryChange}
        onSubmit={handleAddMedicineSubmit}
        isEditing={Boolean(editingMedId)}
      />

      {/* Detail Kompartemen & Cetak Label Rak Modal */}
      <RackDetailModal
        selectedRackDetail={selectedRackDetail}
        onClose={() => setSelectedRackDetail(null)}
        openRestock={openRestock}
      />
    </div>
  );
}
