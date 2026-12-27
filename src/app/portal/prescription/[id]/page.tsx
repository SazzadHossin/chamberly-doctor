'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Printer } from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';

const translations = {
  en: {
    back: 'Back',
    print: 'Print / Download',
    loading: 'Loading Prescription...',
    unknownPatient: 'Unknown Patient',
    age: 'Age',
    gender: 'Gender',
    date: 'Date',
    patientName: 'Patient Name',
    chiefComplaint: 'Chief Complaint',
    symptoms: 'Symptoms',
    diagnosis: 'Diagnosis',
    investigations: 'Investigations / Tests',
    advice: 'Advice & Instructions',
    nextVisit: 'Next Visit',
    notSpecified: 'Not specified',
    bmdc: 'BMDC Reg:',
  },
  bn: {
    back: 'ফিরে যান',
    print: 'প্রিন্ট / ডাউনলোড',
    loading: 'প্রেসক্রিপশন লোড হচ্ছে...',
    unknownPatient: 'অজ্ঞাত রোগী',
    age: 'বয়স',
    gender: 'লিঙ্গ',
    date: 'তারিখ',
    patientName: 'রোগীর নাম',
    chiefComplaint: 'প্রধান সমস্যা',
    symptoms: 'উপসর্গ',
    diagnosis: 'রোগ নির্ণয়',
    investigations: 'পরীক্ষা / টেস্ট',
    advice: 'উপদেশ',
    nextVisit: 'পরবর্তী ভিজিট',
    notSpecified: 'উল্লেখ নেই',
    bmdc: 'বিএমডিসি রেজিঃ',
  }
};

export default function PatientPrescriptionViewPage() {
  const { lang } = useLang();
  const t = translations[lang];
  const params = useParams();
  const router = useRouter();
  const prescriptionId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/portal/prescription/${prescriptionId}`)
      .then(res => {
        if (!res.ok) throw new Error('Failed to load prescription');
        return res.json();
      })
      .then(resData => {
        setData(resData.prescription);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [prescriptionId]);

  if (loading) return <div className="p-10 text-slate-700 text-center">{t.loading}</div>;
  if (error || !data) return <div className="p-10 text-red-400 text-center">{error || 'Prescription not found'}</div>;

  const doctor = data.doctor || data.appointment?.chamber?.doctor || {};
  const patient = data.patient || data.appointment?.patient || {};
  const patientName =
    (lang === 'bn' && patient.name_bn ? patient.name_bn : '') ||
    patient.name_en ||
    patient.full_name ||
    patient.name ||
    t.unknownPatient;
  const doctorName =
    (lang === 'bn' && doctor.full_name_bn ? doctor.full_name_bn : '') ||
    doctor.full_name_en ||
    doctor.full_name ||
    doctor.name ||
    (lang === 'bn' ? 'চিকিৎসক' : 'Doctor');
  const chamber = data.chamber || data.appointment?.chamber || {};
  const chamberName = (lang === 'bn' && chamber.name_bn ? chamber.name_bn : chamber.name_en) || chamber.name || '';
  const chamberAddress = (lang === 'bn' && chamber.address_bn ? chamber.address_bn : chamber.address_en) || chamber.address || '';

  const symptomsList: string[] = Array.isArray(data.symptoms)
    ? data.symptoms
    : typeof data.symptoms === 'string' && data.symptoms.trim()
    ? [data.symptoms]
    : [];

  const diagnosesList: any[] = Array.isArray(data.diagnoses) && data.diagnoses.length > 0
    ? data.diagnoses
    : Array.isArray(data.diagnosis)
    ? data.diagnosis.map((d: any) => (typeof d === 'string' ? { name: d } : d))
    : typeof data.diagnosis === 'string' && data.diagnosis.trim()
    ? [{ name: data.diagnosis }]
    : [];

  const investigationsList: any[] = Array.isArray(data.investigations) ? data.investigations : [];

  const adviceList: string[] = Array.isArray(data.advice)
    ? data.advice
    : typeof data.advice === 'string' && data.advice.trim()
    ? [data.advice]
    : [];

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-white print:bg-white text-slate-700 print:text-black">
      
      {/* Non-printable UI Actions */}
      <div className="p-4 print:hidden flex justify-between items-center border-b border-slate-200 bg-white sticky top-0 z-50">
        <button onClick={() => router.back()} className="px-4 py-2 bg-slate-100 hover:bg-slate-100 text-slate-900 rounded-lg flex items-center gap-2 text-sm font-semibold transition-colors">
          <ArrowLeft className="h-4 w-4" /> {t.back}
        </button>
        <button onClick={handlePrint} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg flex items-center gap-2 text-sm font-semibold transition-colors shadow-lg shadow-emerald-500/20">
          <Printer className="h-4 w-4" /> {t.print}
        </button>
      </div>

      {/* Printable Area - A4 Size Simulation */}
      <main className="max-w-[210mm] mx-auto bg-white print:bg-white shadow-2xl print:shadow-none min-h-[297mm] relative p-8 sm:p-12 text-slate-900 mt-6 sm:mt-10 print:mt-0">
        
        {/* Header - Doctor Info */}
        <header className="border-b-2 border-slate-200 pb-4 mb-6 text-center sm:text-left flex flex-col sm:flex-row justify-between items-center sm:items-start gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-blue-700 uppercase tracking-tight">
              {doctorName}
            </h1>
            <p className="font-semibold text-sm sm:text-base text-slate-700 mt-1">
              {doctor.specialty || ''}
            </p>
            <p className="text-xs sm:text-sm text-slate-700 mt-1">
              {doctor.degrees || doctor.education || ''}
            </p>
            {(doctor.bmdc_number || doctor.bmdc_reg_number) && (
              <p className="text-xs font-medium text-slate-600 mt-2">
                {t.bmdc} {formatDigitsByLanguage(doctor.bmdc_number || doctor.bmdc_reg_number, lang)}
              </p>
            )}
          </div>
          {(chamberName || chamberAddress) && (
            <div className="text-center sm:text-right">
              <h2 className="text-lg font-bold text-slate-800">
                {chamberName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-700 mt-1 max-w-[250px] mx-auto sm:ml-auto">
                {chamberAddress}
              </p>
            </div>
          )}
        </header>

        {/* Patient Info Bar */}
        <section className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-300 pb-4 mb-6 text-xs sm:text-sm font-medium">
          <div className="flex items-center gap-4">
            <div className="flex gap-1"><span className="text-slate-600">{t.patientName}:</span> <span className="font-bold text-slate-900">{patientName}</span></div>
            <div className="flex gap-1"><span className="text-slate-600">{t.age}:</span> <span className="font-bold text-slate-900">{patient?.age || patient?.age_at_registration ? formatDigitsByLanguage(patient.age || patient.age_at_registration, lang) : '—'}</span></div>
            <div className="flex gap-1"><span className="text-slate-600">{t.gender}:</span> <span className="font-bold text-slate-900">{lang === 'bn' ? (patient?.gender === 'Male' ? 'পুরুষ' : patient?.gender === 'Female' ? 'মহিলা' : 'অন্যান্য') : (patient?.gender || '—')}</span></div>
          </div>
          <div className="flex gap-1"><span className="text-slate-600">{t.date}:</span> <span className="font-bold text-slate-900">{formatDigitsByLanguage(new Date(data.created_at || Date.now()).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US'), lang)}</span></div>
        </section>

        {/* Main Body */}
        <div className="grid grid-cols-12 gap-8 min-h-[500px]">
          
          {/* Left Sidebar - Clinical Notes & Tests */}
          <aside className="col-span-12 sm:col-span-4 border-r-0 sm:border-r border-slate-300 pr-0 sm:pr-6 space-y-6">
            
            {data.chief_complaint && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">{t.chiefComplaint}</h3>
                <p className="text-sm font-medium text-slate-800 whitespace-pre-line">{data.chief_complaint}</p>
              </div>
            )}
            
            {symptomsList.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">{t.symptoms}</h3>
                <ul className="list-disc list-inside text-sm font-medium text-slate-800 space-y-1">
                  {symptomsList.map((s: string, i: number) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {diagnosesList.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">{t.diagnosis}</h3>
                <ul className="list-disc list-inside text-sm font-medium text-slate-800 space-y-1">
                  {diagnosesList.map((dx: any, i: number) => (
                    <li key={i}>{dx.name || dx}</li>
                  ))}
                </ul>
              </div>
            )}

            {investigationsList.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">{t.investigations}</h3>
                <div className="space-y-3">
                  {investigationsList.map((inv: any, i: number) => (
                    <div key={i} className="text-sm">
                      <div className="font-bold text-slate-900">
                        {formatDigitsByLanguage(i + 1, lang)}. {typeof inv === 'string' ? inv : (inv.name || inv.custom_test_name || (inv.investigation ? (lang === 'bn' && inv.investigation.name_bn ? inv.investigation.name_bn : inv.investigation.name_en) : ''))}
                      </div>
                      {inv.note && <div className="text-xs text-slate-700 mt-0.5">{inv.note}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Right Area - Medicines & Advice */}
          <section className="col-span-12 sm:col-span-8">
            <div className="text-3xl sm:text-4xl font-serif font-bold text-slate-900 mb-6">Rx.</div>
            
            <div className="space-y-6 mb-12">
              {data.items && data.items.length > 0 ? (
                data.items.map((item: any, i: number) => {
                  const medTitle = item.brand_name || (item.medicine ? `${item.medicine.brand_name} (${item.medicine.generic_name})` : item.custom_medicine_name || '');
                  const dosageText = item.dosage || item.dose || '';
                  const durationText = item.duration || '';
                  const instructionText = item.instruction || item.instructions || '';
                  return (
                    <article key={i} className="pl-4 border-l-2 border-slate-200">
                      <div className="text-base sm:text-lg font-bold text-slate-900 mb-1">
                        {formatDigitsByLanguage(i + 1, lang)}. {medTitle} {item.strength ? <span className="text-sm font-normal text-slate-600 ml-1">{item.strength}</span> : null}
                      </div>
                      {item.form && (
                        <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
                          {item.form}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-slate-700">
                        {dosageText && <span className="text-slate-900 bg-slate-100 px-2 py-0.5 rounded">{dosageText}</span>}
                        {item.frequency && <>
                          <span className="text-slate-600">•</span>
                          <span>{item.frequency}</span>
                        </>}
                        {item.timing && <>
                          <span className="text-slate-600">•</span>
                          <span>{item.timing}</span>
                        </>}
                        {durationText && <>
                          <span className="text-slate-600">•</span>
                          <span>{durationText}</span>
                        </>}
                      </div>
                      {(item.route || instructionText) && (
                        <div className="text-xs text-slate-700 mt-1.5 flex gap-2">
                          {item.route && <span className="italic">{item.route}</span>}
                          {item.route && instructionText && <span>-</span>}
                          {instructionText && <span>{instructionText}</span>}
                        </div>
                      )}
                    </article>
                  );
                })
              ) : (
                <div className="text-slate-400 italic">No medicines prescribed.</div>
              )}
            </div>

            {adviceList.length > 0 && (
              <div className="mb-8">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2 border-b border-slate-200 pb-1">{t.advice}</h3>
                <ul className="list-disc list-inside text-sm font-medium text-slate-800 space-y-1">
                  {adviceList.map((adv: string, i: number) => (
                    <li key={i}>{adv}</li>
                  ))}
                </ul>
              </div>
            )}

            {data.follow_up_required && (
              <div className="bg-blue-50/50 p-4 rounded-lg border border-blue-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">{t.nextVisit}</h3>
                <div className="text-sm font-bold text-slate-900">
                  {data.follow_up_date ? formatDigitsByLanguage(new Date(data.follow_up_date).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US'), lang) : t.notSpecified}
                </div>
                {data.follow_up_note && <div className="text-xs text-slate-700 mt-1">{data.follow_up_note}</div>}
              </div>
            )}

          </section>
        </div>

        {/* Footer */}
        <footer className="absolute bottom-8 left-8 right-8 border-t border-slate-300 pt-4 text-center">
          <p className="text-xs text-slate-600 font-medium">Generated by Chamberly Doctor • chamberly.net</p>
        </footer>
      </main>
    </div>
  );
}
