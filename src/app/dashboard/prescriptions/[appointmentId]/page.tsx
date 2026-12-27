'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Save,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Plus,
  Trash2,
  Printer,
  Search,
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { resolvePatientName } from '@/lib/name-helper';

export default function DigitalPrescriptionBuilder({ params }: { params: Promise<{ appointmentId: string }> }) {
  const router = useRouter();
  const { lang } = useLang();
  const { appointmentId } = React.use(params);

  const t = lang === 'bn' ? {
    backToAppointments: 'অ্যাপয়েন্টমেন্টে ফিরে যান',
    writePrescription: 'প্রেসক্রিপশন তৈরি করুন',
    patient: 'রোগী',
    saveDraft: 'ড্রাফট সেভ করুন',
    saveAndPrint: 'সেভ এবং প্রিন্ট করুন',
    symptomsTitle: 'লক্ষণসমূহ (Symptoms)',
    symptomsPlaceholder: 'যেমন: ৩ দিন ধরে জ্বর',
    diagnosesTitle: 'রোগ নির্ণয় (Diagnoses)',
    diagnosesPlaceholder: 'যেমন: ভাইরাল ফিভার',
    investigationsTitle: 'পরীক্ষাসমূহ (Investigations)',
    investigationsPlaceholder: 'যেমন: সিবিসি (CBC)',
    adviceTitle: 'পরামর্শ (Advice)',
    advicePlaceholder: 'যেমন: প্রচুর পানি পান করুন',
    searchPlaceholder: 'ওষুধ খুঁজুন...',
    searching: 'খোঁজা হচ্ছে...',
    searchMedicineMsg: 'এখানে ওষুধ খুঁজুন এবং যোগ করুন',
    dosage: 'ডোজ',
    duration: 'সময়কাল',
    instruction: 'নির্দেশনা',
    loading: 'লোড হচ্ছে...',
    errorMsg: 'ত্রুটি দেখা দিয়েছে',
    beforeMeal: 'খাওয়ার পূর্বে',
    afterMeal: 'খাওয়ার পরে',
    days: 'দিন',
    months: 'মাস'
  } : {
    backToAppointments: 'Back to Appointments',
    writePrescription: 'Write Prescription',
    patient: 'Patient',
    saveDraft: 'Save Draft',
    saveAndPrint: 'Save & Print',
    symptomsTitle: 'C/C (Symptoms)',
    symptomsPlaceholder: 'e.g. Fever for 3 days',
    diagnosesTitle: 'Diagnoses',
    diagnosesPlaceholder: 'e.g. Viral Fever',
    investigationsTitle: 'Investigations',
    investigationsPlaceholder: 'e.g. CBC',
    adviceTitle: 'Advice',
    advicePlaceholder: 'e.g. Drink plenty of water',
    searchPlaceholder: 'Search medicines...',
    searching: 'Searching...',
    searchMedicineMsg: 'Search and add medicines here',
    dosage: 'Dosage',
    duration: 'Duration',
    instruction: 'Instruction',
    loading: 'Loading...',
    errorMsg: 'Error',
    beforeMeal: 'Before Meal',
    afterMeal: 'After Meal',
    days: 'Days',
    months: 'Months'
  };

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [patient, setPatient] = useState<any>(null);

  // States
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [diagnoses, setDiagnoses] = useState<string[]>([]);
  const [investigations, setInvestigations] = useState<string[]>([]);
  const [advice, setAdvice] = useState<string[]>([]);
  const [medicines, setMedicines] = useState<any[]>([]);

  // Inputs
  const [sympInput, setSympInput] = useState('');
  const [diagInput, setDiagInput] = useState('');
  const [invInput, setInvInput] = useState('');
  const [advInput, setAdvInput] = useState('');

  // Drug Search
  const [drugSearch, setDrugSearch] = useState('');
  const [drugResults, setDrugResults] = useState<any[]>([]);
  const [searchingDrug, setSearchingDrug] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Autocomplete Results & Refs
  const [sympResults, setSympResults] = useState<any[]>([]);
  const [diagResults, setDiagResults] = useState<any[]>([]);
  const [invResults, setInvResults] = useState<any[]>([]);
  const searchSympTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const searchDiagTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const searchInvTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    async function loadRx() {
      try {
        const res = await fetch(`/api/dashboard/prescriptions/${appointmentId}`);
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            router.replace('/dashboard');
            return;
          }
          throw new Error('Failed to load prescription');
        }
        const data = await res.json();
        setPatient(data.patient);
        if (data.prescription) {
          const rx = data.prescription;
          setSymptoms(Array.isArray(rx.symptoms) ? rx.symptoms : []);
          setDiagnoses(Array.isArray(rx.diagnosis) ? rx.diagnosis : []);
          setInvestigations(Array.isArray(rx.investigations) ? rx.investigations : []);
          setAdvice(Array.isArray(rx.advice) ? rx.advice : []);
          setMedicines(Array.isArray(rx.medicines) ? rx.medicines : []);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error');
      } finally {
        setLoading(false);
      }
    }
    loadRx();
  }, [appointmentId, router]);

  // Drug Autocomplete
  useEffect(() => {
    if (drugSearch.trim().length < 2) {
      setDrugResults([]);
      return;
    }
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    
    searchTimeoutRef.current = setTimeout(async () => {
      setSearchingDrug(true);
      try {
        const res = await fetch(`/api/dashboard/autocomplete?type=drug&q=${encodeURIComponent(drugSearch)}`);
        if (res.ok) {
          const data = await res.json();
          setDrugResults(data.results || []);
        }
      } finally {
        setSearchingDrug(false);
      }
    }, 500);

    return () => clearTimeout(searchTimeoutRef.current!);
  }, [drugSearch]);

  useEffect(() => {
    if (sympInput.trim().length < 2) { setSympResults([]); return; }
    if (searchSympTimeoutRef.current) clearTimeout(searchSympTimeoutRef.current);
    searchSympTimeoutRef.current = setTimeout(async () => {
      const res = await fetch(`/api/dashboard/autocomplete?type=symptom&q=${encodeURIComponent(sympInput)}`);
      if (res.ok) setSympResults((await res.json()).results || []);
    }, 400);
    return () => clearTimeout(searchSympTimeoutRef.current!);
  }, [sympInput]);

  useEffect(() => {
    if (diagInput.trim().length < 2) { setDiagResults([]); return; }
    if (searchDiagTimeoutRef.current) clearTimeout(searchDiagTimeoutRef.current);
    searchDiagTimeoutRef.current = setTimeout(async () => {
      const res = await fetch(`/api/dashboard/autocomplete?type=diagnosis&q=${encodeURIComponent(diagInput)}`);
      if (res.ok) setDiagResults((await res.json()).results || []);
    }, 400);
    return () => clearTimeout(searchDiagTimeoutRef.current!);
  }, [diagInput]);

  useEffect(() => {
    if (invInput.trim().length < 2) { setInvResults([]); return; }
    if (searchInvTimeoutRef.current) clearTimeout(searchInvTimeoutRef.current);
    searchInvTimeoutRef.current = setTimeout(async () => {
      const res = await fetch(`/api/dashboard/autocomplete?type=investigation&q=${encodeURIComponent(invInput)}`);
      if (res.ok) setInvResults((await res.json()).results || []);
    }, 400);
    return () => clearTimeout(searchInvTimeoutRef.current!);
  }, [invInput]);

  const addArrayItem = (setter: any, input: string, setInput: any) => {
    if (input.trim()) {
      setter((prev: string[]) => [...prev, input.trim()]);
      setInput('');
    }
  };

  const removeArrayItem = (setter: any, index: number) => {
    setter((prev: string[]) => prev.filter((_, i) => i !== index));
  };

  const addMedicine = (drug: any) => {
    setMedicines(prev => [...prev, {
      id: drug.id,
      brand_name: drug.brand_name,
      generic_name: drug.generic_name,
      form: drug.form,
      strength: drug.strength,
      dosage: '1+0+1',
      duration: `7 ${t.days}`,
      instruction: t.afterMeal
    }]);
    setDrugSearch('');
    setDrugResults([]);
  };

  const updateMedicine = (index: number, field: string, value: string) => {
    setMedicines(prev => {
      const newMeds = [...prev];
      newMeds[index] = { ...newMeds[index], [field]: value };
      return newMeds;
    });
  };

  const handleSave = async (isPrint = false) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard/prescriptions/${appointmentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptoms,
          diagnosis: diagnoses,
          investigations,
          advice,
          medicines,
          status: isPrint ? 'completed' : 'draft'
        })
      });
      if (!res.ok) throw new Error(t.errorMsg);
      
      if (isPrint) {
        window.open(`/dashboard/prescriptions/${appointmentId}/print`, '_blank');
      } else {
        router.push('/dashboard/prescriptions');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorMsg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-12 flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>;
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <button
            onClick={() => router.push('/dashboard/appointments')}
            className="flex items-center space-x-1 text-slate-500 hover:text-slate-900 transition-colors mb-2 text-sm font-medium"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.backToAppointments}</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {t.writePrescription}
          </h1>
          {patient && (
            <p className="text-sm font-semibold text-blue-600 mt-1">
              {t.patient}: {patient.full_name || resolvePatientName(patient.name_en, patient.name_bn, lang)} ({patient.age || patient.age_at_registration || ''})
            </p>
          )}
        </div>
        <div className="flex gap-2 flex-wrap sm:flex-nowrap">
          <button
            onClick={() => handleSave(false)}
            disabled={saving}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-4 sm:px-5 py-2.5 rounded-xl font-semibold transition-colors disabled:opacity-50 text-xs sm:text-sm"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {t.saveDraft}
          </button>
          <button
            onClick={() => handleSave(true)}
            disabled={saving}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 sm:px-5 py-2.5 rounded-xl font-semibold transition-colors disabled:opacity-50 shadow-lg shadow-blue-500/30 text-xs sm:text-sm"
          >
            <Printer className="h-4 w-4" />
            {t.saveAndPrint}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-600 flex items-start gap-2 rounded-xl text-sm font-semibold">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column - Clinical Info */}
        <div className="lg:col-span-4 space-y-4">
          
          {/* Symptoms */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3 border-b pb-2">{t.symptomsTitle}</h3>
            <div className="flex gap-2 mb-3 relative">
              <input 
                type="text" 
                value={sympInput}
                onChange={e => { setSympInput(e.target.value); setSympResults([]); }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    addArrayItem(setSymptoms, sympInput, setSympInput);
                    setSympResults([]);
                  }
                }}
                placeholder={t.symptomsPlaceholder}
                className="flex-1 border rounded-lg px-3 py-1.5 text-sm outline-none focus:border-blue-500"
              />
              <button onClick={() => { addArrayItem(setSymptoms, sympInput, setSympInput); setSympResults([]); }} className="bg-slate-100 p-2 rounded-lg hover:bg-slate-200"><Plus className="h-4 w-4" /></button>
              
              {sympResults.length > 0 && (
                <div className="absolute top-full left-0 right-10 mt-1 bg-white border border-slate-200 shadow-xl rounded-xl max-h-48 overflow-y-auto z-40">
                  {sympResults.map((res, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        addArrayItem(setSymptoms, res.name, setSympInput);
                        setSympResults([]);
                      }}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50"
                    >
                      {res.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <ul className="space-y-2">
              {symptoms.map((s, i) => (
                <li key={i} className="flex justify-between items-center text-sm bg-slate-50 px-3 py-1.5 rounded-lg text-slate-700">
                  <span>{s}</span>
                  <button onClick={() => removeArrayItem(setSymptoms, i)} className="text-red-500 hover:bg-red-100 p-1 rounded"><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          </div>

          {/* O/E or Diagnoses */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3 border-b pb-2">{t.diagnosesTitle}</h3>
            <div className="flex gap-2 mb-3 relative">
              <input 
                type="text" 
                value={diagInput}
                onChange={e => { setDiagInput(e.target.value); setDiagResults([]); }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    addArrayItem(setDiagnoses, diagInput, setDiagInput);
                    setDiagResults([]);
                  }
                }}
                placeholder={t.diagnosesPlaceholder}
                className="flex-1 border rounded-lg px-3 py-1.5 text-sm outline-none focus:border-blue-500"
              />
              <button onClick={() => { addArrayItem(setDiagnoses, diagInput, setDiagInput); setDiagResults([]); }} className="bg-slate-100 p-2 rounded-lg hover:bg-slate-200"><Plus className="h-4 w-4" /></button>

              {diagResults.length > 0 && (
                <div className="absolute top-full left-0 right-10 mt-1 bg-white border border-slate-200 shadow-xl rounded-xl max-h-48 overflow-y-auto z-40">
                  {diagResults.map((res, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        addArrayItem(setDiagnoses, res.name, setDiagInput);
                        setDiagResults([]);
                      }}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50"
                    >
                      {res.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <ul className="space-y-2">
              {diagnoses.map((d, i) => (
                <li key={i} className="flex justify-between items-center text-sm bg-slate-50 px-3 py-1.5 rounded-lg text-slate-700">
                  <span>{d}</span>
                  <button onClick={() => removeArrayItem(setDiagnoses, i)} className="text-red-500 hover:bg-red-100 p-1 rounded"><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          </div>

          {/* Investigations */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3 border-b pb-2">{t.investigationsTitle}</h3>
            <div className="flex gap-2 mb-3 relative">
              <input 
                type="text" 
                value={invInput}
                onChange={e => { setInvInput(e.target.value); setInvResults([]); }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    addArrayItem(setInvestigations, invInput, setInvInput);
                    setInvResults([]);
                  }
                }}
                placeholder={t.investigationsPlaceholder}
                className="flex-1 border rounded-lg px-3 py-1.5 text-sm outline-none focus:border-blue-500"
              />
              <button onClick={() => { addArrayItem(setInvestigations, invInput, setInvInput); setInvResults([]); }} className="bg-slate-100 p-2 rounded-lg hover:bg-slate-200"><Plus className="h-4 w-4" /></button>
              
              {invResults.length > 0 && (
                <div className="absolute top-full left-0 right-10 mt-1 bg-white border border-slate-200 shadow-xl rounded-xl max-h-48 overflow-y-auto z-40">
                  {invResults.map((res, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        addArrayItem(setInvestigations, res.name, setInvInput);
                        setInvResults([]);
                      }}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50"
                    >
                      {res.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <ul className="space-y-2">
              {investigations.map((inv, i) => (
                <li key={i} className="flex justify-between items-center text-sm bg-slate-50 px-3 py-1.5 rounded-lg text-slate-700">
                  <span>{inv}</span>
                  <button onClick={() => removeArrayItem(setInvestigations, i)} className="text-red-500 hover:bg-red-100 p-1 rounded"><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          </div>

          {/* Advice */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3 border-b pb-2">{t.adviceTitle}</h3>
            <div className="flex gap-2 mb-3">
              <input 
                type="text" 
                value={advInput}
                onChange={e => setAdvInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addArrayItem(setAdvice, advInput, setAdvInput)}
                placeholder={t.advicePlaceholder}
                className="flex-1 border rounded-lg px-3 py-1.5 text-sm outline-none focus:border-blue-500"
              />
              <button onClick={() => addArrayItem(setAdvice, advInput, setAdvInput)} className="bg-slate-100 p-2 rounded-lg hover:bg-slate-200"><Plus className="h-4 w-4" /></button>
            </div>
            <ul className="space-y-2">
              {advice.map((adv, i) => (
                <li key={i} className="flex justify-between items-center text-sm bg-slate-50 px-3 py-1.5 rounded-lg text-slate-700">
                  <span>{adv}</span>
                  <button onClick={() => removeArrayItem(setAdvice, i)} className="text-red-500 hover:bg-red-100 p-1 rounded"><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          </div>

        </div>

        {/* Right Column - Medicines */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col h-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4 mb-6">
            <h2 className="text-2xl font-serif font-bold text-slate-900 italic">Rx</h2>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input 
                type="text"
                value={drugSearch}
                onChange={e => setDrugSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-600 outline-none"
              />
              
              {/* Autocomplete Dropdown */}
              {(drugResults.length > 0 || searchingDrug) && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 shadow-xl rounded-xl max-h-64 overflow-y-auto z-50 p-2">
                  {searchingDrug ? (
                    <div className="p-3 text-center text-xs text-slate-500">{t.searching}</div>
                  ) : (
                    drugResults.map((drug, i) => (
                      <button
                        key={i}
                        onClick={() => addMedicine(drug)}
                        className="w-full text-left p-2 hover:bg-blue-50 rounded-lg flex flex-col"
                      >
                        <span className="font-bold text-sm text-slate-900">{drug.brand_name} <span className="text-[10px] text-slate-500 font-normal">{drug.form} {drug.strength}</span></span>
                        <span className="text-[10px] text-slate-500">{drug.generic_name}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {medicines.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
              <Search className="h-12 w-12 mb-3 opacity-20" />
              <p>{t.searchMedicineMsg}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {medicines.map((med, i) => (
                <div key={i} className="flex items-start gap-4 p-4 border border-slate-100 bg-slate-50 rounded-xl relative group">
                  <div className="text-lg font-bold text-slate-300 select-none pt-1">
                    {i + 1}.
                  </div>
                  <div className="flex-1 space-y-3">
                    <div>
                      <div className="font-bold text-slate-900 text-base">{med.brand_name} <span className="text-xs font-normal text-slate-500">{med.strength}</span></div>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">{med.form} | {med.generic_name}</div>
                    </div>
                    
                    <div className="flex flex-wrap gap-3 items-center pt-1">
                      <div className="flex bg-white rounded-lg overflow-hidden border border-slate-200 shadow-sm">
                        {['1+0+1', '1+1+1', '0+0+1', '1+0+0', '0+1+0'].map(dos => (
                          <button 
                            key={dos} 
                            onClick={() => updateMedicine(i, 'dosage', dos)}
                            className={`px-2.5 py-1.5 text-[11px] font-bold border-r border-slate-200 last:border-0 transition-colors ${med.dosage === dos ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                          >
                            {dos}
                          </button>
                        ))}
                      </div>
                      
                      <div className="flex bg-white rounded-lg overflow-hidden border border-slate-200 shadow-sm">
                        {[t.beforeMeal, t.afterMeal].map(inst => (
                          <button 
                            key={inst} 
                            onClick={() => updateMedicine(i, 'instruction', inst)}
                            className={`px-3 py-1.5 text-[11px] font-bold border-r border-slate-200 last:border-0 transition-colors ${med.instruction === inst ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                          >
                            {inst}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center space-x-1 bg-white border border-slate-200 rounded-lg p-1 shadow-sm">
                        <input 
                          type="text" 
                          value={(med.duration || '').split(' ')[0] || ''} 
                          onChange={e => updateMedicine(i, 'duration', `${e.target.value} ${(med.duration || '').split(' ')[1] || t.days}`)}
                          className="w-10 bg-transparent px-1 py-0.5 text-xs text-center font-bold text-slate-700 outline-none" 
                        />
                        <select 
                          value={(med.duration || '').split(' ')[1] || t.days}
                          onChange={e => updateMedicine(i, 'duration', `${(med.duration || '').split(' ')[0] || '7'} ${e.target.value}`)}
                          className="bg-slate-50 border-none rounded px-1 py-0.5 text-[11px] font-bold focus:outline-none focus:ring-0 text-slate-600 cursor-pointer"
                        >
                          <option value={t.days}>{t.days}</option>
                          <option value={t.months}>{t.months}</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => setMedicines(prev => prev.filter((_, idx) => idx !== i))}
                    className="absolute top-4 right-4 text-slate-300 hover:text-red-500 transition-colors bg-white hover:bg-red-50 rounded-lg p-1.5 border border-transparent hover:border-red-200"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
