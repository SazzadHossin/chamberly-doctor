'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Activity, Search, Plus, Edit2, Trash2, Loader2, X, UploadCloud } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';

const translations = {
  en: {
    title: 'Diagnoses Master Data',
    subtitle: 'Manage global diagnoses database available to all doctors.',
    searchPlaceholder: 'Search by diagnosis name...',
    addDiagnosis: 'Add Diagnosis',
    editDiagnosis: 'Edit Diagnosis',
    nameEn: 'Name (English)',
    nameBn: 'Name (Bengali)',
    status: 'Status',
    actions: 'Actions',
    active: 'Active',
    inactive: 'Inactive',
    uploadCsv: 'Upload CSV',
    uploadingCsv: 'Uploading...',
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving...',
    loading: 'Loading diagnoses...',
    deleteConfirm: 'Are you sure you want to delete this diagnosis?',
    success: 'Diagnosis saved successfully.',
    error: 'An error occurred.',
    previous: 'Previous',
    next: 'Next',
  },
  bn: {
    title: 'রোগ নির্ণয় (ডায়াগনসিস) মাস্টার ডেটা',
    subtitle: 'সকল ডাক্তারের জন্য উপলব্ধ গ্লোবাল ডায়াগনসিস ডেটাবেস পরিচালনা করুন।',
    searchPlaceholder: 'রোগের নাম দিয়ে খুঁজুন...',
    addDiagnosis: 'রোগ যোগ করুন',
    editDiagnosis: 'রোগ এডিট করুন',
    nameEn: 'নাম (ইংরেজি)',
    nameBn: 'নাম (বাংলা)',
    status: 'স্ট্যাটাস',
    actions: 'অ্যাকশন',
    active: 'সক্রিয়',
    inactive: 'নিষ্ক্রিয়',
    uploadCsv: 'সিএসভি আপলোড',
    uploadingCsv: 'আপলোড হচ্ছে...',
    cancel: 'বাতিল',
    save: 'সেভ করুন',
    saving: 'সেভ হচ্ছে...',
    loading: 'ডেটা লোড হচ্ছে...',
    deleteConfirm: 'আপনি কি নিশ্চিত যে এই রোগটি মুছে ফেলতে চান?',
    success: 'রোগ সফলভাবে সেভ হয়েছে।',
    error: 'একটি ত্রুটি ঘটেছে।',
    previous: 'পূর্ববর্তী',
    next: 'পরবর্তী',
  },
};

type Diagnosis = {
  id: string;
  name_en: string;
  name_bn: string | null;
  status: string;
};

export default function DiagnosesPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDiag, setEditingDiag] = useState<Diagnosis | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    name_en: '',
    name_bn: '',
    status: 'active',
  });

  const fetchDiagnoses = useCallback(async (p = 1, s = search) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/diagnoses?page=${p}&search=${encodeURIComponent(s)}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) {
        setDiagnoses(data.diagnoses);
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
      fetchDiagnoses(1, search);
    }, 500);
    return () => clearTimeout(timer);
  }, [search, fetchDiagnoses]);

  const openAddModal = () => {
    setEditingDiag(null);
    setFormData({
      name_en: '',
      name_bn: '',
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEditModal = (diag: Diagnosis) => {
    setEditingDiag(diag);
    setFormData({
      name_en: diag.name_en,
      name_bn: diag.name_bn || '',
      status: diag.status,
    });
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t.deleteConfirm)) return;
    try {
      const res = await fetch(`/api/admin/diagnoses/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchDiagnoses(page);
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
      const url = editingDiag ? `/api/admin/diagnoses/${editingDiag.id}` : '/api/admin/diagnoses';
      const method = editingDiag ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setModalOpen(false);
        fetchDiagnoses(page);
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
      const res = await fetch('/api/admin/diagnoses/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (res.ok) {
        alert(`Success! Imported ${data.count} diagnoses.`);
        fetchDiagnoses(1);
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
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Activity className="h-6 w-6 text-purple-400" />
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
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-colors font-medium text-sm"
          >
            <Plus className="h-4 w-4" />
            {t.addDiagnosis}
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
                <th className="pb-3 px-4 font-medium">{t.nameEn}</th>
                <th className="pb-3 px-4 font-medium">{t.nameBn}</th>
                <th className="pb-3 px-4 font-medium">{t.status}</th>
                <th className="pb-3 px-4 font-medium text-right">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {loading ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-slate-700">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                    {t.loading}
                  </td>
                </tr>
              ) : diagnoses.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-slate-700">
                    No diagnoses found.
                  </td>
                </tr>
              ) : (
                diagnoses.map((diag) => (
                  <tr key={diag.id} className="border-b border-slate-200 hover:bg-slate-100/20 transition-colors">
                    <td className="py-3 px-4 text-slate-900 font-medium">{diag.name_en}</td>
                    <td className="py-3 px-4 text-slate-700">{diag.name_bn || '-'}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2 py-1 rounded text-xs font-medium ${
                        diag.status === 'active' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                      }`}>
                        {diag.status === 'active' ? t.active : t.inactive}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => openEditModal(diag)} className="p-1.5 text-slate-700 hover:text-blue-400 transition-colors rounded">
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button onClick={() => handleDelete(diag.id)} className="p-1.5 text-slate-700 hover:text-red-400 transition-colors rounded">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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
                onClick={() => fetchDiagnoses(page - 1)}
                disabled={page === 1 || loading}
                className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {t.previous}
              </button>
              <button
                onClick={() => fetchDiagnoses(page + 1)}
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
          <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl overflow-hidden shadow-xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingDiag ? t.editDiagnosis : t.addDiagnosis}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-slate-700 hover:text-slate-900 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              <form id="diag-form" onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t.nameEn} *</label>
                  <input
                    type="text"
                    required
                    value={formData.name_en}
                    onChange={e => setFormData({ ...formData, name_en: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t.nameBn}</label>
                  <input
                    type="text"
                    value={formData.name_bn}
                    onChange={e => setFormData({ ...formData, name_bn: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div>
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
                form="diag-form"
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

