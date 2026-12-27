/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Settings,
  User,
  Phone,
  Mail,
  Lock,
  Globe,
  Bell,
  Shield,
  AlertCircle,
  Loader2,
  Pencil,
  X,
  Save,
  CheckCircle2,
  Stethoscope,
  BookOpen,
  Languages,
  Camera,
  Clock4,
  KeyRound,
  Eye,
  EyeOff,
  ChevronDown,
} from "lucide-react";
import { useLang } from "@/context/LanguageContext";
import { fetchAuthPayload, AuthPayload } from "@/lib/auth-client";
import { formatDigitsByLanguage } from "@/lib/name-helper";

interface DoctorProfile {
  fullNameEn: string | null;
  fullNameBn: string | null;
  specialty: string;
  specialtyId: string;
  experience: number | null;
  education: string | null;
  about: string | null;
  photoUrl: string | null;
  consultationLanguages: string[];
  email: string | null;
  phone: string | null;
  slug?: string;
  bmdcNumber: string;
}

interface Specialty {
  id: string;
  name: string;
  name_bn: string | null;
}

export default function SettingsPage() {
  const router = useRouter();
  const { lang, toggleLang } = useLang();
  const [user, setUser] = useState<AuthPayload | null>(null);

  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [editMode, setEditMode] = useState(false);

  // Editable form state
  const [fullNameEn, setFullNameEn] = useState("");
  const [fullNameBn, setFullNameBn] = useState("");
  const [specialtyId, setSpecialtyId] = useState("");
  const [isSpecialtyOpen, setIsSpecialtyOpen] = useState(false);
  const [bmdcNumber, setBmdcNumber] = useState("");
  const [specialtiesList, setSpecialtiesList] = useState<Specialty[]>([]);
  const [experience, setExperience] = useState("");
  const [education, setEducation] = useState("");
  const [about, setAbout] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [consultLangs, setConsultLangs] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Password change state
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  // Tenant settings state
  const [invoicePrefix, setInvoicePrefix] = useState("INV");
  const [tokenPrefix, setTokenPrefix] = useState("");
  const [timezone, setTimezone] = useState("Asia/Dhaka");
  const [dateFormat, setDateFormat] = useState("YYYY-MM-DD");
  const [tenantSaving, setTenantSaving] = useState(false);
  const [tenantError, setTenantError] = useState<string | null>(null);

  // Notification settings state
  const [notifs, setNotifs] = useState<Record<string, boolean>>({
    appointment_booked: true,
    appointment_cancelled: true,
    appointment_rescheduled: true,
    payment_received: true,
    system_alerts: true,
  });
  const [notifsLoading, setNotifsLoading] = useState(false);
  const [notifsSaving, setNotifsSaving] = useState(false);
  const [notifsError, setNotifsError] = useState<string | null>(null);

  const isDoctor = user?.role === "doctor";
  const canManageSettings = isDoctor;

  const fetchNotifications = useCallback(async () => {
    setNotifsLoading(true);
    try {
      const res = await fetch("/api/dashboard/settings/notifications");
      if (res.ok) {
        const data = await res.json();
        if (data.preferences) setNotifs(data.preferences);
      }
    } catch {
      // silent — use defaults
    } finally {
      setNotifsLoading(false);
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    if (!isDoctor) return;
    setProfileLoading(true);
    try {
      const res = await fetch("/api/dashboard/settings/profile");
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setProfile(data.profile);
    } catch {
      // silently fail — profile section will just not show
    } finally {
      setProfileLoading(false);
    }
  }, [isDoctor]);

  const fetchTenantSettings = useCallback(async () => {
    if (!canManageSettings) return;
    try {
      const res = await fetch("/api/dashboard/settings/tenant");
      if (!res.ok) return;
      const data = await res.json();
      const s = data.settings;
      if (s.invoice_prefix !== undefined) setInvoicePrefix(s.invoice_prefix);
      if (s.queue_token_prefix !== undefined) setTokenPrefix(s.queue_token_prefix);
      if (s.timezone) setTimezone(s.timezone);
      if (s.date_format) setDateFormat(s.date_format);
    } catch {
      // silent
    }
  }, [canManageSettings]);

  useEffect(() => {
    fetchAuthPayload().then((authUser) => {
      if (!authUser || authUser.role !== 'doctor') {
        router.replace('/dashboard');
        return;
      }
      setUser(authUser);
    });
  }, [router]);

  useEffect(() => {
    if (user) {
      fetchNotifications();
      if (isDoctor) {
        fetchProfile();
        fetch("/api/dashboard/specialties")
          .then((res) => res.json())
          .then((data) => {
            if (data.specialties) setSpecialtiesList(data.specialties);
          })
          .catch(() => {});
      }
      fetchTenantSettings();
    }
  }, [user, fetchNotifications, fetchProfile, fetchTenantSettings, isDoctor]);

  const startEdit = () => {
    if (!profile) return;
    setFullNameEn(profile.fullNameEn ?? "");
    setFullNameBn(profile.fullNameBn ?? "");
    setSpecialtyId(profile.specialtyId ?? "");
    setBmdcNumber(profile.bmdcNumber ?? "");
    setExperience(profile.experience ? profile.experience.toString() : "");
    setEducation(profile.education ?? "");
    setAbout(profile.about ?? "");
    setPhotoUrl(profile.photoUrl ?? "");
    setConsultLangs((profile.consultationLanguages ?? []).join(", "));
    setEmail(profile.email ?? "");
    setPhone(profile.phone ?? "");
    setSaveError(null);
    setEditMode(true);
  }

  function cancelEdit() {
    setEditMode(false);
    setSaveError(null);
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarUploading(true);
    setAvatarError(null);
    try {
      const { compressToWebP } = await import("@/lib/compress-image");
      const compressedBlob = await compressToWebP(file, { maxWidthPx: 400, quality: 0.8 });
      const compressedFile = new File([compressedBlob], "avatar.webp", { type: "image/webp" });

      const formData = new FormData();
      formData.append("file", compressedFile);
      
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      setPhotoUrl(data.fileUrl);
    } catch {
      setAvatarError(lang === "en" ? "Upload failed" : "আপলোড ব্যর্থ হয়েছে");
    } finally {
      setAvatarUploading(false);
    }
  }

  async function handleSave() {
    const isBmdcOrDegreeChanged = Boolean(
      profile && (
        (bmdcNumber.trim() && bmdcNumber.trim() !== (profile.bmdcNumber || '')) ||
        (education.trim() && education.trim() !== (profile.education || ''))
      )
    );

    if (isBmdcOrDegreeChanged) {
      const confirmChange = window.confirm(
        lang === "en"
          ? "Modifying your BMDC Registration Number or Degrees will change your account verification status to 'Pending' until re-verified by an administrator. Do you want to proceed?"
          : "বিএমডিসি নম্বর বা শিক্ষাগত ডিগ্রি পরিবর্তন করলে আপনার একাউন্ট পুনরায় অ্যাডমিন ভেরিফিকেশনের জন্য 'Pending' হবে। আপনি কি এগিয়ে যেতে চান?"
      );
      if (!confirmChange) {
        return;
      }
    }

    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/dashboard/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullNameEn: fullNameEn.trim(),
          fullNameBn: fullNameBn.trim(),
          specialtyId: specialtyId,
          experience: experience ? parseInt(experience, 10) : null,
          education: education.trim(),
          about: about.trim(),
          photoUrl: photoUrl.trim(),
          consultationLanguages: consultLangs
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          bmdcNumber: bmdcNumber.trim(),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        throw new Error(d.error || (lang === "en" ? "Failed to update profile" : "প্রোফাইল আপডেট করতে ব্যর্থ"));
      }
      await fetchProfile();
      const updatedUser = await fetchAuthPayload();
      setUser(updatedUser);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("user-profile-updated"));
      }
      setEditMode(false);
      setToast(
        d.reverificationRequired
          ? (lang === "en" ? d.message : "প্রোফাইল আপডেট হয়েছে। বিএমডিসি/ডিগ্রি পরিবর্তনের কারণে একাউন্ট অ্যাডমিনের পুনঃযাচাইয়ের অপেক্ষায় রয়েছে।")
          : (lang === "en" ? "Profile updated successfully" : "প্রোফাইল সফলভাবে আপডেট হয়েছে")
      );
      setTimeout(() => setToast(null), 5000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : (lang === "en" ? "Error updating profile" : "প্রোফাইল আপডেটে ত্রুটি"));
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordSave(e: React.FormEvent) {
    e.preventDefault();
    if (newPwd !== confirmPwd) {
      setPwdError(lang === "en" ? "New passwords do not match." : "নতুন পাসওয়ার্ডগুলো মিলছে না।");
      return;
    }
    setPwdSaving(true);
    setPwdError(null);
    try {
      const res = await fetch("/api/dashboard/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPwd, newPassword: newPwd }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update password");
      setToast(lang === "en" ? "Password updated successfully!" : "পাসওয়ার্ড সফলভাবে আপডেট হয়েছে!");
      setTimeout(() => setToast(null), 3000);
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
    } catch (err: any) {
      setPwdError(err.message || "Something went wrong.");
    } finally {
      setPwdSaving(false);
    }
  }

  async function handleNotifsSave() {
    setNotifsSaving(true);
    setNotifsError(null);
    try {
      const res = await fetch("/api/dashboard/settings/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: notifs }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (lang === "en" ? "Failed to save notifications" : "নোটিফিকেশন সেভ করতে ব্যর্থ"));
      setToast(lang === "en" ? "Notifications updated successfully" : "নোটিফিকেশন সফলভাবে আপডেট হয়েছে");
      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      setNotifsError(err instanceof Error ? err.message : "Error");
    } finally {
      setNotifsSaving(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwdError(null);
    if (!currentPwd) {
      setPwdError(lang === "en" ? "Current password is required" : "বর্তমান পাসওয়ার্ড প্রয়োজন");
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError(lang === "en" ? "Passwords do not match" : "পাসওয়ার্ড মিলছে না");
      return;
    }
    if (newPwd.length < 8) {
      setPwdError(lang === "en" ? "Password must be at least 8 characters" : "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে");
      return;
    }
    setPwdSaving(true);
    try {
      const res = await fetch("/api/dashboard/settings/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPwd, newPassword: newPwd }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (lang === "en" ? "Failed to update password" : "পাসওয়ার্ড আপডেট করতে ব্যর্থ"));
      setToast(lang === "en" ? "Password updated successfully" : "পাসওয়ার্ড সফলভাবে আপডেট হয়েছে");
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : (lang === "en" ? "Failed to update password" : "পাসওয়ার্ড আপডেট করতে ব্যর্থ"));
    } finally {
      setPwdSaving(false);
    }
  }

  async function handleTenantSave() {
    setTenantSaving(true);
    setTenantError(null);
    try {
      const res = await fetch("/api/dashboard/settings/tenant", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_prefix: invoicePrefix.trim(),
          queue_token_prefix: tokenPrefix.trim() || undefined,
          timezone: timezone.trim(),
          date_format: dateFormat.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || (lang === "en" ? "Failed to save settings" : "সেটিংস সেভ করতে ব্যর্থ"));
      setToast(lang === "en" ? "Settings saved successfully" : "সেটিংস সফলভাবে সেভ হয়েছে");
      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      setTenantError(err instanceof Error ? err.message : "Error");
    } finally {
      setTenantSaving(false);
    }
  }

  function getRoleLabel(role: string): string {
    if ((role === 'admin' || role === 'support_staff')) return lang === "en" ? "Admin" : "অ্যাডমিন";
    if (role === "doctor") return lang === "en" ? "Doctor" : "ডাক্তার";
    if (role === "assistant") return lang === "en" ? "Assistant" : "অ্যাসিস্ট্যান্ট";
    if (role === "patient") return lang === "en" ? "Patient" : "রোগী";
    return role || "—";
  }

  const displayName = user?.name || "";

  if (!user || user.role !== 'doctor') {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="h-6 w-6 text-blue-600" />
          {lang === "en" ? "Settings" : "সেটিংস"}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {lang === "en" ? "Manage your profile, preferences, and security." : "আপনার প্রোফাইল, পছন্দ এবং সিকিউরিটি পরিচালনা করুন।"}
        </p>
      </div>

      {toast && (
        <div className="fixed top-4 right-4 bg-emerald-50 text-emerald-700 border border-emerald-200 px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 z-50 animate-in slide-in-from-top-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          <p className="text-sm font-semibold">{toast}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Account Summary */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xl overflow-hidden ring-4 ring-blue-50">
                {profile?.photoUrl ? (
                  <img src={profile.photoUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  displayName.charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {profile?.fullNameEn || displayName || (lang === "en" ? "User" : "ইউজার")}
                </h2>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 text-[10px] font-bold uppercase tracking-wider rounded-lg mt-1">
                  <Shield className="h-3 w-3" />
                  {user ? getRoleLabel(user.role) : ""}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                  <Mail className="h-3.5 w-3.5" />
                  {lang === "en" ? "Email Address" : "ইমেইল এড্রেস"}
                </label>
                <p className="text-sm text-slate-900 font-medium">
                  {user?.email || "—"}
                </p>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                  <Phone className="h-3.5 w-3.5" />
                  {lang === "en" ? "Phone Number" : "ফোন নাম্বার"}
                </label>
                <p className="text-sm text-slate-900 font-medium">
                  {user?.phone || "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Forms */}
        <div className="lg:col-span-2 space-y-6">
          {/* Doctor Profile Card */}
          {isDoctor && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <User className="h-5 w-5 text-blue-500" />
                  {lang === "en" ? "Doctor Profile" : "ডাক্তারের প্রোফাইল"}
                </h2>
                {!editMode && (
                  <button
                    onClick={startEdit}
                    disabled={profileLoading || !profile}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-slate-700 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors disabled:opacity-50"
                  >
                    <Pencil className="h-4 w-4" />
                    {lang === "en" ? "Edit Profile" : "প্রোফাইল এডিট করুন"}
                  </button>
                )}
              </div>

              <div className="p-6">
                {profileLoading ? (
                  <div className="flex items-center gap-3 text-sm text-slate-700">
                    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                    {lang === "en" ? "Loading profile..." : "প্রোফাইল লোড হচ্ছে..."}
                  </div>
                ) : editMode ? (
                  /* Edit Mode */
                  <div className="space-y-5">
                    {saveError && (
                      <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-center gap-2">
                        <AlertCircle className="h-5 w-5 shrink-0" />
                        {saveError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                          <User className="h-4 w-4" /> {lang === "en" ? "Full Name (English)" : "ইংরেজি নাম"}
                        </label>
                        <input
                          type="text"
                          required
                          value={fullNameEn}
                          onChange={(e) => setFullNameEn(e.target.value)}
                          placeholder="e.g. Dr. Abdullah Rahman"
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                          <User className="h-4 w-4" /> {lang === "en" ? "Full Name (Bangla)" : "বাংলা নাম"}
                        </label>
                        <input
                          type="text"
                          value={fullNameBn}
                          onChange={(e) => setFullNameBn(e.target.value)}
                          placeholder="যেমন: ডা. আবদুল্লাহ রহমান"
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                          <Mail className="h-4 w-4" /> {lang === "en" ? "Email Address" : "ইমেইল এড্রেস"}
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="e.g. doctor@example.com"
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                          <Phone className="h-4 w-4" /> {lang === "en" ? "Phone Number" : "ফোন নাম্বার"}
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="e.g. 01XXXXXXXXX"
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                        />
                      </div>

                      <div className="relative">
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                          <Stethoscope className="h-4 w-4" /> {lang === "en" ? "Specialty" : "স্পেশালিটি"}
                        </label>
                        <div 
                          className="relative"
                          onBlur={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget)) {
                              setIsSpecialtyOpen(false);
                            }
                          }}
                          tabIndex={-1}
                        >
                          <div
                            onClick={() => setIsSpecialtyOpen(!isSpecialtyOpen)}
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm cursor-pointer flex justify-between items-center"
                            tabIndex={0}
                          >
                            <span className={specialtyId ? "text-slate-900" : "text-slate-400"}>
                              {specialtyId 
                                ? specialtiesList.find(s => s.id === specialtyId)?.name 
                                : (lang === "en" ? "Select a specialty..." : "স্পেশালিটি নির্বাচন করুন...")}
                            </span>
                            <ChevronDown className="h-4 w-4 text-slate-400" />
                          </div>
                          
                          {isSpecialtyOpen && (
                            <div className="absolute top-full mt-1 left-0 w-full bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto">
                              <div
                                className="px-4 py-2 hover:bg-slate-50 cursor-pointer text-sm text-slate-400 italic border-b border-slate-100"
                                onClick={() => {
                                  setSpecialtyId("");
                                  setIsSpecialtyOpen(false);
                                }}
                              >
                                {lang === "en" ? "Select a specialty..." : "স্পেশালিটি নির্বাচন করুন..."}
                              </div>
                              {specialtiesList.map((spec) => (
                                <div
                                  key={spec.id}
                                  className="px-4 py-2 hover:bg-slate-50 cursor-pointer text-sm text-slate-700 font-medium"
                                  onClick={() => {
                                    setSpecialtyId(spec.id);
                                    setIsSpecialtyOpen(false);
                                  }}
                                >
                                  {lang === "en" ? spec.name : (spec.name_bn || spec.name)}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                            <Clock4 className="h-4 w-4" /> {lang === "en" ? "Experience (Years)" : "অভিজ্ঞতা (বছর)"}
                          </label>
                          <input
                            type="number"
                            value={experience}
                            onChange={(e) => setExperience(e.target.value)}
                            placeholder="e.g. 10"
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                            <Shield className="h-4 w-4" /> {lang === "en" ? "BMDC Reg. Number" : "BMDC রেজি: নাম্বার"}
                          </label>
                          <input
                            type="text"
                            required
                            value={bmdcNumber}
                            onChange={(e) => setBmdcNumber(e.target.value)}
                            placeholder="e.g. A12345"
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                          <BookOpen className="h-4 w-4" /> {lang === "en" ? "Education / Degrees" : "শিক্ষাগত যোগ্যতা"}
                        </label>
                        <input
                          type="text"
                          value={education}
                          onChange={(e) => setEducation(e.target.value)}
                          placeholder="e.g. MBBS, FCPS (Medicine)"
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                        />
                      </div>

                      {/* Reverification notice banner */}
                      <div className="sm:col-span-2 p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
                        <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                        <div>
                          <span className="font-bold">
                            {lang === "en" ? "Notice on BMDC & Degrees:" : "বিএমডিসি ও ডিগ্রি সংক্রান্ত তথ্য:"}
                          </span>{" "}
                          {lang === "en"
                            ? "Changing your BMDC registration number or degrees will set your account status to 'Pending' until re-verified by an administrator."
                            : "আপনার বিএমডিসি রেজিস্ট্রেশন নম্বর বা শিক্ষাগত ডিগ্রি পরিবর্তন করলে আপনার একাউন্টের ভেরিফিকেশন স্ট্যাটাস 'Pending' হবে এবং অ্যাডমিনের পুনঃযাচাইয়ের প্রয়োজন হবে।"}
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                          <User className="h-4 w-4" /> {lang === "en" ? "About Me" : "আমার সম্পর্কে"}
                        </label>
                        <textarea
                          value={about}
                          onChange={(e) => setAbout(e.target.value)}
                          placeholder={lang === "en" ? "Tell your patients about yourself..." : "রোগীদের আপনার সম্পর্কে কিছু জানান..."}
                          rows={3}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm resize-none"
                        />
                      </div>

                      {/* Photo Upload */}
                      <div className="sm:col-span-2">
                        <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                          <Camera className="h-4 w-4" /> {lang === "en" ? "Profile Picture" : "প্রোফাইল ছবি"}
                        </label>
                        <div className="flex items-center gap-4">
                          <div className="relative shrink-0">
                            {photoUrl ? (
                              <img
                                src={photoUrl}
                                alt="Avatar preview"
                                className="w-16 h-16 rounded-full object-cover border-2 border-slate-200"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = "none";
                                }}
                              />
                            ) : (
                              <div className="w-16 h-16 rounded-full bg-slate-100 border-2 border-slate-200 flex items-center justify-center text-slate-400 text-xl font-extrabold">
                                {(fullNameEn || displayName).charAt(0).toUpperCase()}
                              </div>
                            )}
                            {avatarUploading && (
                              <div className="absolute inset-0 rounded-full bg-white/60 flex items-center justify-center">
                                <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
                              </div>
                            )}
                          </div>
                          <div className="flex-1 space-y-2">
                            <label
                              htmlFor="avatar-upload"
                              className="inline-flex items-center gap-2 cursor-pointer px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-semibold rounded-xl transition-all"
                            >
                              <Camera className="h-4 w-4" />
                              {avatarUploading ? (lang === "en" ? "Uploading..." : "আপলোড হচ্ছে...") : (lang === "en" ? "Change Picture" : "ছবি পরিবর্তন করুন")}
                            </label>
                            <input
                              id="avatar-upload"
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleAvatarUpload}
                              disabled={avatarUploading}
                            />
                            {avatarError && <p className="text-xs text-red-500 font-medium">{avatarError}</p>}
                          </div>
                        </div>
                      </div>

                      {/* Languages */}
                      <div className="sm:col-span-2">
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                          <Languages className="h-4 w-4" /> {lang === "en" ? "Consultation Languages" : "পরামর্শের ভাষা"}
                        </label>
                        <input
                          type="text"
                          value={consultLangs}
                          onChange={(e) => setConsultLangs(e.target.value)}
                          placeholder="e.g. English, Bengali"
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                        />
                        <p className="text-xs text-slate-500 mt-1.5">
                          {lang === "en" ? "Separate multiple languages with commas." : "একাধিক ভাষা কমা দিয়ে আলাদা করুন।"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-4 border-t border-slate-200">
                      <button
                        onClick={cancelEdit}
                        disabled={saving}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-all disabled:opacity-50"
                      >
                        <X className="h-4 w-4" />
                        {lang === "en" ? "Cancel" : "বাতিল"}
                      </button>
                      <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-all"
                      >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {saving ? (lang === "en" ? "Saving..." : "সেভ হচ্ছে...") : (lang === "en" ? "Save Changes" : "সেভ করুন")}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* View Mode */
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-8">
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">{lang === "en" ? "English Name" : "ইংরেজি নাম"}</p>
                      <p className="text-sm font-medium text-slate-900">{profile?.fullNameEn || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">{lang === "en" ? "Bangla Name" : "বাংলা নাম"}</p>
                      <p className="text-sm font-medium text-slate-900">{profile?.fullNameBn || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">{lang === "en" ? "Specialty" : "স্পেশালিটি"}</p>
                      <p className="text-sm font-medium text-slate-900">{profile?.specialty || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">{lang === "en" ? "Experience" : "অভিজ্ঞতা"}</p>
                      <p className="text-sm font-medium text-slate-900">
                        {profile?.experience ? `${formatDigitsByLanguage(profile.experience, lang)} ${lang === "en" ? "Years" : "বছর"}` : "—"}
                      </p>
                    </div>
                    <div className="md:col-span-2">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">{lang === "en" ? "Education / Degrees" : "শিক্ষাগত যোগ্যতা"}</p>
                      <p className="text-sm font-medium text-slate-900">{profile?.education || "—"}</p>
                    </div>
                    <div className="md:col-span-2">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">{lang === "en" ? "About" : "সম্পর্কে"}</p>
                      <p className="text-sm font-medium text-slate-900 whitespace-pre-wrap">{profile?.about || "—"}</p>
                    </div>
                    <div className="md:col-span-2">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">{lang === "en" ? "Consultation Languages" : "পরামর্শের ভাষা"}</p>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {profile?.consultationLanguages?.length ? (
                          profile.consultationLanguages.map((l, i) => (
                            <span key={i} className="px-2.5 py-1 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg">
                              {l}
                            </span>
                          ))
                        ) : (
                          <span className="text-sm font-medium text-slate-900">—</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}



          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Bell className="h-5 w-5 text-blue-500" />
                {lang === "en" ? "Notifications" : "নোটিফিকেশন"}
              </h2>
            </div>
            <div className="p-6">
              {notifsLoading ? (
                <div className="flex items-center gap-3 text-sm text-slate-700">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                  {lang === "en" ? "Loading..." : "লোড হচ্ছে..."}
                </div>
              ) : (
                <div className="space-y-4">
                  {notifsError && (
                    <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-center gap-2">
                      <AlertCircle className="h-5 w-5 shrink-0" />
                      {notifsError}
                    </div>
                  )}

                  {[
                    { key: "appointment_booked", label: lang === "en" ? "New Appointment Booked" : "নতুন অ্যাপয়েন্টমেন্ট বুকিং" },
                    { key: "appointment_cancelled", label: lang === "en" ? "Appointment Cancelled" : "অ্যাপয়েন্টমেন্ট বাতিল" },
                    { key: "appointment_rescheduled", label: lang === "en" ? "Appointment Rescheduled" : "অ্যাপয়েন্টমেন্ট পুনঃনির্ধারণ" },
                    { key: "payment_received", label: lang === "en" ? "Payment Received" : "পেমেন্ট গ্রহণ" },
                    { key: "system_alerts", label: lang === "en" ? "System Alerts" : "সিস্টেম অ্যালার্ট" },
                  ].map((item) => (
                    <label key={item.key} className="flex items-center gap-3 p-3 border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer transition-colors">
                      <div className="relative flex items-center">
                        <input
                          type="checkbox"
                          className="peer sr-only"
                          checked={!!notifs[item.key]}
                          onChange={(e) => setNotifs({ ...notifs, [item.key]: e.target.checked })}
                        />
                        <div className="w-10 h-6 bg-slate-200 rounded-full peer-checked:bg-blue-600 transition-colors"></div>
                        <div className="absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform peer-checked:translate-x-4 shadow-sm"></div>
                      </div>
                      <span className="text-sm font-medium text-slate-700">{item.label}</span>
                    </label>
                  ))}

                  <div className="pt-4 flex justify-end">
                    <button
                      onClick={handleNotifsSave}
                      disabled={notifsSaving}
                      className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-all"
                    >
                      {notifsSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {notifsSaving ? (lang === "en" ? "Saving..." : "সেভ হচ্ছে...") : (lang === "en" ? "Save Preferences" : "সেভ করুন")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Password Card */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Lock className="h-5 w-5 text-blue-500" />
                {lang === "en" ? "Security & Password" : "সিকিউরিটি ও পাসওয়ার্ড"}
              </h2>
            </div>
            <div className="p-6">
              <form onSubmit={handlePasswordChange} className="space-y-5">
                {pwdError && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-center gap-2">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    {pwdError}
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                      <KeyRound className="h-4 w-4" /> {lang === "en" ? "Current Password" : "বর্তমান পাসওয়ার্ড"}
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrentPwd ? "text" : "password"}
                        value={currentPwd}
                        onChange={(e) => setCurrentPwd(e.target.value)}
                        required
                        className="w-full px-4 py-2.5 pr-10 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showCurrentPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      {lang === "en" ? "New Password" : "নতুন পাসওয়ার্ড"}
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPwd ? "text" : "password"}
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        required
                        minLength={8}
                        className="w-full px-4 py-2.5 pr-10 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPwd(!showNewPwd)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      {lang === "en" ? "Confirm New Password" : "নতুন পাসওয়ার্ড নিশ্চিত করুন"}
                    </label>
                    <input
                      type={showNewPwd ? "text" : "password"}
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      required
                      minLength={8}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={pwdSaving}
                    className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-all"
                  >
                    {pwdSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                    {pwdSaving ? (lang === "en" ? "Updating..." : "আপডেট হচ্ছে...") : (lang === "en" ? "Update Password" : "পাসওয়ার্ড আপডেট করুন")}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Clinic Settings Card */}
          {canManageSettings && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Globe className="h-5 w-5 text-blue-500" />
                  {lang === "en" ? "Clinic Settings" : "ক্লিনিক সেটিংস"}
                </h2>
              </div>
              <div className="p-6">
                <div className="space-y-5">
                  {tenantError && (
                    <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-center gap-2">
                      <AlertCircle className="h-5 w-5 shrink-0" />
                      {tenantError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        {lang === "en" ? "Invoice Prefix" : "ইনভয়েস প্রিফিক্স"}
                      </label>
                      <input
                        type="text"
                        value={invoicePrefix}
                        onChange={(e) => setInvoicePrefix(e.target.value)}
                        placeholder="e.g. INV-"
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        {lang === "en" ? "Queue Token Prefix" : "সিরিয়াল টোকেন প্রিফিক্স"}
                      </label>
                      <input
                        type="text"
                        value={tokenPrefix}
                        onChange={(e) => setTokenPrefix(e.target.value)}
                        placeholder="e.g. TKN-"
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        {lang === "en" ? "Timezone" : "টাইমজোন"}
                      </label>
                      <select
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                      >
                        <option value="Asia/Dhaka">Asia/Dhaka (GMT+6)</option>
                        <option value="Asia/Kolkata">Asia/Kolkata (GMT+5:30)</option>
                        <option value="UTC">UTC</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        {lang === "en" ? "Date Format" : "তারিখের ফরম্যাট"}
                      </label>
                      <select
                        value={dateFormat}
                        onChange={(e) => setDateFormat(e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                      >
                        <option value="DD/MM/YYYY">DD/MM/YYYY (31/12/2023)</option>
                        <option value="MM/DD/YYYY">MM/DD/YYYY (12/31/2023)</option>
                        <option value="YYYY-MM-DD">YYYY-MM-DD (2023-12-31)</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-4 flex justify-end">
                    <button
                      onClick={handleTenantSave}
                      disabled={tenantSaving}
                      className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-all"
                    >
                      {tenantSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {tenantSaving ? (lang === "en" ? "Saving..." : "সেভ হচ্ছে...") : (lang === "en" ? "Save Settings" : "সেভ করুন")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
