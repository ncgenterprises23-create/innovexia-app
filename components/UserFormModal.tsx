'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface UserFormModalProps {
  showModal: boolean;
  editingUserId: number | null;
  formData: any;
  setFormData: (data: any) => void;
  onClose: () => void;
  onSave: (e: React.FormEvent) => Promise<void>;
  roles: any[];
  imagePreview: string;
  onImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  uploading: boolean;
}

const INPUT =
  'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white focus:ring-2 focus:ring-[var(--theme-primary)] focus:border-transparent text-sm';

export default function UserFormModal({
  showModal,
  editingUserId,
  formData,
  setFormData,
  onClose,
  onSave,
  imagePreview,
  onImageChange,
  uploading,
}: UserFormModalProps) {
  const [showPassword, setShowPassword] = useState(false);

  const parseLatLong = (val: any) => {
    if (!val) return { location1: '', location2: '' };
    if (typeof val === 'object') {
      return { location1: val.location1 || '', location2: val.location2 || '' };
    }
    try {
      const parsed = JSON.parse(val);
      if (typeof parsed === 'object' && parsed !== null) {
        return { location1: parsed.location1 || '', location2: parsed.location2 || '' };
      }
    } catch {
      /* legacy string */
    }
    return { location1: typeof val === 'string' ? val : String(val), location2: '' };
  };

  const currentLatLong = parseLatLong(formData.late_long);

  const handleLatLongChange = (field: 'location1' | 'location2', val: string) => {
    const newVal = { ...currentLatLong, [field]: val };
    setFormData({ ...formData, late_long: JSON.stringify(newVal) });
  };

  return (
    <AnimatePresence>
      {showModal && (
        <motion.div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl my-8"
            initial={{ scale: 0.95, y: 16 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 16 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[var(--theme-primary)] to-[var(--theme-secondary)] px-5 py-4 rounded-t-2xl">
              <h3 className="text-xl font-bold text-gray-900">
                {editingUserId ? 'Edit user' : 'Add new user'}
              </h3>
              <p className="text-sm text-gray-800/80 mt-0.5">Account details only — one form, save when done.</p>
            </div>

            <form onSubmit={onSave} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className={INPUT}
                    required
                    disabled={Boolean(editingUserId)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className={INPUT}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Password {editingUserId ? '(blank = keep current)' : '*'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className={`${INPUT} pr-10`}
                      required={!editingUserId}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 text-xs font-medium"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">Phone</label>
                  <div className="flex gap-2">
                    <span className="px-2.5 py-2 bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm">
                      +91
                    </span>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className={`${INPUT} flex-1`}
                      placeholder="10-digit number"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">Role *</label>
                  <select
                    value={formData.roleName}
                    onChange={(e) => setFormData({ ...formData, roleName: e.target.value })}
                    className={INPUT}
                    required
                  >
                    <option value="Admin">Admin</option>
                    <option value="TL">TL</option>
                    <option value="User">User</option>
                    <option value="Outsource">Outsource</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Date of birth
                  </label>
                  <input
                    type="date"
                    value={formData.dob}
                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                    className={INPUT}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                  Late / long (location coordinates)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={currentLatLong.location1}
                    onChange={(e) => handleLatLongChange('location1', e.target.value)}
                    className={INPUT}
                    placeholder="Location 1"
                  />
                  <input
                    type="text"
                    value={currentLatLong.location2}
                    onChange={(e) => handleLatLongChange('location2', e.target.value)}
                    className={INPUT}
                    placeholder="Location 2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">Photo</label>
                <div className="flex items-center gap-3">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-14 h-14 rounded-full object-cover border-2 border-[var(--theme-primary)]"
                    />
                  ) : null}
                  <input
                    type="file"
                    accept="image/jpg,image/jpeg,image/png,image/gif"
                    onChange={onImageChange}
                    className="w-full text-sm text-gray-500 dark:text-gray-400 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[var(--theme-primary)]/25 file:text-gray-900"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  disabled={uploading}
                  className="flex-1 px-4 py-2.5 bg-gradient-to-r from-[var(--theme-primary)] to-[var(--theme-secondary)] text-gray-900 rounded-lg text-sm font-bold disabled:opacity-50"
                  whileTap={{ scale: uploading ? 1 : 0.98 }}
                >
                  {uploading ? 'Saving…' : editingUserId ? 'Save changes' : 'Create user'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}