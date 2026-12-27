'use client';

import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Key,
  Smartphone,
  Save,
  CheckCircle,
  AlertCircle,
  Eye,
  EyeOff,
  Send,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { formatDigitsByLanguage } from '@/lib/name-helper';

const translations = {
  en: {
    title: 'SMS Gateway Configurator',
    subtitle: 'Configure SMS gateway settings for verification OTPs and passwords.',
    providerLabel: 'SMS Gateway Provider',
    bulksmsbdApiKey: 'BulkSMSBD API Key',
    bulksmsbdSenderId: 'BulkSMSBD Sender ID (Optional)',
    greenwebApiKey: 'Greenweb Access Token',
    greenwebSenderId: 'Greenweb Sender ID (Optional)',
    apiKeyPlaceholder: 'Enter your API key / Token',
    senderIdPlaceholder: 'e.g. 8801700000000 or Approved Masking name',
    saveBtn: 'Save Configuration',
    testTitle: 'SMS Dispatch Testing Tool',
    testSubtitle: 'Send a quick simulated or live SMS message to verify gateway settings.',
    testPhoneLabel: 'Destination Mobile Number',
    testPhonePlaceholder: 'e.g. 01700000000',
    testBtn: 'Send Test SMS',
    logsTitle: 'Recent Gateway Logs',
    logsSubtitle: 'Audit trail of the 5 most recent SMS dispatches across the platform.',
    phoneCol: 'Phone Number',
    typeCol: 'Type',
    messageCol: 'Message Preview',
    statusCol: 'Status',
    timeCol: 'Dispatch Time',
    mockIndicator: 'Mock / Simulation Mode Active (fallback without real API keys)',
    successSave: 'SMS Gateway settings updated successfully.',
    successTest: 'Test SMS sent successfully!',
    failSave: 'Failed to save configuration settings.',
    failTest: 'Failed to deliver test SMS. Verify your API Key or connection.',
    noLogs: 'No SMS log history found.',
    statusSuccess: 'Success',
    statusFailed: 'Failed',
    refresh: 'Refresh Logs',
  },
  bn: {
    title: 'SMS গেটওয়ে কনফিগারেশন',
    subtitle: 'নিবন্ধন ও পাসওয়ার্ড রিসেট OTP পাঠানোর জন্য SMS গেটওয়ে কনফিগার করুন।',
    providerLabel: 'SMS গেটওয়ে প্রোভাইডার',
    bulksmsbdApiKey: 'BulkSMSBD API কী',
    bulksmsbdSenderId: 'BulkSMSBD সেন্ডার আইডি (ঐচ্ছিক)',
    greenwebApiKey: 'Greenweb অ্যাক্সেস টোকেন',
    greenwebSenderId: 'Greenweb সেন্ডার আইডি (ঐচ্ছিক)',
    apiKeyPlaceholder: 'আপনার API কী / টোকেন লিখুন',
    senderIdPlaceholder: 'যেমন: 8801700000000 বা অনুমোদিত মাস্কিং নাম',
    saveBtn: 'কনফিগারেশন সংরক্ষণ করুন',
    testTitle: 'SMS গেটওয়ে টেস্টিংツール',
    testSubtitle: 'গেটওয়ে কনফিগারেশন কাজ করছে কিনা তা যাচাই করার জন্য একটি টেস্ট SMS পাঠান।',
    testPhoneLabel: 'মোবাইল নম্বর',
    testPhonePlaceholder: 'যেমন: 01700000000',
    testBtn: 'টেস্ট SMS পাঠান',
    logsTitle: 'সাম্প্রতিক গেটওয়ে লগসমূহ',
    logsSubtitle: 'প্ল্যাটফর্মের পাঠানো সর্বশেষ ৫টি SMS এর সংক্ষিপ্ত ইতিহাস।',
    phoneCol: 'মোবাইল নম্বর',
    typeCol: 'ধরণ',
    messageCol: 'বার্তা প্রিভিউ',
    statusCol: 'অবস্থা',
    timeCol: 'পাঠানোর সময়',
    mockIndicator: 'মক / সিমুলেশন মোড সক্রিয় (সরাসরি ইন্টারনেটের পরিবর্তে ডামি ডেলিভারি)',
    successSave: 'SMS গেটওয়ে কনফিগারেশন সফলভাবে আপডেট করা হয়েছে।',
    successTest: 'টেস্ট SMS সফলভাবে পাঠানো হয়েছে!',
    failSave: 'কনফিগারেশন সংরক্ষণ করা ব্যর্থ হয়েছে।',
    failTest: 'টেস্ট SMS পাঠানো ব্যর্থ হয়েছে। API কী ও তথ্য চেক করুন।',
    noLogs: 'কোনো SMS লগের ইতিহাস পাওয়া যায়নি।',
    statusSuccess: 'সফল',
    statusFailed: 'ব্যর্থ',
    refresh: 'লগ রিফ্রেশ',
  },
};

interface SmsLogItem {
  id: string;
  phone: string;
  message_type: string;
  message_preview: string;
  status: string;
  created_at: string;
  provider_used: string;
}

export default function SmsGatewayPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [activeProvider, setActiveProvider] = useState<'BULKSMSBD' | 'GREENWEB'>('BULKSMSBD');
  const [bulksmsbdApiKey, setBulksmsbdApiKey] = useState('');
  const [bulksmsbdSenderId, setBulksmsbdSenderId] = useState('');
  const [greenwebApiKey, setGreenwebApiKey] = useState('');
  const [greenwebSenderId, setGreenwebSenderId] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isConfigured, setIsConfigured] = useState(false);

  // Test Tool state
  const [testPhone, setTestPhone] = useState('');
  const [recentLogs, setRecentLogs] = useState<SmsLogItem[]>([]);

  // Feedback states
  const [loading, setLoading] = useState(false);
  const [testLoading, setTestLoading] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings(showLoader = true) {
    if (showLoader) setLogsLoading(true);
    try {
      const res = await fetch('/api/admin/sms-settings');
      const data = await res.json();
      if (res.ok) {
        setActiveProvider(data.activeProvider || 'BULKSMSBD');
        setBulksmsbdApiKey(data.bulksmsbdApiKey || '');
        setBulksmsbdSenderId(data.bulksmsbdSenderId || '');
        setGreenwebApiKey(data.greenwebApiKey || '');
        setGreenwebSenderId(data.greenwebSenderId || '');
        setIsConfigured(data.isConfigured);
        setRecentLogs(data.logs || []);
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      if (showLoader) setLogsLoading(false);
    }
  }

  function triggerToast(message: string, type: 'success' | 'error') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/admin/sms-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activeProvider,
          bulksmsbdApiKey,
          bulksmsbdSenderId,
          greenwebApiKey,
          greenwebSenderId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t.failSave);
      triggerToast(t.successSave, 'success');
      fetchSettings(false);
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : t.failSave, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleTest(e: React.FormEvent) {
    e.preventDefault();
    if (!testPhone.trim()) return;

    setTestLoading(true);
    try {
      const res = await fetch('/api/admin/sms-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test_sms', phone: testPhone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t.failTest);
      triggerToast(t.successTest, 'success');
      fetchSettings(false);
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : t.failTest, 'error');
    } finally {
      setTestLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toast && (
        <div className={`fixed top-4 right-4 z-[100] flex items-center gap-2 border text-xs font-semibold px-4 py-3 rounded-xl shadow-xl animate-in slide-in-from-top-2 ${
          toast.type === 'success' 
            ? 'bg-emerald-900/90 border-emerald-700 text-emerald-200' 
            : 'bg-red-900/90 border-red-700 text-red-200'
        }`}>
          {toast.type === 'success' ? <CheckCircle className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          {toast.message}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-purple-500" />
            {t.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 mt-1">{t.subtitle}</p>
        </div>
        <button
          onClick={() => fetchSettings(true)}
          disabled={logsLoading}
          className="flex items-center gap-2 bg-white/80 hover:bg-slate-100 disabled:opacity-50 text-slate-700 hover:text-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors text-xs font-semibold"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${logsLoading ? 'animate-spin' : ''}`} />
          <span>{t.refresh}</span>
        </button>
      </div>

      {!isConfigured && (
        <div className="p-3.5 bg-purple-950/20 border border-purple-800/40 rounded-xl text-xs text-purple-400 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{t.mockIndicator}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side: Save Config Form */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card rounded-2xl border border-slate-200 p-5 bg-white/10">
            <form onSubmit={handleSave} className="space-y-4">
              {/* Provider Selector */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                  {t.providerLabel}
                </label>
                <select
                  value={activeProvider}
                  onChange={(e) => setActiveProvider(e.target.value as 'BULKSMSBD' | 'GREENWEB')}
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-purple-500"
                >
                  <option value="BULKSMSBD">BulkSMSBD</option>
                  <option value="GREENWEB">GreenWeb</option>
                </select>
              </div>

              {activeProvider === 'BULKSMSBD' ? (
                <>
                  {/* BulkSMSBD API Key */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Key className="h-3.5 w-3.5 text-purple-400" />
                      {t.bulksmsbdApiKey}
                    </label>
                    <div className="relative">
                      <input
                        type={showKey ? 'text' : 'password'}
                        value={bulksmsbdApiKey}
                        onChange={(e) => setBulksmsbdApiKey(e.target.value)}
                        placeholder={t.apiKeyPlaceholder}
                        required
                        className="w-full bg-white border border-slate-200 rounded-xl pl-4 pr-10 py-2.5 text-xs text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-purple-500 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey(!showKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900"
                      >
                        {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {/* BulkSMSBD Sender ID */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Smartphone className="h-3.5 w-3.5 text-purple-400" />
                      {t.bulksmsbdSenderId}
                    </label>
                    <input
                      type="text"
                      value={bulksmsbdSenderId}
                      onChange={(e) => setBulksmsbdSenderId(e.target.value)}
                      placeholder={t.senderIdPlaceholder}
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </>
              ) : (
                <>
                  {/* Greenweb Token */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Key className="h-3.5 w-3.5 text-purple-400" />
                      {t.greenwebApiKey}
                    </label>
                    <div className="relative">
                      <input
                        type={showKey ? 'text' : 'password'}
                        value={greenwebApiKey}
                        onChange={(e) => setGreenwebApiKey(e.target.value)}
                        placeholder={t.apiKeyPlaceholder}
                        required
                        className="w-full bg-white border border-slate-200 rounded-xl pl-4 pr-10 py-2.5 text-xs text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-purple-500 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey(!showKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900"
                      >
                        {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Greenweb Sender ID */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Smartphone className="h-3.5 w-3.5 text-purple-400" />
                      {t.greenwebSenderId}
                    </label>
                    <input
                      type="text"
                      value={greenwebSenderId}
                      onChange={(e) => setGreenwebSenderId(e.target.value)}
                      placeholder={t.senderIdPlaceholder}
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 disabled:opacity-50 transition-all shadow-lg shadow-purple-500/25"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {t.saveBtn}
              </button>
            </form>
          </div>

          {/* Recent Logs card */}
          <div className="glass-card rounded-2xl border border-slate-200 p-5 bg-white/10 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{t.logsTitle}</h2>
              <p className="text-[10px] text-slate-600 mt-0.5">{t.logsSubtitle}</p>
            </div>

            {logsLoading && recentLogs.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-purple-500" />
                <span>Loading...</span>
              </div>
            ) : recentLogs.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-650 italic border border-dashed border-slate-200 rounded-xl">
                {t.noLogs}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[10px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3">{t.phoneCol}</th>
                      <th className="py-2.5 px-2">{t.typeCol}</th>
                      <th className="py-2.5 px-2">{t.messageCol}</th>
                      <th className="py-2.5 px-2">{t.statusCol}</th>
                      <th className="py-2.5 px-3 text-right">{t.timeCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850">
                    {recentLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50 text-slate-900">
                        <td className="py-3 px-3 font-semibold text-slate-900">{log.phone}</td>
                        <td className="py-3 px-2">
                          <span className="bg-white border border-slate-200 px-1.5 py-0.5 rounded text-[8px] font-bold">
                            {log.message_type}
                          </span>
                        </td>
                        <td className="py-3 px-2 line-clamp-1 max-w-[150px] truncate">{log.message_preview}</td>
                        <td className="py-3 px-2">
                          <span className={`inline-flex px-1.5 py-0.5 rounded-full text-[8px] font-bold ${
                            log.status === 'SUCCESS' 
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                              : 'bg-red-500/10 text-red-400 border border-red-500/20'
                          }`}>
                            {log.status === 'SUCCESS' ? t.statusSuccess : t.statusFailed}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-[9px] text-slate-600 font-medium">
                          {formatDigitsByLanguage(new Date(log.created_at).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', month: 'short', day: 'numeric' }), lang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Testing Tool Form */}
        <div className="lg:col-span-1">
          <div className="glass-card rounded-2xl border border-slate-200 p-5 bg-white/10 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Send className="h-4 w-4 text-purple-400" />
                {t.testTitle}
              </h2>
              <p className="text-[10px] text-slate-600 mt-0.5">{t.testSubtitle}</p>
            </div>

            <form onSubmit={handleTest} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">{t.testPhoneLabel}</label>
                <input
                  type="text"
                  required
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value.replace(/[^\d+]/g, ''))}
                  placeholder={t.testPhonePlaceholder}
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder-[#94A3B8] focus:outline-none focus:border-purple-500"
                />
              </div>

              <button
                type="submit"
                disabled={testLoading || !testPhone.trim()}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs font-bold text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 transition-all shadow-lg"
              >
                {testLoading ? <Loader2 className="h-4 w-4 animate-spin text-purple-500" /> : <Send className="h-3.5 w-3.5" />}
                {t.testBtn}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
