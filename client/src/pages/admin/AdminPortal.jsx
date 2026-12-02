import React, { useState, useEffect, useCallback, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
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
import FeedbackBanner from '../../components/ui/FeedbackBanner';

const DEFAULT_NEW_MED_FORM = {
  name: '',
  code: '',
  category: 'padat',
  base_unit: 'Tablet',
  large_unit_name: 'Box',
  strip_ratio: 10,
  box_ratio: 100,
  rack_location: 'Rak A-01',
  min_stock_alert: 10,
  buy_price: 0,
  sell_price: 0,
  contraindications: ''
};

export default function AdminPortal({ activeSubTab }) {
  const { socket } = useSocket();
  const needsInventory = activeSubTab !== 'user_management';

  const [medicines, setMedicines] = useState([]);
  const [batches, setBatches] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [loading, setLoading] = useState(needsInventory);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');

  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [selectedMedForRestock, setSelectedMedForRestock] = useState(null);
  const [addMedModalOpen, setAddMedModalOpen] = useState(false);
  const [editingMedId, setEditingMedId] = useState(null);
  const [selectedRackDetail, setSelectedRackDetail] = useState(null);
  const [isSubmittingRestock, setIsSubmittingRestock] = useState(false);
  const [isSubmittingMed, setIsSubmittingMed] = useState(false);
  const feedbackTimerRef = useRef(null);
  const liveTimerRef = useRef(null);
  const hasLoadedInventoryRef = useRef(false);

  const showFeedback = useCallback((type, message, autoDismissMs = 0) => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    setFeedback({ type, message });
    if (autoDismissMs > 0) {
      feedbackTimerRef.current = setTimeout(() => {
        setFeedback(null);
        feedbackTimerRef.current = null;
      }, autoDismissMs);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      if (liveTimerRef.current) clearTimeout(liveTimerRef.current);
    };
  }, []);

  const [restockForm, setRestockForm] = useState({
    batch_number: '',
    expired_date: '',
    unit_selected: '',
    quantity_input: 5,
    rack_location: ''
  });

  const [newMedForm, setNewMedForm] = useState(DEFAULT_NEW_MED_FORM);

  const fetchInventoryBundle = useCallback(async () => {
    const [medsRes, batchRes, kpiRes] = await Promise.all([
      api.getMedicines(),
      api.getBatches(),
      api.getMedicineKpis()
    ]);
    return {
      medicines: Array.isArray(medsRes.data) ? medsRes.data : [],
      batches: Array.isArray(batchRes.data) ? batchRes.data : [],
      kpis: kpiRes.data || null
    };
  }, []);

  useEffect(() => {
    if (!needsInventory || hasLoadedInventoryRef.current) return undefined;
    let active = true;
    setLoading(true);
    fetchInventoryBundle()
      .then((res) => {
        if (!active) return;
        hasLoadedInventoryRef.current = true;
        setMedicines(res.medicines);
        setBatches(res.batches);
        setKpis(res.kpis);
      })
      .catch((err) => {
        console.error('Gagal mengambil data inventori:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [needsInventory, fetchInventoryBundle]);

  const loadAllData = useCallback(async () => {
    clearTimeout(liveTimerRef.current);
    setRefreshing(true);
    try {
      const res = await fetchInventoryBundle();
      hasLoadedInventoryRef.current = true;
      setMedicines(res.medicines);
      setBatches(res.batches);
      setKpis(res.kpis);
    } catch (err) {
      console.error('Gagal memperbarui data inventori:', err);
    } finally {
      setRefreshing(false);
    }
  }, [fetchInventoryBundle]);

  useEffect(() => {
    if (!socket || !needsInventory) return undefined;
    let active = true;
    const handleLiveRefresh = () => {
      clearTimeout(liveTimerRef.current);
      liveTimerRef.current = setTimeout(() => {
        fetchInventoryBundle()
          .then((res) => {
            if (!active) return;
            setMedicines(res.medicines);
            setBatches(res.batches);
            setKpis(res.kpis);
          })
          .catch(() => {});
      }, 300);
    };

    socket.on('stock:updated', handleLiveRefresh);
    socket.on('prescription:dispensed', handleLiveRefresh);

    return () => {
      active = false;
      clearTimeout(liveTimerRef.current);
      socket.off('stock:updated', handleLiveRefresh);
      socket.off('prescription:dispensed', handleLiveRefresh);
    };
  }, [socket, needsInventory, fetchInventoryBundle]);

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

    setNewMedForm((prev) => ({
      ...prev,
      category: newCat,
      base_unit: editingMedId ? prev.base_unit : defaultBase,
      large_unit_name: editingMedId ? prev.large_unit_name : 'Box',
      strip_ratio: defaultStrip,
      box_ratio: defaultBox,
      rack_location: editingMedId ? prev.rack_location : defaultRack,
      code: editingMedId ? prev.code : generateMedCode(prev.name, newCat)
    }));
  };

  const openAddMedModal = () => {
    setEditingMedId(null);
    setNewMedForm({
      ...DEFAULT_NEW_MED_FORM,
      code: generateMedCode('', 'padat')
    });
    setAddMedModalOpen(true);
  };

  const openEditMedModal = (med) => {
    setEditingMedId(med.id);
    const largeUnit = med.units?.find(
      (u) => !u.is_base_unit && u.conversion_ratio > 1 && u.unit_name.toLowerCase() !== 'strip'
    );
    const stripUnit = med.units?.find((u) => u.unit_name.toLowerCase() === 'strip');
    setNewMedForm({
      name: med.name || '',
      code: med.code || '',
      category: med.category || 'padat',
      base_unit: med.base_unit || 'Tablet',
      large_unit_name: largeUnit ? largeUnit.unit_name : 'Box',
      strip_ratio: stripUnit ? Number(stripUnit.conversion_ratio) : 10,
      box_ratio: largeUnit ? Number(largeUnit.conversion_ratio) : 100,
      rack_location: med.rack_location || 'Rak A-01',
      min_stock_alert: med.min_stock_alert || 10,
      buy_price: Number(med.buy_price) || 0,
      sell_price: Number(med.sell_price) || 0,
      contraindications: med.contraindications || ''
    });
    setAddMedModalOpen(true);
  };

  const openRestock = (med = null) => {
    const targetMed = med || (medicines.length > 0 ? medicines[0] : null);
    setSelectedMedForRestock(targetMed);
    setRestockForm(generateBatchDefaults(targetMed));
    setRestockModalOpen(true);
  };

  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    if (!selectedMedForRestock || isSubmittingRestock) return;
    setIsSubmittingRestock(true);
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
      showFeedback(
        'success',
        res?.message || `Stok batch untuk ${selectedMedForRestock.name} berhasil ditambahkan.`,
        5000
      );
      loadAllData();
    } catch (err) {
      showFeedback('error', 'Gagal menambah batch: ' + err.message);
    } finally {
      setIsSubmittingRestock(false);
    }
  };

  const handleAddMedicineSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingMed) return;
    setIsSubmittingMed(true);
    try {
      const units = [];
      const boxRatio = Number(newMedForm.box_ratio);
      const stripRatio = Number(newMedForm.strip_ratio);
      const largeUnitName = (newMedForm.large_unit_name || 'Box').trim();

      if (newMedForm.category === 'padat') {
        if (boxRatio > 1) units.push({ unit_name: largeUnitName, conversion_ratio: boxRatio });
        if (stripRatio > 1 && stripRatio !== boxRatio) {
          units.push({ unit_name: 'Strip', conversion_ratio: stripRatio });
        }
      } else if (boxRatio > 1) {
        units.push({ unit_name: largeUnitName, conversion_ratio: boxRatio });
      }

      const payload = {
        name: newMedForm.name,
        code: newMedForm.code,
        category: newMedForm.category,
        base_unit: newMedForm.base_unit,
        min_stock_alert: Number(newMedForm.min_stock_alert) || 10,
        rack_location: newMedForm.rack_location,
        contraindications: newMedForm.contraindications,
        buy_price: Math.max(0, Math.round(Number(newMedForm.buy_price) || 0)),
        sell_price: Math.max(0, Math.round(Number(newMedForm.sell_price) || 0)),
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
      showFeedback('success', successMsg, 5000);
      loadAllData();
    } catch (err) {
      showFeedback(
        'error',
        (editingMedId ? 'Gagal memperbarui obat: ' : 'Gagal menambahkan obat: ') + err.message
      );
    } finally {
      setIsSubmittingMed(false);
    }
  };

  return (
    <div className="space-y-4 pb-8">
      <FeedbackBanner
        type={feedback?.type || 'success'}
        message={feedback?.message}
        onDismiss={() => setFeedback(null)}
      />

      {(loading || refreshing) && activeSubTab !== 'user_management' && (
        <div
          role="status"
          className="bg-[#e8f2fc] border border-[#b7d6f4] text-[#0f3d6b] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2"
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
          <span>Menyinkronkan data inventori klinik...</span>
        </div>
      )}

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

      {activeSubTab === 'restock_batches' && (
        <RestockBatchesTab
          batches={batches}
          openRestock={openRestock}
          loadAllData={loadAllData}
        />
      )}

      {activeSubTab === 'logistics_overview' && (
        <RackLayoutTab
          loading={loading || refreshing}
          loadAllData={loadAllData}
          medicines={medicines}
          batches={batches}
          kpis={kpis}
          openRestock={openRestock}
          setSelectedRackDetail={setSelectedRackDetail}
        />
      )}

      {activeSubTab === 'user_management' && <UserManagementTab />}

      <RestockBatchModal
        isOpen={restockModalOpen}
        onClose={() => !isSubmittingRestock && setRestockModalOpen(false)}
        selectedMed={selectedMedForRestock}
        setSelectedMed={setSelectedMedForRestock}
        medicines={medicines}
        restockForm={restockForm}
        setRestockForm={setRestockForm}
        onSubmit={handleRestockSubmit}
        isSubmitting={isSubmittingRestock}
      />

      <AddMedicineModal
        isOpen={addMedModalOpen}
        onClose={() => {
          if (isSubmittingMed) return;
          setAddMedModalOpen(false);
          setEditingMedId(null);
        }}
        newMedForm={newMedForm}
        setNewMedForm={setNewMedForm}
        handleCategoryChange={handleCategoryChange}
        onSubmit={handleAddMedicineSubmit}
        isEditing={Boolean(editingMedId)}
        isSubmitting={isSubmittingMed}
      />

      <RackDetailModal
        selectedRackDetail={selectedRackDetail}
        onClose={() => setSelectedRackDetail(null)}
        openRestock={openRestock}
      />
    </div>
  );
}
