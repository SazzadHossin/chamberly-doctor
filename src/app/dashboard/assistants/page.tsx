'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Users,
  Plus,
  Trash2,
  Shield,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
  Mail,
  Phone,
  Lock,
  UserPlus,
} from 'lucide-react';
import { useTranslation } from '@/context/LanguageContext';
import { formatNameByLanguage, formatDigitsByLanguage } from '@/lib/name-helper';
import { fetchAuthPayload } from '@/lib/auth-client';


interface Assistant {
  id: string;
  name: string;
  email: string;
  phone: string;
  permissions: {
    can_manage_queue: boolean;
    can_manage_appointments: boolean;
    can_edit_chamber: boolean;
    can_collect_billing: boolean;
    can_manage_support: boolean;
    can_view_reports: boolean;
    allowed_chambers?: string[];
  };
  createdAt: string;
}

export default function AssistantsPage() {
  const router = useRouter();
  const { t, lang } = useTranslation();

  const [authChecking, setAuthChecking] = useState(true);
  const [assistants, setAssistants] = useState<Assistant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [limitInfo, setLimitInfo] = useState<{ current: number; max: number; isUnlimited: boolean } | null>(null);

  // Add Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addPhone, setAddPhone] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addPerms, setAddPerms] = useState<Assistant['permissions']>({
    can_manage_queue: true,
    can_manage_appointments: true,
    can_collect_billing: true,
    can_edit_chamber: false,
    can_view_reports: false,
    can_manage_support: false,
  });
  const [selectedChambers, setSelectedChambers] = useState<string[]>([]);
  const [chambers, setChambers] = useState<{id: string, name: string}[]>([]);

  const toggleAddPermission = (key: keyof Assistant['permissions']) => {
    setAddPerms((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const fetchChambers = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard/chambers');
      if (res.ok) {
        const data = await res.json();
        // The API returns nameEn, map it to name for our UI
        const mappedChambers = (data.chambers || []).map((c: any) => ({
          id: c.id,
          name: c.nameEn || c.nameBn || c.name || 'Unnamed Chamber'
        }));
        setChambers(mappedChambers);
      }
    } catch (error) {
      console.error('Failed to fetch chambers', error);
    }
  }, []);

  // Permissions Modal State
  const [selectedAssistant, setSelectedAssistant] = useState<Assistant | null>(null);
  const [editName, setEditName] = useState('');
  const [permsState, setPermsState] = useState<Assistant['permissions'] | null>(null);
  const [permsLoading, setPermsLoading] = useState(false);
  const [permsError, setPermsError] = useState<string | null>(null);
  const [editSelectedChambers, setEditSelectedChambers] = useState<string[]>([]);

  const openEditModal = (ast: Assistant) => {
    setSelectedAssistant(ast);
    setEditName(formatNameByLanguage(ast.name, lang)); // Formatted for clean editing
    setPermsState(ast.permissions);
    setEditSelectedChambers(ast.permissions.allowed_chambers || []);
    setPermsError(null);
  };

  const fetchAssistants = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dashboard/assistants');
      if (!res.ok) throw new Error('Failed to load assistants.');
      const data = await res.json();
      setAssistants(data.assistants);
      if (data.limitInfo) setLimitInfo(data.limitInfo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAuthPayload().then((authUser) => {
      if (!authUser || authUser.role !== 'doctor') {
        router.replace('/dashboard');
        return;
      }
      setAuthChecking(false);
      fetchAssistants(true);
      fetchChambers();
    });
  }, [router, fetchAssistants, fetchChambers]);

  const triggerToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleCreateAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addName || !addEmail || !addPhone || !addPassword) {
      setAddError('All fields are required.');
      return;
    }
    if (selectedChambers.length === 0) {
      setAddError('Please select at least one chamber.');
      return;
    }
    setAddLoading(true);
    setAddError(null);
    try {
      const res = await fetch('/api/dashboard/assistants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: addName.trim(),
          email: addEmail.trim(),
          phone: addPhone.trim(),
          password: addPassword,
          permissions: addPerms,
          chamberIds: selectedChambers,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('assistants.createError'));
      
      setShowAddModal(false);
      setAddName('');
      setAddEmail('');
      setAddPhone('');
      setAddPassword('');
      // Reset permissions to default
      setAddPerms({
        can_manage_queue: true,
        can_manage_appointments: true,
        can_collect_billing: true,
        can_edit_chamber: false,
        can_manage_support: false,
        can_view_reports: false,
      });
      setSelectedChambers([]);
      triggerToast(t('assistants.createSuccess'));
      await fetchAssistants(false);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : t('assistants.createError'));
    } finally {
      setAddLoading(false);
    }
  };

  const handleUpdatePermissions = async () => {
    if (!selectedAssistant || !permsState) return;
    if (editSelectedChambers.length === 0) {
      setPermsError('Please select at least one chamber.');
      return;
    }
    setPermsLoading(true);
    setPermsError(null);
    try {
      const res = await fetch(`/api/dashboard/assistants/${selectedAssistant.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name: editName.trim(), 
          permissions: permsState,
          chamberIds: editSelectedChambers
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('assistants.permsError'));

      setSelectedAssistant(null);
      setPermsState(null);
      triggerToast(t('assistants.permsSuccess'));
      await fetchAssistants(false);
    } catch (err) {
      setPermsError(err instanceof Error ? err.message : t('assistants.permsError'));
    } finally {
      setPermsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const confirmMsg = lang === 'en'
      ? 'Are you sure you want to delete this assistant account? All their actions and permissions will be permanently revoked.'
      : 'আপনি কি নিশ্চিত যে আপনি এই সহকারীর অ্যাকাউন্টটি মুছতে চান? তাদের সমস্ত কাজ এবং অনুমতি চিরতরে বাতিল করা হবে।';
    if (!confirm(confirmMsg)) return;
    try {
      const res = await fetch(`/api/dashboard/assistants/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed');
      }
      triggerToast(lang === 'en' ? 'Assistant account deleted.' : 'সহকারী অ্যাকাউন্ট মুছে ফেলা হয়েছে।');
      await fetchAssistants(false);
    } catch (err: any) {
      alert((lang === 'en' ? 'Failed to delete assistant: ' : 'মুছে ফেলতে ব্যর্থ হয়েছে: ') + err.message);
    }
  };

  const togglePermission = (key: keyof Assistant['permissions']) => {
    if (!permsState) return;
    setPermsState({
      ...permsState,
      [key]: !permsState[key],
    });
  };

  if (authChecking) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-[100] flex items-center gap-2 bg-emerald-900/90 border border-emerald-700 text-emerald-200 text-xs font-semibold px-4 py-3 rounded-xl shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-600" />
            {t('assistants.title')}
          </h1>
          <div className="flex items-center gap-3 mt-1 flex-wrap">
            <p className="text-xs sm:text-sm text-slate-700">{t('assistants.subtitle')}</p>
            {limitInfo && (
              <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                limitInfo.isUnlimited
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                  : limitInfo.current >= limitInfo.max
                    ? 'bg-red-50 border-red-200 text-red-600'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}>
                <UserPlus className="h-2.5 w-2.5" />
                {limitInfo.isUnlimited ? 'Unlimited' : `${limitInfo.current} / ${limitInfo.max} assistants`}
              </span>
            )}
          </div>
        </div>
        {/* Add Assistant button — disabled at limit */}
        {limitInfo && !limitInfo.isUnlimited && limitInfo.current >= limitInfo.max ? (
          <div className="relative group">
            <button
              disabled
              className="flex items-center justify-center gap-2 bg-slate-100 text-slate-600 border border-slate-200 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl cursor-not-allowed opacity-60"
            >
              <Plus className="h-4.5 w-4.5" />
              <span>{t('assistants.addBtn')}</span>
            </button>
            <div className="absolute bottom-full mb-2 right-0 hidden group-hover:flex bg-white border border-slate-200 text-xs text-slate-900 px-3 py-2 rounded-xl shadow-xl w-56 z-50">
              Limit reached ({limitInfo.max} assistant{limitInfo.max === 1 ? '' : 's'}). Contact admin to upgrade your plan.
            </div>
          </div>
        ) : (
          <button
            onClick={() => { 
              setShowAddModal(true); 
              setAddError(null); 
              // Set all chambers as selected by default when opening Add Modal
              setSelectedChambers(chambers.map(c => c.id)); 
            }}
            className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-all shadow-md shadow-blue-500/10"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>{t('assistants.addBtn')}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Assistants list table */}
      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden">
        {loading && assistants.length === 0 ? (
          <div className="space-y-px p-5">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="h-12 bg-slate-100 animate-pulse rounded-xl mb-2" />
            ))}
          </div>
        ) : assistants.length === 0 ? (
          <div className="py-20 text-center">
            <Users className="h-8 w-8 text-slate-600 mx-auto mb-2" />
            <p className="text-xs sm:text-sm text-slate-700 font-medium">{t('assistants.noAssistants')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[620px]">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-700 uppercase tracking-wider bg-slate-50">
                  <th className="px-5 py-3">{t('assistants.assistantInfo')}</th>
                  <th className="px-5 py-3 w-40">{t('assistants.phone')}</th>
                  <th className="px-5 py-3 w-48">{t('assistants.permissions')}</th>
                  <th className="px-5 py-3 w-28 text-right">{t('assistants.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs text-slate-900">
                {assistants.map((ast) => (
                  <tr key={ast.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 font-bold shrink-0">
                          {ast.name ? formatNameByLanguage(ast.name, lang).charAt(0).toUpperCase() : ast.email.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <span className="text-slate-900 font-semibold block leading-tight">{formatNameByLanguage(ast.name, lang)}</span>
                          <span className="text-[10px] text-slate-700 mt-0.5 block">{ast.email}</span>
                          <span className="text-[10px] text-slate-600 mt-0.5 block">
                            {t('assistants.joined')}: {formatDigitsByLanguage(new Date(ast.createdAt).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US'), lang)}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-slate-700">{formatDigitsByLanguage(ast.phone, lang)}</td>
                    <td className="px-5 py-4">
                      <button
                        onClick={() => openEditModal(ast)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-600 text-[10px] font-bold rounded-lg transition-colors"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        {t('assistants.configurePerms')}
                      </button>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => handleDelete(ast.id)}
                        className="p-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Add Assistant */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white shadow-sm backdrop-blur-sm p-4">
          <form onSubmit={handleCreateAssistant} className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <UserPlus className="h-4.5 w-4.5 text-blue-600" />
                {t('assistants.modalTitle')}
              </h3>
              <button type="button" onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900">
                <X className="h-4 w-4" />
              </button>
            </div>
            
            <div className="px-5 py-4 space-y-4 text-xs overflow-y-auto flex-1">
              {addError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{addError}</span>
                </div>
              )}
              
              <div className="space-y-1">
                <label className="block font-bold text-slate-900 mb-1">{t('assistants.nameLabel')}</label>
                <input
                  type="text"
                  required
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  placeholder={t('assistants.namePlaceholder')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-900 mb-1">{t('assistants.emailLabel')}</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                  <input
                    type="email"
                    required
                    value={addEmail}
                    onChange={(e) => setAddEmail(e.target.value)}
                    placeholder={t('assistants.emailPlaceholder')}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2.5 text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-900 mb-1">{t('assistants.phoneLabel')}</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                  <input
                    type="tel"
                    required
                    value={addPhone}
                    onChange={(e) => setAddPhone(e.target.value)}
                    placeholder={t('assistants.phonePlaceholder')}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2.5 text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-900 mb-1">{t('assistants.passLabel')}</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                  <input
                    type="password"
                    required
                    value={addPassword}
                    onChange={(e) => setAddPassword(e.target.value)}
                    placeholder={t('assistants.passPlaceholder')}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2.5 text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>

              {/* Chambers Section */}
              <div className="pt-2 space-y-1 border-t border-slate-200 mt-2">
                <label className="block font-bold text-slate-900 mb-2">Chambers</label>
                <div className="grid grid-cols-1 gap-2">
                  {chambers.map((chamber) => (
                    <label key={chamber.id} className={`flex items-center gap-3 p-2.5 border rounded-xl cursor-pointer transition-all ${
                      selectedChambers.includes(chamber.id)
                        ? 'bg-blue-50 border-blue-200 text-slate-900'
                        : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-slate-300'
                    }`}>
                      <input
                        type="checkbox"
                        checked={selectedChambers.includes(chamber.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedChambers([...selectedChambers, chamber.id]);
                          else setSelectedChambers(selectedChambers.filter(id => id !== chamber.id));
                        }}
                        className="rounded border-slate-300 bg-white text-blue-600 focus:ring-blue-500/50"
                      />
                      <span className="font-semibold text-xs">{chamber.name}</span>
                    </label>
                  ))}
                  {chambers.length === 0 && <span className="text-slate-500 text-xs">No chambers available.</span>}
                </div>
              </div>

              {/* Permissions Section */}
              <div className="pt-2 space-y-1 border-t border-slate-200 mt-2">
                <label className="block font-bold text-slate-900 mb-2">{t('assistants.permissions')}</label>
                <div className="grid grid-cols-1 gap-2">
                  {(['can_manage_queue', 'can_manage_appointments', 'can_collect_billing', 'can_edit_chamber', 'can_view_reports', 'can_manage_support'] as const).map((permKey) => {
                    const isChecked = !!addPerms[permKey];
                    return (
                      <label
                        key={permKey}
                        className={`flex items-start gap-3 p-2.5 border rounded-xl cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-blue-50 border-blue-200 text-slate-900'
                            : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleAddPermission(permKey)}
                          className="mt-0.5 rounded border-slate-300 bg-white text-blue-600 focus:ring-blue-500/50"
                        />
                        <div>
                          <span className="font-semibold block leading-tight">{t('assistants.' + permKey)}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex gap-3 px-5 pb-5 shrink-0 pt-2">
              <button type="button" onClick={() => setShowAddModal(false)} disabled={addLoading}
                className="flex-1 py-2.5 text-xs font-semibold text-slate-700 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors disabled:opacity-50">
                {t('assistants.cancelBtn')}
              </button>
              <button type="submit" disabled={addLoading}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-colors">
                {addLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                {addLoading ? t('assistants.creating') : t('assistants.createBtn')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Edit Permissions */}
      {selectedAssistant && permsState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white shadow-sm backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-fade-in-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Shield className="h-4.5 w-4.5 text-blue-600" />
                {t('assistants.permsModalTitle')}
              </h3>
              <button type="button" onClick={() => { setSelectedAssistant(null); setPermsState(null); }}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900">
                <X className="h-4 w-4" />
              </button>
            </div>
            
            <div className="px-5 py-4 space-y-4 text-xs overflow-y-auto flex-1">
              <p className="text-slate-700 leading-normal mb-1">{t('assistants.permsModalDesc')}</p>
              
              <div className="space-y-1">
                <label className="block font-bold text-slate-900 mb-1">{t('assistants.nameLabel')}</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder={t('assistants.namePlaceholder')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-500 transition-colors text-xs"
                />
              </div>
              
              {permsError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{permsError}</span>
                </div>
              )}

              {/* Chambers Section */}
              <div className="pt-2 space-y-1 border-t border-slate-200 mt-2">
                <label className="block font-bold text-slate-900 mb-2">Assigned Chambers</label>
                <div className="grid grid-cols-1 gap-2">
                  {chambers.map((chamber) => (
                    <label key={chamber.id} className={`flex items-center gap-3 p-2 border rounded-xl cursor-pointer transition-all ${
                      editSelectedChambers.includes(chamber.id)
                        ? 'bg-blue-50 border-blue-200 text-slate-900'
                        : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-slate-300'
                    }`}>
                      <input
                        type="checkbox"
                        checked={editSelectedChambers.includes(chamber.id)}
                        onChange={(e) => {
                          if (e.target.checked) setEditSelectedChambers([...editSelectedChambers, chamber.id]);
                          else setEditSelectedChambers(editSelectedChambers.filter(id => id !== chamber.id));
                        }}
                        className="rounded border-slate-300 bg-white text-blue-600 focus:ring-blue-500/50"
                      />
                      <span className="font-semibold text-xs">{chamber.name}</span>
                    </label>
                  ))}
                  {chambers.length === 0 && <span className="text-slate-500 text-xs">No chambers available.</span>}
                </div>
              </div>
              
              <div className="space-y-3 pt-2 border-t border-slate-200 mt-2">
                <label className="block font-bold text-slate-900 mb-2">{t('assistants.permissions')}</label>
                {(['can_manage_queue', 'can_manage_appointments', 'can_collect_billing', 'can_edit_chamber', 'can_view_reports', 'can_manage_support'] as const).map((permKey) => {
                  const isChecked = !!permsState[permKey];
                  return (
                    <label
                      key={permKey}
                      className={`flex items-start gap-3 p-3 border rounded-xl cursor-pointer transition-all ${
                        isChecked
                          ? 'bg-blue-50 border-blue-200 text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => togglePermission(permKey)}
                        className="mt-0.5 rounded border-slate-300 bg-white text-blue-600 focus:ring-blue-500/50"
                      />
                      <div>
                        <span className="font-semibold block leading-tight">{t('assistants.' + permKey)}</span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-3 px-5 pb-5 pt-3 shrink-0 border-t border-slate-200">
              <button type="button" onClick={() => { setSelectedAssistant(null); setPermsState(null); }} disabled={permsLoading}
                className="flex-1 py-2.5 text-xs font-semibold text-slate-700 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors disabled:opacity-50">
                {t('assistants.cancelBtn')}
              </button>
              <button type="button" onClick={handleUpdatePermissions} disabled={permsLoading}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-colors">
                {permsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                {permsLoading ? t('assistants.savingPerms') : t('assistants.savePermsBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
