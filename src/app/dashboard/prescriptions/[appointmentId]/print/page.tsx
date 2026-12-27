'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Printer } from 'lucide-react';
import { resolvePatientName } from '@/lib/name-helper';
import { useLang } from '@/context/LanguageContext';

export default function PrintDigitalPrescriptionPage({ params }: { params: Promise<{ appointmentId: string }> }) {
  const { appointmentId } = React.use(params);
  const { lang } = useLang();

  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<any>(null);
  const [patient, setPatient] = useState<any>(null);
  const [rx, setRx] = useState<any>(null);

  useEffect(() => {
    async function loadData() {
      try {
        // Load settings
        const resSettings = await fetch('/api/dashboard/settings/prescription');
        if (resSettings.ok) {
          const data = await resSettings.json();
          setSettings(data.settings);
        }

        // Load prescription data
        const resRx = await fetch(`/api/dashboard/prescriptions/${appointmentId}`);
        if (resRx.ok) {
          const rxData = await resRx.json();
          setPatient(rxData.patient);
          setRx(rxData.prescription);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [appointmentId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  const mt = settings?.page_margin_top || 30;
  const mb = settings?.page_margin_bottom || 30;

  return (
    <div className="min-h-screen bg-slate-200 py-8 print:py-0 print:bg-white flex flex-col items-center">
      
      {/* Non-printable controls */}
      <div className="mb-6 print:hidden flex gap-4">
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-bold shadow-lg transition-colors"
        >
          <Printer className="h-5 w-5" />
          Print Prescription
        </button>
      </div>

      {/* A4 Paper Container */}
      <div 
        className="w-[210mm] min-h-[297mm] bg-white shadow-2xl print:shadow-none print:w-full print:min-h-0 relative overflow-hidden text-sm"
      >
        {/* Watermark */}
        {settings?.watermark_url && (
          <div 
            className="absolute inset-0 z-0 opacity-10"
            style={{
              backgroundImage: `url(${settings.watermark_url})`,
              backgroundSize: '70%',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat'
            }}
          />
        )}

        {/* Content Wrapper */}
        <div className="relative z-10 h-full flex flex-col" style={{ padding: `${mt}px 40px ${mb}px 40px`, minHeight: '297mm' }}>
          
          {/* Header */}
          <div className="flex justify-between items-start mb-6 border-b-2 pb-4 border-slate-800">
            <div className="flex-1 whitespace-pre-wrap font-bold text-emerald-700 text-lg leading-snug">
              {settings?.header_left_bn || 'ডাক্তারের নাম ও ডিগ্রি'}
            </div>
            {settings?.logo_url && (
              <div className="w-24 h-24 mx-4 shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={settings.logo_url} alt="Logo" className="w-full h-full object-contain" />
              </div>
            )}
            <div className="flex-1 whitespace-pre-wrap text-right font-bold text-blue-900 text-lg leading-snug">
              {settings?.header_right_en || "Doctor's Name & Degrees"}
            </div>
          </div>

          {/* Patient Info Bar */}
          <div className="flex justify-between items-center border-b-2 border-slate-300 pb-2 mb-6 font-semibold text-sm">
            <div className="flex gap-2 w-1/2">
              <span>Name:</span>
              <span className="flex-1 font-bold">
                {patient ? (patient.full_name || resolvePatientName(patient.name_en, patient.name_bn, lang)) : ''}
              </span>
            </div>
            <div className="flex gap-2 w-1/4">
              <span>Age:</span>
              <span className="flex-1 font-bold">
                {patient?.age || patient?.age_at_registration || ''} {patient?.gender ? `(${patient.gender.charAt(0).toUpperCase()})` : ''}
              </span>
            </div>
            <div className="flex gap-2 w-1/4">
              <span>Date:</span>
              <span className="flex-1 font-bold">
                {new Date(rx?.created_at || new Date()).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Body */}
          <div className="flex flex-1 gap-8">
            {/* Left Col (30%) */}
            <div className="w-[30%] border-r-2 border-slate-300 pr-4 space-y-6">
              
              {rx?.symptoms && rx.symptoms.length > 0 && (
                <div>
                  <span className="font-bold underline text-md block mb-1">C/C:</span>
                  <ul className="list-disc pl-4 text-xs space-y-1">
                    {rx.symptoms.map((s: string, i: number) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              )}

              {rx?.diagnosis && rx.diagnosis.length > 0 && (
                <div>
                  <span className="font-bold underline text-md block mb-1">O/E (Diagnoses):</span>
                  <ul className="list-disc pl-4 text-xs space-y-1">
                    {rx.diagnosis.map((d: string, i: number) => <li key={i}>{d}</li>)}
                  </ul>
                </div>
              )}

              {rx?.investigations && rx.investigations.length > 0 && (
                <div>
                  <span className="font-bold underline text-md block mb-1">Investigations:</span>
                  <ul className="list-disc pl-4 text-xs space-y-1">
                    {rx.investigations.map((inv: string, i: number) => <li key={i}>{inv}</li>)}
                  </ul>
                </div>
              )}

              {rx?.advice && rx.advice.length > 0 && (
                <div>
                  <span className="font-bold underline text-md block mb-1">Advice:</span>
                  <ul className="list-disc pl-4 text-xs space-y-1">
                    {rx.advice.map((a: string, i: number) => <li key={i}>{a}</li>)}
                  </ul>
                </div>
              )}
            </div>
            
            {/* Right Col (70%) */}
            <div className="flex-1 pl-2">
              <div className="text-4xl font-serif font-bold italic mb-6">Rx</div>
              
              {rx?.medicines && rx.medicines.length > 0 ? (
                <div className="space-y-6">
                  {rx.medicines.map((med: any, i: number) => (
                    <div key={i} className="flex items-start gap-3">
                      <div className="font-bold text-slate-400 w-4 pt-0.5">{i + 1}.</div>
                      <div>
                        <div className="font-bold text-lg leading-tight">
                          {med.brand_name} <span className="text-sm font-normal ml-1">{med.strength}</span>
                        </div>
                        <div className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-1">
                          {med.form}
                        </div>
                        <div className="flex gap-6 mt-1.5 text-sm font-semibold">
                          <span className="border border-slate-300 px-2 py-0.5 rounded">{med.dosage}</span>
                          <span className="text-slate-600 flex items-center">— {med.duration}</span>
                          <span className="text-slate-600 flex items-center">({med.instruction})</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-slate-400 italic mt-10">No medicines prescribed.</div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-auto border-t-2 border-slate-800 pt-4 text-center font-bold text-rose-600">
            {settings?.footer_text || 'চেম্বার: পপুলার ডায়াগনস্টিক সেন্টার, ধানমন্ডি। সময়: বিকাল ৫টা - রাত ৯টা'}
          </div>
          
        </div>
      </div>
      
      {/* Print Styles */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          @page { size: A4; margin: 0; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; background: white !important; }
        }
      `}} />
    </div>
  );
}
