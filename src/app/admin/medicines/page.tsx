'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Pill, Search, Plus, Edit2, Trash2, Loader2, X, UploadCloud } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';

const translations = {
  en: {
    title: 'Medicines Master Data',
    subtitle: 'Manage global medicines database available to all doctors.',
    searchPlaceholder: 'Search by brand or generic name...',
    addMedicine: 'Add Medicine',
    editMedicine: 'Edit Medicine',
    brandName: 'Brand Name',
    genericName: 'Generic Name',
    strength: 'Strength',
    dosageForm: 'Dosage Form',
    manufacturer: 'Manufacturer',
    category: 'Category',
    status: 'Status',
    actions: 'Actions',
    active: 'Active',
    inactive: 'Inactive',
    uploadCsv: 'Upload CSV',
    uploadingCsv: 'Uploading...',
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving...',
    loading: 'Loading medicines...',
    deleteConfirm: 'Are you sure you want to delete this medicine?',
    success: 'Medicine saved successfully.',
    error: 'An error occurred.',
    previous: 'Previous',
    next: 'Next',
  },
  bn: {
    title: 'মেডিসিন মাস্টার ডেটা',
    subtitle: 'সকল ডাক্তারের জন্য উপলব্ধ গ্লোবাল মেডিসিন ডেটাবেস পরিচালনা করুন।',
    searchPlaceholder: 'ব্র্যান্ড বা জেনেরিক নাম দিয়ে খুঁজুন...',
    addMedicine: 'মেডিসিন যোগ করুন',
    editMedicine: 'মেডিসিন এডিট করুন',
    brandName: 'ব্র্যান্ড নাম',
    genericName: 'জেনেরিক নাম',
    strength: 'পাওয়ার / স্ট্রেন্থ',
    dosageForm: 'ডোজ ফর্ম',
    manufacturer: 'প্রস্তুতকারক',
    category: 'ক্যাটাগরি',
    status: 'স্ট্যাটাস',
    actions: 'অ্যাকশন',
    active: 'সক্রিয়',
    inactive: 'নিষ্ক্রিয়',
    uploadCsv: 'সিএসভি আপলোড',
    uploadingCsv: 'আপলোড হচ্ছে...',
    cancel: 'বাতিল',
    save: 'সেভ করুন',
    saving: 'সেভ হচ্ছে...',
    loading: 'মেডিসিন লোড হচ্ছে...',
    deleteConfirm: 'আপনি কি নিশ্চিত যে এই মেডিসিন মুছে ফেলতে চান?',
    success: 'মেডিসিন সফলভাবে সেভ হয়েছে।',
    error: 'একটি ত্রুটি ঘটেছে।',
    previous: 'পূর্ববর্তী',
    next: 'পরবর্তী',
  },
};

type Medicine = {
  id: string;
  brand_name: string;
  generic_name: string;
  strength: string | null;
  dosage_form: string | null;
  manufacturer: string | null;
  category: string | null;
  status: string;
};

export default function MedicinesPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medicine | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    brand_name: '',
    generic_name: '',
    strength: '',
    dosage_form: '',
    manufacturer: '',
    category: '',
    status: 'active',
  });

  const fetchMedicines = useCallback(async (p = 1, s = search) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/medicines?page=${p}&search=${encodeURIComponent(s)}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) {
        setMedicines(data.medicines);
        setTotalPages(data.pagination.totalPages);
        setPage(data.pagination.page);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMedicines(1, search);
    }, 500);
    return () => clearTimeout(timer);
  }, [search, fetchMedicines]);

  const openAddModal = () => {
    setEditingMed(null);
    setFormData({
      brand_name: '',
      generic_name: '',
      strength: '',
      dosage_form: '',
      manufacturer: '',
      category: '',
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEditModal = (med: Medicine) => {
    setEditingMed(med);
    setFormData({
      brand_name: med.brand_name,
      generic_name: med.generic_name || '',
      strength: med.strength || '',
      dosage_form: med.dosage_form || '',
      manufacturer: med.manufacturer || '',
      category: med.category || '',
      status: med.status,
    });
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t.deleteConfirm)) return;
    try {
      const res = await fetch(`/api/admin/medicines/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchMedicines(page);
      } else {
        alert(t.error);
      }
    } catch (err) {
      console.error(err);
      alert(t.error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingMed ? `/api/admin/medicines/${editingMed.id}` : '/api/admin/medicines';
      const method = editingMed ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setModalOpen(false);
        fetchMedicines(page);
      } else {
        alert(t.error);
      }
    } catch (err) {
      console.error(err);
      alert(t.error);
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/admin/medicines/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (res.ok) {
        alert(`Success! Imported ${data.count} medicines.`);
        fetchMedicines(1);
      } else {
        alert(`Error: ${data.error || 'Failed to upload'}`);
      }
    } catch (err) {
      console.error(err);
      alert('Upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Pill className="h-6 w-6 text-purple-400" />
            {t.title}
          </h1>
          <p className="text-slate-700 text-sm mt-1">{t.subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <input 
            type="file" 
            accept=".csv" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            className="hidden" 
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-100 text-[#1E293B] border border-slate-200 rounded-xl transition-colors font-medium text-sm disabled:opacity-50"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
            {uploading ? t.uploadingCsv : t.uploadCsv}
          </button>
          <button
            onClick={openAddModal}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl transition-colors font-medium text-sm"
          >
            <Plus className="h-4 w-4" />
            {t.addMedicine}
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="relative max-w-md mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-600" />
          <input
            type="text"
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-purple-500 transition-colors"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 text-sm">
                <th className="pb-3 px-4 font-medium">{t.brandName}</th>
                <th className="pb-3 px-4 font-medium">{t.genericName}</th>
                <th className="pb-3 px-4 font-medium">{t.dosageForm}</th>
                <th className="pb-3 px-4 font-medium">{t.strength}</th>
                <th className="pb-3 px-4 font-medium">{t.manufacturer}</th>
                <th className="pb-3 px-4 font-medium">{t.status}</th>
                <th className="pb-3 px-4 font-medium text-right">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-700">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                    {t.loading}
                  </td>
                </tr>
              ) : medicines.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-700">
                    No medicines found.
                  </td>
                </tr>
              ) : (
                medicines.map((med) => (
                  <tr key={med.id} className="border-b border-slate-200 hover:bg-slate-100/20 transition-colors">
                    <td className="py-3 px-4 text-slate-900 font-medium">{med.brand_name}</td>
                    <td className="py-3 px-4 text-slate-700">{med.generic_name || '-'}</td>
                    <td className="py-3 px-4 text-slate-700">{med.dosage_form || '-'}</td>
                    <td className="py-3 px-4 text-slate-700">{med.strength || '-'}</td>
                    <td className="py-3 px-4 text-slate-700">{med.manufacturer || '-'}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2 py-1 rounded text-xs font-medium ${
                        med.status === 'active' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                      }`}>
                        {med.status === 'active' ? t.active : t.inactive}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button onClick={() => openEditModal(med)} className="p-1.5 text-slate-700 hover:text-blue-400 transition-colors rounded">
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button onClick={() => handleDelete(med.id)} className="p-1.5 text-slate-700 hover:text-red-400 transition-colors rounded">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200">
            <div className="text-sm text-slate-700">
              Page <span className="font-medium">{page}</span> of <span className="font-medium">{totalPages}</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => fetchMedicines(page - 1)}
                disabled={page === 1 || loading}
                className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {t.previous}
              </button>
              <button
                onClick={() => fetchMedicines(page + 1)}
                disabled={page === totalPages || loading}
                className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {t.next}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/60 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 w-full max-w-lg rounded-2xl overflow-hidden shadow-xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingMed ? t.editMedicine : t.addMedicine}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-700 hover:text-slate-900 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              <form id="medicine-form" onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t.brandName} *</label>
                    <input
                      type="text"
                      required
                      value={formData.brand_name}
                      onChange={e => setFormData({ ...formData, brand_name: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t.genericName}</label>
                    <input
                      type="text"
                      value={formData.generic_name}
                      onChange={e => setFormData({ ...formData, generic_name: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t.dosageForm}</label>
                    <input
                      type="text"
                      placeholder="e.g. Tablet, Syrup"
                      value={formData.dosage_form}
                      onChange={e => setFormData({ ...formData, dosage_form: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t.strength}</label>
                    <input
                      type="text"
                      placeholder="e.g. 500mg"
                      value={formData.strength}
                      onChange={e => setFormData({ ...formData, strength: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t.manufacturer}</label>
                    <input
                      type="text"
                      value={formData.manufacturer}
                      onChange={e => setFormData({ ...formData, manufacturer: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t.status}</label>
                    <select
                      value={formData.status}
                      onChange={e => setFormData({ ...formData, status: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-purple-500"
                    >
                      <option value="active">{t.active}</option>
                      <option value="inactive">{t.inactive}</option>
                    </select>
                  </div>
                </div>
              </form>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3 bg-slate-50">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                form="medicine-form"
                disabled={saving}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
              >
                {saving ? t.saving : t.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

