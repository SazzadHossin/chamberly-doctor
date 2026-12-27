/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Settings,
  Save,
  ArrowLeft,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
} from 'lucide-react';
import { useLang, useTranslation } from '@/context/LanguageContext';
import { fetchAuthPayload } from '@/lib/auth-client';

export default function PrescriptionSettingsPage() {
  const router = useRouter();
  const { lang } = useLang();
  const { t } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [headerLeftBn, setHeaderLeftBn] = useState('');
  const [headerRightEn, setHeaderRightEn] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [watermarkUrl, setWatermarkUrl] = useState('');
  const [footerText, setFooterText] = useState('');
  const [marginTop, setMarginTop] = useState('120');
  const [marginBottom, setMarginBottom] = useState('40');

  useEffect(() => {
    async function init() {
      try {
        const authUser = await fetchAuthPayload();
        if (!authUser || authUser.role !== 'doctor') {
          router.replace('/dashboard');
          return;
        }

        const res = await fetch('/api/dashboard/settings/prescription');
        if (!res.ok) throw new Error('Failed to load settings');
        const data = await res.json();
        const s = data.settings;
        if (s) {
          setHeaderLeftBn(s.header_left_bn || '');
          setHeaderRightEn(s.header_right_en || '');
          setLogoUrl(s.logo_url || '');
          setWatermarkUrl(s.watermark_url || '');
          setFooterText(s.footer_text || '');
          setMarginTop(s.page_margin_top?.toString() || '120');
          setMarginBottom(s.page_margin_bottom?.toString() || '40');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error loading settings');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [router]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch('/api/dashboard/settings/prescription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          header_left_bn: headerLeftBn,
          header_right_en: headerRightEn,
          logo_url: logoUrl,
          watermark_url: watermarkUrl,
          footer_text: footerText,
          page_margin_top: parseInt(marginTop) || 30,
          page_margin_bottom: parseInt(marginBottom) || 30,
        }),
      });
      if (!res.ok) throw new Error('Failed to save settings');
      setSuccess('Settings saved successfully!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error saving settings');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <button
            onClick={() => router.push('/dashboard/prescriptions')}
            className="flex items-center space-x-1 text-slate-500 hover:text-slate-900 transition-colors mb-2 text-sm font-medium"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Prescriptions</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Settings className="h-5 w-5 text-blue-600" />
            Prescription Print Layout
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">
            Customize how your printed prescriptions look.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || loading}
          className="w-fit flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-2.5 rounded-xl transition-colors text-sm font-semibold shadow-sm shadow-blue-200"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>Save Settings</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs sm:text-sm text-red-600 flex items-start space-x-2.5">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs sm:text-sm text-emerald-600 flex items-start space-x-2.5">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Settings Form */}
        <div className="glass-card rounded-2xl border border-slate-200 p-6 space-y-6">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">Header & Footer</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Bangla Header (Left Side)
              </label>
              <textarea
                value={headerLeftBn}
                onChange={(e) => setHeaderLeftBn(e.target.value)}
                rows={4}
                className="w-full text-sm p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all outline-none"
                placeholder="ডাঃ মোঃ আবদুর রহমান&#10;এমবিবিএস, এফসিপিএস..."
              />
              <p className="text-[10px] text-slate-500 mt-1">Multiple lines allowed. Used on the left side of the header.</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                English Header (Right Side)
              </label>
              <textarea
                value={headerRightEn}
                onChange={(e) => setHeaderRightEn(e.target.value)}
                rows={4}
                className="w-full text-sm p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all outline-none"
                placeholder="Dr. Md. Abdur Rahman&#10;MBBS, FCPS..."
              />
              <p className="text-[10px] text-slate-500 mt-1">Multiple lines allowed. Used on the right side of the header.</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Logo URL
                </label>
                <div className="relative">
                  <ImageIcon className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    className="w-full text-sm pl-9 p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 outline-none"
                    placeholder="https://example.com/logo.png"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Watermark URL
                </label>
                <div className="relative">
                  <ImageIcon className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={watermarkUrl}
                    onChange={(e) => setWatermarkUrl(e.target.value)}
                    className="w-full text-sm pl-9 p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 outline-none"
                    placeholder="https://example.com/watermark.png"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Footer Text (Chamber Schedule)
              </label>
              <textarea
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                rows={2}
                className="w-full text-sm p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all outline-none"
                placeholder="চেম্বার: পপুলার ডায়াগনস্টিক সেন্টার, ধানমন্ডি। সময়: বিকাল ৫টা - রাত ৯টা"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Top Margin (px)
                </label>
                <input
                  type="number"
                  value={marginTop}
                  onChange={(e) => setMarginTop(e.target.value)}
                  className="w-full text-sm p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Bottom Margin (px)
                </label>
                <input
                  type="number"
                  value={marginBottom}
                  onChange={(e) => setMarginBottom(e.target.value)}
                  className="w-full text-sm p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Live Preview */}
        <div>
          <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Eye className="h-4 w-4 text-slate-500" />
            Live Print Preview
          </h2>
          
          <div className="w-full aspect-[1/1.414] bg-white border border-slate-300 shadow-lg relative rounded-sm overflow-hidden text-[10px] leading-tight">
            
            {/* Watermark */}
            {watermarkUrl && (
              <div 
                className="absolute inset-0 z-0 opacity-10"
                style={{
                  backgroundImage: `url(${watermarkUrl})`,
                  backgroundSize: 'contain',
                  backgroundPosition: 'center',
                  backgroundRepeat: 'no-repeat'
                }}
              />
            )}

            <div className="relative z-10 h-full flex flex-col" style={{ padding: `${marginTop}px 20px ${marginBottom}px 20px` }}>
              
              {/* Header */}
              <div className="flex justify-between items-start mb-4 border-b pb-2 border-slate-800">
                <div className="flex-1 whitespace-pre-wrap font-bold text-emerald-700">
                  {headerLeftBn || 'Bangla Header...'}
                </div>
                {logoUrl && (
                  <div className="w-16 h-16 mx-4 shrink-0">
                    <img src={logoUrl} alt="Logo" className="w-full h-full object-contain" />
                  </div>
                )}
                <div className="flex-1 whitespace-pre-wrap text-right font-bold text-blue-900">
                  {headerRightEn || 'English Header...'}
                </div>
              </div>

              {/* Patient Info Bar */}
              <div className="flex justify-between border-b border-slate-300 pb-1 mb-4 text-[9px] font-semibold">
                <span>Name: ______________________</span>
                <span>Age: _____</span>
                <span>Date: ____________</span>
              </div>

              {/* Body */}
              <div className="flex flex-1 gap-4">
                {/* Left Col */}
                <div className="w-[35%] bg-slate-50/50 border-r border-slate-300 pr-2 space-y-4 pt-2">
                  <div>
                    <span className="font-bold underline text-slate-800">C/C</span>
                    <div className="mt-1 h-6 border-b border-dashed border-slate-300 w-full" />
                    <div className="mt-1 h-6 border-b border-dashed border-slate-300 w-full" />
                  </div>
                  <div>
                    <span className="font-bold underline text-slate-800">O/E</span>
                    <div className="mt-2 text-slate-600 space-y-1">
                      <div className="flex gap-2"><span>BP:</span><span className="border-b border-dashed border-slate-300 flex-1"></span></div>
                      <div className="flex gap-2"><span>Pulse:</span><span className="border-b border-dashed border-slate-300 flex-1"></span></div>
                      <div className="flex gap-2"><span>Weight:</span><span className="border-b border-dashed border-slate-300 flex-1"></span></div>
                    </div>
                  </div>
                  <div>
                    <span className="font-bold underline text-slate-800">Inv</span>
                    <div className="mt-1 h-6 border-b border-dashed border-slate-300 w-full" />
                    <div className="mt-1 h-6 border-b border-dashed border-slate-300 w-full" />
                  </div>
                </div>
                {/* Right Col */}
                <div className="flex-1">
                  <div className="text-2xl font-serif font-bold mb-4">Rx</div>
                </div>
              </div>

              {/* Footer */}
              <div className="mt-auto border-t border-slate-800 pt-2 text-center text-[9px] font-semibold text-rose-600">
                {footerText || 'Footer Text...'}
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
