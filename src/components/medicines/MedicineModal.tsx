import React, { useEffect, useState } from 'react';
import { AlertCircle, Plus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

interface MedicineModalProps {
  open: boolean;
  initialData?: any | null;
  familyMembers: any[];
  onClose: () => void;
  onSave: (payload: any) => Promise<void>;
}

const MEDICINE_TYPES = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Drops', 'Other'];
const FREQUENCIES = [
  'Once Daily',
  'Twice Daily',
  'Three Times Daily',
  'Four Times Daily',
  'As Needed',
  'Custom',
];

export function MedicineModal({ open, initialData, familyMembers, onClose, onSave }: MedicineModalProps) {
  const [medicineName, setMedicineName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [familyMemberId, setFamilyMemberId] = useState('');
  const [dosage, setDosage] = useState('');
  const [quantityPerDose, setQuantityPerDose] = useState('1');
  const [medicineType, setMedicineType] = useState('Tablet');
  const [instructions, setInstructions] = useState('');
  const [frequency, setFrequency] = useState('Once Daily');
  const [doseTimes, setDoseTimes] = useState<string[]>(['08:00']);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [totalStock, setTotalStock] = useState('30');
  const [remainingStock, setRemainingStock] = useState('30');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [isActive, setIsActive] = useState(true);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setFormError('');
    const todayIso = new Date().toISOString().slice(0, 10);
    if (initialData) {
      setMedicineName(initialData.medicineName || '');
      setGenericName(initialData.genericName || '');
      setFamilyMemberId(initialData.familyMemberId || familyMembers[0]?.id || '');
      setDosage(initialData.dosage || '');
      setQuantityPerDose(String(initialData.quantityPerDose ?? 1));
      setMedicineType(initialData.medicineType || 'Tablet');
      setInstructions(initialData.instructions || '');
      setFrequency(initialData.frequency || 'Once Daily');
      setDoseTimes(initialData.doseTimes?.length ? initialData.doseTimes : ['08:00']);
      setStartDate(initialData.startDate ? new Date(initialData.startDate).toISOString().slice(0, 10) : todayIso);
      setEndDate(initialData.endDate ? new Date(initialData.endDate).toISOString().slice(0, 10) : '');
      setTotalStock(String(initialData.totalStock ?? 30));
      setRemainingStock(String(initialData.remainingStock ?? 30));
      setLowStockThreshold(String(initialData.lowStockThreshold ?? 5));
      setIsActive(initialData.isActive !== undefined ? Boolean(initialData.isActive) : true);
      setNotes(initialData.notes || '');
    } else {
      setMedicineName('');
      setGenericName('');
      setFamilyMemberId(familyMembers[0]?.id || '');
      setDosage('');
      setQuantityPerDose('1');
      setMedicineType('Tablet');
      setInstructions('');
      setFrequency('Once Daily');
      setDoseTimes(['08:00']);
      setStartDate(todayIso);
      setEndDate('');
      setTotalStock('30');
      setRemainingStock('30');
      setLowStockThreshold('5');
      setIsActive(true);
      setNotes('');
    }
  }, [initialData, open, familyMembers]);

  const handleFrequencyChange = (val: string) => {
    setFrequency(val);
    if (val === 'Once Daily') setDoseTimes(['08:00']);
    else if (val === 'Twice Daily') setDoseTimes(['08:00', '20:00']);
    else if (val === 'Three Times Daily') setDoseTimes(['08:00', '14:00', '20:00']);
    else if (val === 'Four Times Daily') setDoseTimes(['07:00', '12:00', '17:00', '22:00']);
  };

  const addDoseTime = () => setDoseTimes((prev) => [...prev, '12:00']);
  const removeDoseTime = (idx: number) => {
    if (doseTimes.length <= 1) return;
    setDoseTimes((prev) => prev.filter((_, i) => i !== idx));
  };
  const updateDoseTime = (idx: number, value: string) => {
    setDoseTimes((prev) => prev.map((t, i) => (i === idx ? value : t)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (medicineName.trim().length < 2) {
      setFormError('Medicine name must be at least 2 characters.');
      return;
    }
    if (!familyMemberId) {
      setFormError('Please select a family member.');
      return;
    }
    if (!dosage.trim()) {
      setFormError('Please specify the dosage.');
      return;
    }
    if (doseTimes.length === 0 || doseTimes.some((t) => !/^\d{2}:\d{2}$/.test(t))) {
      setFormError('Please provide valid scheduled dose times.');
      return;
    }
    if (endDate && startDate && endDate < startDate) {
      setFormError('End date cannot be earlier than start date.');
      return;
    }
    if (Number(totalStock) < 0 || Number(remainingStock) < 0 || Number(lowStockThreshold) < 0) {
      setFormError('Stock values cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        medicineName: medicineName.trim(),
        genericName: genericName.trim(),
        familyMemberId,
        dosage: dosage.trim(),
        quantityPerDose: Number(quantityPerDose) || 1,
        medicineType,
        instructions: instructions.trim(),
        frequency,
        doseTimes,
        startDate,
        endDate: endDate || null,
        totalStock: Number(totalStock),
        remainingStock: Number(remainingStock),
        lowStockThreshold: Number(lowStockThreshold),
        isActive,
        notes: notes.trim(),
      });
      onClose();
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save medicine.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl mm-surface p-6 shadow-2xl my-8"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-white/[0.06]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {initialData ? 'Edit Medicine' : 'Add New Medicine'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Medicine Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={medicineName}
                    onChange={(e) => setMedicineName(e.target.value)}
                    placeholder="e.g. Metformin XR"
                    className="mm-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Generic Name (optional)
                  </label>
                  <input
                    type="text"
                    value={genericName}
                    onChange={(e) => setGenericName(e.target.value)}
                    placeholder="e.g. Metformin Hydrochloride"
                    className="mm-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Family Member *
                  </label>
                  <select
                    required
                    value={familyMemberId}
                    onChange={(e) => setFamilyMemberId(e.target.value)}
                    className="mm-input px-3 py-2"
                  >
                    {familyMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.relationship})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Medicine Type *
                  </label>
                  <select
                    value={medicineType}
                    onChange={(e) => setMedicineType(e.target.value)}
                    className="mm-input px-3 py-2"
                  >
                    {MEDICINE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Dosage *
                  </label>
                  <input
                    type="text"
                    required
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="e.g. 500 mg or 10 ml"
                    className="mm-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Units Deducted Per Dose
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="50"
                    required
                    value={quantityPerDose}
                    onChange={(e) => setQuantityPerDose(e.target.value)}
                    className="mm-input px-3 py-2 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Frequency *
                  </label>
                  <select
                    value={frequency}
                    onChange={(e) => handleFrequencyChange(e.target.value)}
                    className="mm-input px-3 py-2"
                  >
                    {FREQUENCIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Instructions
                  </label>
                  <input
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="e.g. Take after meals"
                    className="mm-input px-3 py-2"
                  />
                </div>
              </div>

              {/* Dose Times */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Scheduled Dose Times *
                  </span>
                  <button
                    type="button"
                    onClick={addDoseTime}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add time</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {doseTimes.map((time, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 bg-slate-50/80 dark:bg-[#081120] border border-slate-200 dark:border-white/[0.1] rounded-lg px-2.5 py-1.5"
                    >
                      <input
                        type="time"
                        required
                        value={time}
                        onChange={(e) => updateDoseTime(idx, e.target.value)}
                        className="bg-transparent text-sm font-mono text-slate-900 dark:text-white outline-none"
                      />
                      {doseTimes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeDoseTime(idx)}
                          aria-label="Remove dose time"
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mm-input px-3 py-2 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    End Date (optional)
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mm-input px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Initial / Total Stock *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={totalStock}
                    onChange={(e) => {
                      setTotalStock(e.target.value);
                      if (!initialData) setRemainingStock(e.target.value);
                    }}
                    className="mm-input px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Remaining Stock *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={remainingStock}
                    onChange={(e) => setRemainingStock(e.target.value)}
                    className="mm-input px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Low Stock Threshold *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="mm-input px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 text-teal-600 focus:ring-teal-500"
                  />
                  <span>Prescription Active</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Pharmacy notes, doctor details, or side-effect precautions..."
                  className="mm-input px-3 py-2"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button type="button" onClick={onClose} className="mm-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="mm-btn-primary">
                  {saving ? 'Saving...' : initialData ? 'Update Medicine' : 'Save Medicine'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
