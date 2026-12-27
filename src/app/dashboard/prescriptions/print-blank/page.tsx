/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2, Printer } from 'lucide-react';
import { resolvePatientName } from '@/lib/name-helper';
import { useLang } from '@/context/LanguageContext';

export default function PrintBlankPrescriptionPage() {
  const searchParams = useSearchParams();
  const appointmentId = searchParams.get('appointmentId');
  const { lang } = useLang();

  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<any>(null);
  const [patient, setPatient] = useState<any>(null);

  useEffect(() => {
    async function loadData() {
      try {
        // Load settings
        const resSettings = await fetch('/api/dashboard/settings/prescription');
        if (resSettings.ok) {
          const data = await resSettings.json();
          setSettings(data.settings);
        }

        // If appointmentId is provided, load patient info
        if (appointmentId) {
          // We can fetch appointment details to get patient name/age
          // For now, let's assume we have an endpoint or we just use empty lines if not found.
          // Since we don't have a specific endpoint just for print-blank patient fetching yet,
          // we can use the existing appointment API.
          const resApp = await fetch(`/api/dashboard/appointments`);
          if (resApp.ok) {
            const appData = await resApp.json();
            const app = appData.appointments?.find((a: any) => a.id === appointmentId);
            if (app) setPatient(app.patient_profiles);
          }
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
          Print Prescription Pad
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
              {settings?.header_left_bn || 'ডাক্তারের নাম ও ডিগ্রি (বাম দিক)'}
            </div>
            {settings?.logo_url && (
              <div className="w-24 h-24 mx-4 shrink-0">
                <img src={settings.logo_url} alt="Logo" className="w-full h-full object-contain" />
              </div>
            )}
            <div className="flex-1 whitespace-pre-wrap text-right font-bold text-blue-900 text-lg leading-snug">
              {settings?.header_right_en || "Doctor's Name & Degrees (Right)"}
            </div>
          </div>

          {/* Patient Info Bar */}
          <div className="flex justify-between items-center border-b-2 border-slate-300 pb-2 mb-6 font-semibold text-sm">
            <div className="flex gap-2 w-1/2">
              <span>Name:</span>
              <span className="border-b border-dotted border-slate-400 flex-1">
                {patient ? resolvePatientName(patient.name_en, patient.name_bn, lang) : ''}
              </span>
            </div>
            <div className="flex gap-2 w-1/4">
              <span>Age:</span>
              <span className="border-b border-dotted border-slate-400 flex-1">
                {patient?.age || ''}
              </span>
            </div>
            <div className="flex gap-2 w-1/4">
              <span>Date:</span>
              <span className="border-b border-dotted border-slate-400 flex-1">
                {new Date().toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Body */}
          <div className="flex flex-1 gap-8">
            {/* Left Col (30%) */}
            <div className="w-[30%] border-r-2 border-slate-300 pr-4 space-y-12">
              <div>
                <span className="font-bold underline text-lg">C/C</span>
              </div>
              <div>
                <span className="font-bold underline text-lg">O/E</span>
              </div>
              <div>
                <span className="font-bold underline text-lg">Inv</span>
              </div>
              <div>
                <span className="font-bold underline text-lg">Adv</span>
              </div>
            </div>
            
            {/* Right Col (70%) */}
            <div className="flex-1 pl-2">
              <div className="text-5xl font-serif font-bold italic mb-8">Rx</div>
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
