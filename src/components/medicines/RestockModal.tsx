import React, { useEffect, useState } from 'react';
import { PackagePlus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

interface RestockModalProps {
  open: boolean;
  medicine: any | null;
  onClose: () => void;
  onRestock: (medicineId: string, quantityAdded: number, notes: string) => Promise<void>;
}

export function RestockModal({ open, medicine, onClose, onRestock }: RestockModalProps) {
  const [quantity, setQuantity] = useState('30');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setQuantity('30');
      setNotes('');
    }
  }, [open, medicine]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medicine) return;
    const qty = Number(quantity);
    if (!qty || qty < 1) return;
    setSaving(true);
    try {
      await onRestock(medicine.id || medicine.medicineId, qty, notes.trim());
      setNotes('');
      onClose();
    } catch {
      // error toast handled by caller
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && medicine && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md mm-surface p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-600 dark:text-teal-400">
                  <PackagePlus className="w-4 h-4" />
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Restock {medicine.medicineName}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close restock dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Current remaining stock:{' '}
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {medicine.remainingStock} units
                </span>
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Quantity to Add *
                </label>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="mm-input px-3 py-2 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Refill Notes (optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Monthly pharmacy refill"
                  className="mm-input px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={onClose} className="mm-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="mm-btn-primary">
                  {saving ? 'Updating...' : 'Confirm Restock'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
