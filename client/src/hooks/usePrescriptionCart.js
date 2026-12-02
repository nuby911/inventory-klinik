import { useState, useCallback, useMemo } from 'react';

export function usePrescriptionCart(defaultDosage = '3 x 1 Tablet Sesudah Makan') {
  const [items, setItems] = useState([]);

  const addMedicine = useCallback(
    (med, { isContraindicated, allergyLabel, onError } = {}) => {
      if (isContraindicated) {
        onError?.(
          `Obat '${med.name}' memiliki kontraindikasi dengan riwayat alergi pasien (${allergyLabel || 'tercatat'}).`
        );
        return false;
      }

      if ((med.total_stock ?? 0) <= 0) {
        onError?.(
          `Stok obat '${med.name}' sedang kosong (0 ${med.base_unit}). Tidak dapat ditambahkan.`
        );
        return false;
      }

      setItems((prev) => {
        const existingIndex = prev.findIndex((i) => i.medicine_id === med.id);
        if (existingIndex !== -1) {
          return prev.map((item, idx) => {
            if (idx !== existingIndex) return item;
            const nextQty = item.quantity_input + 1;
            return {
              ...item,
              quantity_input: nextQty,
              quantity_base_unit: nextQty * item.conversion_ratio
            };
          });
        }

        const availableUnits =
          Array.isArray(med.units) && med.units.length > 0
            ? med.units
            : [{ unit_name: med.base_unit, conversion_ratio: 1, is_base_unit: true }];
        const defaultUnit =
          availableUnits.length > 1 ? availableUnits[1].unit_name : med.base_unit;
        const unitObj =
          availableUnits.find((u) => u.unit_name === defaultUnit) || { conversion_ratio: 1 };

        return [
          ...prev,
          {
            medicine_id: med.id,
            medicine_name: med.name,
            medicine_code: med.code,
            base_unit: med.base_unit,
            sell_price: Number(med.sell_price) || 0,
            unit_selected: defaultUnit,
            conversion_ratio: unitObj.conversion_ratio,
            quantity_input: 1,
            quantity_base_unit: unitObj.conversion_ratio,
            dosage_instruction: defaultDosage,
            notes: '',
            availableUnits
          }
        ];
      });
      return true;
    },
    [defaultDosage]
  );

  const changeQty = useCallback((index, delta) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const nextQty = Math.max(1, item.quantity_input + delta);
        return {
          ...item,
          quantity_input: nextQty,
          quantity_base_unit: nextQty * item.conversion_ratio
        };
      })
    );
  }, []);

  const setQty = useCallback((index, rawValue) => {
    const val = Math.max(1, Number(rawValue) || 1);
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        return {
          ...item,
          quantity_input: val,
          quantity_base_unit: val * item.conversion_ratio
        };
      })
    );
  }, []);

  const changeUnit = useCallback((index, newUnit) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const unitObj =
          item.availableUnits.find((u) => u.unit_name === newUnit) || { conversion_ratio: 1 };
        return {
          ...item,
          unit_selected: newUnit,
          conversion_ratio: unitObj.conversion_ratio,
          quantity_base_unit: item.quantity_input * unitObj.conversion_ratio
        };
      })
    );
  }, []);

  const updateSigna = useCallback((index, signa) => {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, dosage_instruction: signa } : item))
    );
  }, []);

  const removeItem = useCallback((index) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const resetCart = useCallback(() => {
    setItems([]);
  }, []);

  return useMemo(
    () => ({
      items,
      addMedicine,
      changeQty,
      setQty,
      changeUnit,
      updateSigna,
      removeItem,
      resetCart
    }),
    [items, addMedicine, changeQty, setQty, changeUnit, updateSigna, removeItem, resetCart]
  );
}
