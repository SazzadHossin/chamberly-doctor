'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Users, Trash2, Plus, Loader2, AlertCircle } from 'lucide-react';

import { useTransliterate } from '@/hooks/useTransliterate';

interface FamilyMember {
  id: string;
  name: string;
  age: number | null;
  gender: string | null;
  relationship: string | null;
}

const TransliteratedText = ({ text, lang }: { text: string, lang: string }) => {
  const translated = useTransliterate(text, lang);
  return <>{translated}</>;
};

export function FamilyMembers({ lang }: { lang: 'en' | 'bn' }) {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isAdding, setIsAdding] = useState(false);
  const [addingName, setAddingName] = useState('');
  const [addingRelation, setAddingRelation] = useState('');
  const [addingAge, setAddingAge] = useState('');
  const [addingGender, setAddingGender] = useState('Male');
  const [submitLoading, setSubmitLoading] = useState(false);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/portal/profile');
      if (!res.ok) throw new Error('Failed to load members');
      const data = await res.json();
      setMembers(data.profile?.family_members || []);
    } catch (err) {
      setError(lang === 'bn' ? 'পরিবারের সদস্যদের তথ্য লোড করতে ব্যর্থ।' : 'Failed to load family members.');
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!addingName.trim() || !addingRelation.trim()) {
      setError(lang === 'bn' ? 'নাম এবং সম্পর্ক প্রয়োজন' : 'Name and relation are required');
      return;
    }

    setSubmitLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/portal/profile/family', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: addingName,
          relationship: addingRelation,
          age: addingAge || null,
          gender: addingGender,
        })
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to add');
      }
      
      setIsAdding(false);
      setAddingName('');
      setAddingRelation('');
      setAddingAge('');
      fetchMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error adding member');
    } finally {
      setSubmitLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm(lang === 'bn' ? 'আপনি কি নিশ্চিত?' : 'Are you sure?')) return;
    
    try {
      const res = await fetch(`/api/portal/profile/family?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      setMembers(members.filter(m => m.id !== id));
    } catch (err) {
      alert('Error deleting member');
    }
  }

  return (
    <div className="glass-card rounded-2xl border border-slate-200 p-5 sm:p-6 mt-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-500" />
            {lang === 'bn' ? 'পরিবারের সদস্য' : 'Family Members'}
          </h3>
          <p className="text-[11px] text-slate-450 mt-0.5">
            {lang === 'bn' ? 'অন্যদের জন্য বুকিং করতে তাদের যোগ করুন' : 'Add family members to book appointments for them'}
          </p>
        </div>
        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/40 text-blue-600 text-xs font-bold rounded-lg transition-colors"
          >
            <Plus className="h-4 w-4" />
            {lang === 'bn' ? 'যোগ করুন' : 'Add New'}
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-400 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {isAdding && (
        <form onSubmit={handleAdd} className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'নাম' : 'Name'}
              </label>
              <input
                autoFocus
                type="text"
                value={addingName}
                onChange={e => setAddingName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50"
                placeholder={lang === 'bn' ? 'যেমন: আবদুর রহমান' : 'e.g. Abdur Rahman'}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'সম্পর্ক' : 'Relation'}
              </label>
              <input
                type="text"
                value={addingRelation}
                onChange={e => setAddingRelation(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50"
                placeholder={lang === 'bn' ? 'যেমন: বাবা' : 'e.g. Father'}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'বয়স' : 'Age'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={addingAge}
                onChange={e => setAddingAge(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50"
                placeholder="35"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'লিঙ্গ' : 'Gender'}
              </label>
              <select
                value={addingGender}
                onChange={e => setAddingGender(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50"
              >
                <option value="Male">{lang === 'bn' ? 'পুরুষ' : 'Male'}</option>
                <option value="Female">{lang === 'bn' ? 'মহিলা' : 'Female'}</option>
                <option value="Other">{lang === 'bn' ? 'অন্যান্য' : 'Other'}</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2 justify-end mt-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-4 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700 transition-colors"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitLoading}
              className="flex items-center gap-2 px-4 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors"
            >
              {submitLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
        </div>
      ) : members.length === 0 ? (
        <div className="text-center py-6 text-slate-500 text-xs font-medium">
          {lang === 'bn' ? 'কোনো সদস্য নেই' : 'No family members added'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {members.map(m => (
            <div key={m.id} className="group flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-200 hover:shadow-md transition-all">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  <TransliteratedText text={m.name} lang={lang} />
                </h4>
                <p className="text-[10px] text-slate-700 mt-0.5 flex gap-2">
                  {m.relationship && <span className="text-blue-400 font-semibold">{m.relationship}</span>}
                  {m.age && <span>{m.age} {lang === 'bn' ? 'বছর' : 'years'}</span>}
                  {m.gender && <span>{m.gender}</span>}
                </p>
              </div>
              <button
                onClick={() => handleDelete(m.id)}
                className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
