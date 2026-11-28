import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

interface FamilyMemberModalProps {
  open: boolean;
  initialData?: any | null;
  onClose: () => void;
  onSave: (payload: any) => Promise<void>;
}

const PRESET_AVATARS = [
  { label: 'Adult Female', url: '/src/assets/images/avatar_patient_maya_1795860260235.jpg' },
  { label: 'Senior', url: '/src/assets/images/avatar_senior_rajesh_1795860260880.jpg' },
  { label: 'Child', url: '/src/assets/images/avatar_child_aarav_1795860260787.jpg' },
  { label: 'Caregiver', url: '/src/assets/images/avatar_caregiver_ananya_1795860261670.jpg' },
];

export function FamilyMemberModal({ open, initialData, onClose, onSave }: FamilyMemberModalProps) {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [relationship, setRelationship] = useState('Self');
  const [gender, setGender] = useState('');
  const [phone, setPhone] = useState('');
  const [profileImage, setProfileImage] = useState('');
  const [notes, setNotes] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [allergies, setAllergies] = useState('');
  const [conditions, setConditions] = useState('');
  const [emName, setEmName] = useState('');
  const [emPhone, setEmPhone] = useState('');
  const [emRelation, setEmRelation] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setFormError('');
    if (initialData) {
      setName(initialData.name || '');
      setAge(String(initialData.age ?? ''));
      setRelationship(initialData.relationship || 'Self');
      setGender(initialData.gender || '');
      setPhone(initialData.phone || '');
      setProfileImage(initialData.profileImage || '');
      setNotes(initialData.notes || '');
      setBloodGroup(initialData.healthInfo?.bloodGroup || '');
      setAllergies(initialData.healthInfo?.allergies || '');
      setConditions(initialData.healthInfo?.conditions || '');
      setEmName(initialData.emergencyContact?.name || '');
      setEmPhone(initialData.emergencyContact?.phone || '');
      setEmRelation(initialData.emergencyContact?.relation || '');
    } else {
      setName('');
      setAge('');
      setRelationship('Father');
      setGender('');
      setPhone('');
      setProfileImage('');
      setNotes('');
      setBloodGroup('');
      setAllergies('');
      setConditions('');
      setEmName('');
      setEmPhone('');
      setEmRelation('');
    }
  }, [initialData, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (name.trim().length < 2) {
      setFormError('Full name must be at least 2 characters.');
      return;
    }
    const parsedAge = Number(age);
    if (age === '' || Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 130) {
      setFormError('Age must be between 0 and 130.');
      return;
    }
    if (relationship.trim().length < 2) {
      setFormError('Please select a relationship.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        age: parsedAge,
        relationship: relationship.trim(),
        gender,
        phone: phone.trim(),
        profileImage,
        notes: notes.trim(),
        healthInfo: { bloodGroup, allergies, conditions },
        emergencyContact: { name: emName, phone: emPhone, relation: emRelation },
      });
      onClose();
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save family member.');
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
                {initialData ? 'Edit Family Member' : 'Add Family Member'}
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

            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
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
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rajesh Sharma"
                    className="mm-input px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Age *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={130}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g. 68"
                    className="mm-input px-3 py-2 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Relationship *
                  </label>
                  <select
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    className="mm-input px-3 py-2"
                  >
                    <option value="Self">Self</option>
                    <option value="Spouse">Spouse</option>
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Son">Son</option>
                    <option value="Daughter">Daughter</option>
                    <option value="Grandparent">Grandparent</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Gender (optional)
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="mm-input px-3 py-2"
                  >
                    <option value="">Prefer not to specify</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Member Phone Number (optional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +91 98201 44120"
                    className="mm-input px-3 py-2 font-mono"
                  />
                </div>
              </div>

              {/* Optional Profile Avatar */}
              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
                  Profile Photo (optional)
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {PRESET_AVATARS.map((av) => (
                    <button
                      key={av.url}
                      type="button"
                      onClick={() => setProfileImage(profileImage === av.url ? '' : av.url)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        profileImage === av.url
                          ? 'border-teal-500 bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 font-medium'
                          : 'border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-white/[0.2]'
                      }`}
                    >
                      <img
                        src={av.url}
                        alt={av.label}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-full object-cover"
                      />
                      <span>{av.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Emergency & Health Info */}
              <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06]">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
                  Health &amp; Emergency Information (optional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    placeholder="Blood Group (e.g. O+)"
                    className="mm-input px-3 py-2"
                  />
                  <input
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="Allergies (e.g. Penicillin)"
                    className="mm-input px-3 py-2"
                  />
                  <input
                    type="text"
                    value={conditions}
                    onChange={(e) => setConditions(e.target.value)}
                    placeholder="Conditions (e.g. Diabetes)"
                    className="mm-input px-3 py-2"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                  <input
                    type="text"
                    value={emName}
                    onChange={(e) => setEmName(e.target.value)}
                    placeholder="Emergency Contact Name"
                    className="mm-input px-3 py-2"
                  />
                  <input
                    type="text"
                    value={emPhone}
                    onChange={(e) => setEmPhone(e.target.value)}
                    placeholder="Emergency Phone"
                    className="mm-input px-3 py-2"
                  />
                  <input
                    type="text"
                    value={emRelation}
                    onChange={(e) => setEmRelation(e.target.value)}
                    placeholder="Contact Relation"
                    className="mm-input px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Care Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Important instructions, doctor preferences, or monitoring notes..."
                  className="mm-input px-3 py-2"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button type="button" onClick={onClose} className="mm-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="mm-btn-primary">
                  {saving ? 'Saving...' : initialData ? 'Save Changes' : 'Add Member'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
