'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Plus, Loader2, ArrowLeft, X, CheckCircle, Printer } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';

interface Medicine {
  id: string;
  brand_name: string;
  generic_name: string;
  strength: string;
  dosage_form: string;
}

interface Diagnosis {
  id: string;
  name_en: string;
  name_bn: string;
}

interface Complaint {
  id: string;
  name_en: string;
  name_bn: string;
}

interface Investigation {
  id: string;
  name_en: string;
  name_bn: string;
}

export default function FastPrescriptionForm({ 
  appointmentId,
  initialPatientName = '',
  initialPatientAge = ''
}: { 
  appointmentId: string;
  initialPatientName?: string;
  initialPatientAge?: string;
}) {
  const router = useRouter();
  const { lang } = useLang();
  
  const t = {
    en: {
      patientName: 'Patient Name',
      namePlaceholder: 'Name (En/Bn)',
      age: 'Age',
      agePlaceholder: 'e.g. 35 Years',
      chiefComplaint: 'Chief Complaints',
      ccPlaceholder: "Type 'fe' for Fever...",
      diagnosis: 'Diagnosis',
      dxPlaceholder: "Type to search diagnosis...",
      investigations: 'Investigations / Tests',
      testPlaceholder: "Type 'cb' for CBC...",
      rx: 'Medicines',
      rxSearch: 'Search medicines... (e.g. Napa)',
      addCustomDx: 'Add',
      addCustomMed: 'Add',
      asCustomMed: 'as Custom Medicine',
      beforeMeal: 'Before Meal',
      afterMeal: 'After Meal',
      days: 'Days',
      months: 'Months',
      searchAbove: 'Search above to add medicines...',
      save: 'Save',
      saved: 'Saved!'
    },
    bn: {
      patientName: 'রোগীর নাম',
      namePlaceholder: 'নাম (বাংলা বা ইংরেজি)',
      age: 'বয়স',
      agePlaceholder: 'যেমন: ৩৫ বছর',
      chiefComplaint: 'প্রধান সমস্যা',
      ccPlaceholder: "জ্বর বা মাথা ব্যথা লিখুন...",
      diagnosis: 'রোগ নির্ণয়',
      dxPlaceholder: "রোগের নাম লিখুন...",
      investigations: 'পরীক্ষা / টেস্ট',
      testPlaceholder: "যেমন: CBC...",
      rx: 'ওষুধ',
      rxSearch: 'ওষুধ সার্চ করুন... (যেমন: Napa)',
      addCustomDx: 'যোগ করুন',
      addCustomMed: 'যোগ করুন',
      asCustomMed: 'কাস্টম ওষুধ হিসেবে',
      beforeMeal: 'খাওয়ার পূর্বে',
      afterMeal: 'খাওয়ার পরে',
      days: 'দিন',
      months: 'মাস',
      searchAbove: 'ওষুধ যুক্ত করতে উপরে সার্চ করুন...',
      save: 'সেভ করুন',
      saved: 'সেভ হয়েছে!'
    }
  }[lang];

  // Patient Details
  const [patientName, setPatientName] = useState(initialPatientName);
  const [patientAge, setPatientAge] = useState(initialPatientAge);

  // Autocomplete UI States
  const [compQuery, setCompQuery] = useState('');
  const [compResults, setCompResults] = useState<Complaint[]>([]);

  const [diagQuery, setDiagQuery] = useState('');
  const [diagResults, setDiagResults] = useState<Diagnosis[]>([]);
  
  const [medQuery, setMedQuery] = useState('');
  const [medResults, setMedResults] = useState<Medicine[]>([]);
  
  const [testQuery, setTestQuery] = useState('');
  const [testResults, setTestResults] = useState<Investigation[]>([]);

  // Selected Items
  const [selectedComplaints, setSelectedComplaints] = useState<Complaint[]>([]);
  const [selectedDiagnoses, setSelectedDiagnoses] = useState<Diagnosis[]>([]);
  const [selectedTests, setSelectedTests] = useState<Investigation[]>([]);
  const [prescribedMedicines, setPrescribedMedicines] = useState<any[]>([]);

  // Initial Data Fetch
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/dashboard/prescriptions?appointment_id=${appointmentId}&t=${Date.now()}`)
      .then(res => res.json())
      .then(data => {
        if (data.prescription) {
          const rx = data.prescription;
          if (rx.chief_complaint) {
            const complaints = rx.chief_complaint.split(',').map((c: string, i: number) => ({ id: `saved_c_${i}`, name_en: c.trim(), name_bn: '' })).filter((c: any) => c.name_en);
            setSelectedComplaints(complaints);
          }
          if (rx.diagnoses && Array.isArray(rx.diagnoses)) {
            const dxs = rx.diagnoses.map((d: any, i: number) => ({ id: d.id || `saved_d_${i}`, name_en: d.name, name_bn: '' }));
            setSelectedDiagnoses(dxs);
          }
          if (rx.investigations) {
            const tests = rx.investigations.map((inv: any, i: number) => ({
              id: inv.investigation_id || `custom_saved_${i}`,
              name_en: inv.investigation ? inv.investigation.name_en : inv.custom_test_name,
              name_bn: ''
            }));
            setSelectedTests(tests);
          }
          if (rx.items) {
            const meds = rx.items.map((item: any, i: number) => ({
              id: item.medicine_id || `custom_saved_${i}`,
              brand_name: item.medicine ? item.medicine.brand_name : item.custom_medicine_name,
              generic_name: item.medicine ? item.medicine.generic_name : '',
              strength: item.dose || (item.medicine ? item.medicine.strength : ''),
              dosage_form: item.medicine ? item.medicine.dosage_form : '',
              timing: item.frequency,
              condition: item.timing,
              duration: item.duration
            }));
            setPrescribedMedicines(meds);
          }
        }
      })
      .catch(console.error)
      .finally(() => setInitialLoading(false));
  }, [appointmentId]);

  // Debounced Search Effects
  useEffect(() => {
    if (compQuery.length >= 1) {
      fetch(`/api/complaints/search?q=${compQuery}`)
        .then(res => res.json())
        .then(data => setCompResults(data.results));
    } else {
      setCompResults([]);
    }
  }, [compQuery]);

  useEffect(() => {
    if (diagQuery.length >= 2) {
      fetch(`/api/diagnoses/search?q=${diagQuery}`)
        .then(res => res.json())
        .then(data => setDiagResults(data.results));
    } else {
      setDiagResults([]);
    }
  }, [diagQuery]);

  useEffect(() => {
    if (medQuery.length >= 2) {
      fetch(`/api/medicines/search?q=${medQuery}`)
        .then(res => res.json())
        .then(data => setMedResults(data.results));
    } else {
      setMedResults([]);
    }
  }, [medQuery]);

  useEffect(() => {
    if (testQuery.length >= 1) {
      fetch(`/api/investigations/search?q=${testQuery}`)
        .then(res => res.json())
        .then(data => setTestResults(data.results));
    } else {
      setTestResults([]);
    }
  }, [testQuery]);

  const addComplaint = (comp: Complaint) => {
    if (!selectedComplaints.find(c => c.name_en === comp.name_en)) {
      setSelectedComplaints([...selectedComplaints, comp]);
    }
    setCompQuery('');
    setCompResults([]);
  };

  const addDiagnosis = (diag: Diagnosis) => {
    if (!selectedDiagnoses.find(d => d.name_en === diag.name_en)) {
      setSelectedDiagnoses([...selectedDiagnoses, diag]);
    }
    setDiagQuery('');
    setDiagResults([]);
  };

  const addTest = (test: Investigation) => {
    if (!selectedTests.find(t => t.name_en === test.name_en)) {
      setSelectedTests([...selectedTests, test]);
    }
    setTestQuery('');
    setTestResults([]);
  };

  const addMedicine = (med: Medicine) => {
    setPrescribedMedicines([...prescribedMedicines, {
      ...med,
      timing: '1+0+1',
      condition: t.afterMeal,
      duration: `5 ${t.days}`
    }]);
    setMedQuery('');
    setMedResults([]);
  };

  const updateMedicine = (index: number, field: string, value: string) => {
    const updated = [...prescribedMedicines];
    updated[index][field] = value;
    setPrescribedMedicines(updated);
  };

  const removeMedicine = (index: number) => {
    const updated = [...prescribedMedicines];
    updated.splice(index, 1);
    setPrescribedMedicines(updated);
  };

  const [loadingAction, setLoadingAction] = useState<'print' | 'done' | 'saved' | null>(null);

  const saveData = async () => {
    try {
      const payload = {
        appointment_id: appointmentId,
        chief_complaint: selectedComplaints.map(c => c.name_en).join(', '),
        diagnoses: selectedDiagnoses.map(d => ({ name: d.name_en })),
        investigations: selectedTests.map(t => ({ 
          investigation_id: t.id.startsWith('custom_') ? null : t.id,
          custom_test_name: t.id.startsWith('custom_') ? t.name_en : null 
        })),
        items: prescribedMedicines.map(m => ({
          medicine_id: m.id.startsWith('custom_') ? null : m.id,
          custom_medicine_name: m.id.startsWith('custom_') ? m.brand_name : null,
          dose: m.strength,
          frequency: m.timing,
          timing: m.condition,
          duration: m.duration,
        }))
      };
      
      const res = await fetch('/api/dashboard/prescriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) throw new Error('Failed to save prescription');
      return true;
    } catch (error) {
      console.error(error);
      alert('Error saving prescription');
      return false;
    }
  };

  const handleDone = async () => {
    setLoadingAction('done');
    const success = await saveData();
    if (success) {
      setLoadingAction('saved');
      setTimeout(() => setLoadingAction(null), 2000);
    } else {
      setLoadingAction(null);
    }
  };

  const handlePrint = async () => {
    setLoadingAction('print');
    const success = await saveData();
    setLoadingAction(null);
    if (success) {
      window.open(`/dashboard/prescriptions/${appointmentId}/print`, '_blank');
    }
  };

  if (initialLoading) {
    return <div className="flex justify-center items-center py-20 text-slate-700"><Loader2 className="w-8 h-8 animate-spin" /></div>;
  }

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-6 text-slate-800">
      <div className="flex items-center justify-between">
        <button onClick={() => router.push('/dashboard/appointments')} className="flex items-center text-slate-700 hover:text-slate-900">
          <ArrowLeft className="w-5 h-5 mr-2" /> Back
        </button>
        <div className="flex items-center gap-3">
          <button onClick={handlePrint} disabled={loadingAction !== null} className="flex items-center px-4 py-2 bg-slate-50 hover:bg-slate-200 text-slate-900 rounded-xl font-medium transition-colors disabled:opacity-50 border border-slate-200">
            {loadingAction === 'print' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Printer className="w-4 h-4 mr-2" />} 
            Print
          </button>
          <button onClick={handleDone} disabled={loadingAction !== null} className={`flex items-center px-4 py-2 text-white rounded-xl font-medium transition-colors disabled:opacity-80 ${loadingAction === 'saved' ? 'bg-emerald-600' : 'bg-blue-600 hover:bg-blue-500'}`}>
            {loadingAction === 'done' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : loadingAction === 'saved' ? <CheckCircle className="w-4 h-4 mr-2" /> : <CheckCircle className="w-4 h-4 mr-2" />} 
            {loadingAction === 'saved' ? t.saved : t.save}
          </button>
        </div>
      </div>

      {/* Patient Info */}
      <div className="grid grid-cols-2 gap-4 bg-white p-4 rounded-2xl border border-slate-200">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">{t.patientName}</label>
          <input 
            type="text" value={patientName} onChange={e => setPatientName(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500" 
            placeholder={t.namePlaceholder} 
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">{t.age}</label>
          <input 
            type="text" value={patientAge} onChange={e => setPatientAge(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500" 
            placeholder={t.agePlaceholder} 
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Left Column (Sickness & Tests) */}
        <div className="col-span-1 space-y-6">
          
          {/* Chief Complaints */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <h3 className="font-semibold mb-3 flex items-center">{t.chiefComplaint}</h3>
            <div className="relative">
              <input 
                type="text" value={compQuery} onChange={e => setCompQuery(e.target.value)}
                placeholder={t.ccPlaceholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
              />
              {compQuery.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-slate-50 border border-slate-200 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                  <div onClick={() => addComplaint({ id: `custom_${Date.now()}`, name_en: compQuery, name_bn: '' })} className="px-3 py-2 text-blue-400 hover:bg-slate-200 cursor-pointer text-sm border-b border-slate-200/50 flex items-center gap-2">
                    <Plus className="w-3 h-3" /> {t.addCustomDx} &quot;{compQuery}&quot;
                  </div>
                  {compResults.map(c => (
                    <div key={c.id} onClick={() => addComplaint(c)} className="px-3 py-2 hover:bg-slate-200 cursor-pointer text-sm">
                      {c.name_en} {c.name_bn && `(${c.name_bn})`}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedComplaints.map(c => (
                <span key={c.id} className="inline-flex items-center px-2.5 py-1 rounded-md text-xs bg-slate-50 border border-slate-200">
                  {c.name_en}
                  <button onClick={() => setSelectedComplaints(selectedComplaints.filter(x => x.name_en !== c.name_en))} className="ml-1.5 text-slate-700 hover:text-red-400"><X className="w-3 h-3"/></button>
                </span>
              ))}
            </div>
          </div>

          {/* Diagnosis */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <h3 className="font-semibold mb-3 flex items-center">{t.diagnosis}</h3>
            <div className="relative">
              <input 
                type="text" value={diagQuery} onChange={e => setDiagQuery(e.target.value)}
                placeholder={t.dxPlaceholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
              />
              {diagQuery.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-slate-50 border border-slate-200 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                  <div onClick={() => addDiagnosis({ id: `custom_${Date.now()}`, name_en: diagQuery, name_bn: '' })} className="px-3 py-2 text-blue-400 hover:bg-slate-200 cursor-pointer text-sm border-b border-slate-200/50 flex items-center gap-2">
                    <Plus className="w-3 h-3" /> {t.addCustomDx} &quot;{diagQuery}&quot;
                  </div>
                  {diagResults.map(d => (
                    <div key={d.id} onClick={() => addDiagnosis(d)} className="px-3 py-2 hover:bg-slate-200 cursor-pointer text-sm">
                      {d.name_en} {d.name_bn && `(${d.name_bn})`}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedDiagnoses.map(d => (
                <span key={d.id} className="inline-flex items-center px-2.5 py-1 rounded-md text-xs bg-slate-50 border border-slate-200">
                  {d.name_en}
                  <button onClick={() => setSelectedDiagnoses(selectedDiagnoses.filter(x => x.name_en !== d.name_en))} className="ml-1.5 text-slate-700 hover:text-red-400"><X className="w-3 h-3"/></button>
                </span>
              ))}
            </div>
          </div>

          {/* Investigations */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <h3 className="font-semibold mb-3">{t.investigations}</h3>
            <div className="relative">
              <input 
                type="text" value={testQuery} onChange={e => setTestQuery(e.target.value)}
                placeholder={t.testPlaceholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
              />
              {testQuery.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-slate-50 border border-slate-200 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                  <div onClick={() => addTest({ id: `custom_${Date.now()}`, name_en: testQuery, name_bn: '' })} className="px-3 py-2 text-emerald-400 hover:bg-slate-200 cursor-pointer text-sm border-b border-slate-200/50 flex items-center gap-2">
                    <Plus className="w-3 h-3" /> {t.addCustomDx} &quot;{testQuery}&quot;
                  </div>
                  {testResults.map(t => (
                    <div key={t.id} onClick={() => addTest(t)} className="px-3 py-2 hover:bg-slate-200 cursor-pointer text-sm">
                      {t.name_en}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-3 flex flex-col gap-2">
              {selectedTests.map(t => (
                <span key={t.id} className="inline-flex justify-between items-center px-2.5 py-1.5 rounded-md text-sm bg-slate-50 border border-slate-200">
                  {t.name_en}
                  <button onClick={() => setSelectedTests(selectedTests.filter(x => x.name_en !== t.name_en))} className="text-slate-700 hover:text-red-400"><X className="w-4 h-4"/></button>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (Medicines) */}
        <div className="col-span-2 bg-white p-4 rounded-2xl border border-slate-200">
          <h3 className="font-semibold mb-3">{t.rx}</h3>
          <div className="relative mb-6">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-700" />
            <input 
              type="text" value={medQuery} onChange={e => setMedQuery(e.target.value)}
              placeholder={t.rxSearch}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-blue-500"
            />
            {medQuery.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-slate-50 border border-slate-200 rounded-lg shadow-xl max-h-64 overflow-y-auto">
                <div onClick={() => addMedicine({ id: `custom_${Date.now()}`, brand_name: medQuery, generic_name: '', strength: '', dosage_form: '' })} className="px-3 py-2 text-blue-400 hover:bg-slate-200 cursor-pointer text-sm border-b border-slate-200/50 flex items-center gap-2">
                  <Plus className="w-3 h-3" /> {t.addCustomMed} &quot;{medQuery}&quot; {t.asCustomMed}
                </div>
                {medResults.map(m => (
                  <div key={m.id} onClick={() => addMedicine(m)} className="px-3 py-2 hover:bg-slate-200 cursor-pointer border-b border-slate-200/50 last:border-0 flex justify-between items-center">
                    <div>
                      <span className="font-medium text-blue-400">{m.brand_name}</span> <span className="text-xs text-slate-700">{m.strength}</span>
                      <div className="text-xs text-slate-700">{m.generic_name} • {m.dosage_form}</div>
                    </div>
                    <Plus className="w-4 h-4 text-slate-700" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            {prescribedMedicines.map((med, idx) => (
              <div key={idx} className="bg-slate-50 p-3 rounded-xl border border-slate-200 relative">
                <button onClick={() => removeMedicine(idx)} className="absolute top-3 right-3 text-slate-700 hover:text-red-400"><X className="w-4 h-4"/></button>
                <div className="font-medium text-blue-400 mb-2">
                  {idx + 1}. {med.brand_name} <span className="text-xs text-slate-700">{med.strength} ({med.dosage_form})</span>
                </div>
                
                <div className="flex flex-wrap gap-4 items-center">
                  <div className="flex bg-white rounded-lg overflow-hidden border border-slate-200">
                    {['1+0+1', '1+1+1', '0+0+1', '1+0+0', '0+1+0'].map(t => (
                      <button 
                        key={t} onClick={() => updateMedicine(idx, 'timing', t)}
                        className={`px-3 py-1.5 text-xs font-medium border-r border-slate-200 last:border-0 ${med.timing === t ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-50'}`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  
                  <div className="flex bg-white rounded-lg overflow-hidden border border-slate-200">
                    {[t.beforeMeal, t.afterMeal].map(c => (
                      <button 
                        key={c} onClick={() => updateMedicine(idx, 'condition', c)}
                        className={`px-3 py-1.5 text-xs font-medium border-r border-slate-200 last:border-0 ${med.condition === c ? 'bg-indigo-600 text-white' : 'text-slate-700 hover:bg-slate-50'}`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center space-x-2">
                    <input 
                      type="text" value={med.duration.split(' ')[0]} 
                      onChange={e => updateMedicine(idx, 'duration', `${e.target.value} ${med.duration.split(' ')[1] || 'Days'}`)}
                      className="w-12 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-center focus:outline-none focus:border-blue-500" 
                    />
                    <select 
                      value={med.duration.split(' ')[1] || t.days}
                      onChange={e => updateMedicine(idx, 'duration', `${med.duration.split(' ')[0]} ${e.target.value}`)}
                      className="bg-white border border-slate-200 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500 text-slate-700"
                    >
                      <option value={t.days}>{t.days}</option>
                      <option value={t.months}>{t.months}</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
            {prescribedMedicines.length === 0 && (
              <div className="text-center py-8 text-slate-700 text-sm border-2 border-dashed border-slate-200 rounded-xl">
                {t.searchAbove}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
