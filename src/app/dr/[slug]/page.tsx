/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Stethoscope,
  ChevronLeft,
  Loader2,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
  User,
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';
import { fetchAuthPayload } from '@/lib/auth-client';
import { resolvePatientName, formatDigitsByLanguage } from '@/lib/name-helper';

const translations = {
  en: {
    backBtn: 'Back to Portal',
    about: 'About',
    experience: 'years experience',
    languages: 'Languages',
    fees: 'Consultation Fees',
    firstVisit: 'First Visit Fee',
    followUp: 'Follow-up Fee',
    noChamber: 'This doctor does not have an active chamber setup.',
    chamberAddress: 'Chamber Address',
    loadingProfile: 'Loading profile...',
    bmdcVerified: 'BMDC Verified',
    doctorId: 'Doctor ID',
    
    // Calendar
    selectDay: '1. Select Date',
    selectSlot: '2. Select Time Slot',
    noSlots: 'No working hours scheduled for this day.',
    booked: 'Booked',
    available: 'Available',
    
    // Booking Form
    bookDetails: '3. Booking Details',
    confirmBtn: 'Book Appointment Now',
    confirmingBtn: 'Confirming Slot...',
    successRedirect: 'Booking successful! Opening tracking page...',
    loginRequired: 'Login Required to Book',
    loginRequiredDesc: 'Please sign in or create a patient account to schedule an appointment.',
    signIn: 'Sign In to Book',
    createAccount: 'Create Account',
    loggedInNote: 'You are logged in. The appointment will be booked under your profile.',
    
    // Reviews
    reviewsTitle: 'Patient Reviews & Feedback',
    avgRating: 'Average Rating',
    wouldRecommend: 'Would Recommend',
    noReviews: 'No patient reviews yet. Share your experience after your consultation!',
    recommended: 'Recommended',
    notRecommended: 'Not Recommended',
    shareExperience: 'Share Your Consultation Experience',
    ratingLabel: 'Rating',
    recommendLabel: 'Do you recommend this doctor?',
    yes: 'Yes',
    no: 'No',
    reviewNoteLabel: 'Review Note (optional)',
    reviewPlaceholder: 'Details of your experience...',
    submitReview: 'Submit Review',
    reviewSuccess: 'Review submitted successfully!',
    
    // Errors
    loadError: 'Failed to load doctor profiles. Please check URL.',
    submitError: 'Failed to book slot. Please try again.',
  },
  bn: {
    backBtn: 'পোর্টালে ফিরে যান',
    about: 'পরিচিতি',
    experience: 'বছরের অভিজ্ঞতা',
    languages: 'ভাষা',
    fees: 'ভিজিট ফি',
    firstVisit: 'প্রথম ভিজিট ফি',
    followUp: 'ফলো-আপ ফি',
    noChamber: 'এই ডাক্তারের কোনো সক্রিয় চেম্বার সেটআপ করা নেই।',
    chamberAddress: 'চেম্বারের ঠিকানা',
    loadingProfile: 'প্রোফাইল লোড হচ্ছে...',
    bmdcVerified: 'BMDC যাচাইকৃত',
    doctorId: 'ডাক্তার আইডি',
    
    // Calendar
    selectDay: '১. তারিখ নির্বাচন করুন',
    selectSlot: '২. সময়সূচি নির্বাচন করুন',
    noSlots: 'এই দিনে ডাক্তারের কোনো চেম্বার সময় নেই।',
    booked: 'বুকড',
    available: 'খালি',
    
    // Booking Form
    bookDetails: '৩. রোগীর বিবরণ দিন',
    confirmBtn: 'অ্যাপয়েন্টমেন্ট বুক করুন',
    confirmingBtn: 'বুক করা হচ্ছে...',
    successRedirect: 'অ্যাপয়েন্টমেন্ট বুকিং সফল! সিরিয়াল ট্র্যাকার পেজে যাচ্ছে...',
    loginRequired: 'বুকিং করতে লগইন প্রয়োজন',
    loginRequiredDesc: 'অ্যাপয়েন্টমেন্ট নিতে সাইন ইন করুন বা একটি রোগী অ্যাকাউন্ট তৈরি করুন।',
    signIn: 'সাইন ইন করুন',
    createAccount: 'অ্যাকাউন্ট তৈরি করুন',
    loggedInNote: 'আপনি লগইন করা আছেন। আপনার প্রোফাইলে অ্যাপয়েন্টমেন্ট বুক হবে।',
    
    // Reviews
    reviewsTitle: 'রোগীর মন্তব্য ও মতামত',
    avgRating: 'গড় রেটিং',
    wouldRecommend: 'সুপারিশ করবেন',
    noReviews: 'এখনো কোনো রিভিউ নেই। পরামর্শের পরে আপনার অভিজ্ঞতা শেয়ার করুন!',
    recommended: 'সুপারিশ করা হয়েছে',
    notRecommended: 'সুপারিশ করা হয়নি',
    shareExperience: 'আপনার পরামর্শের অভিজ্ঞতা শেয়ার করুন',
    ratingLabel: 'রেটিং',
    recommendLabel: 'আপনি কি এই ডাক্তারকে সুপারিশ করবেন?',
    yes: 'হ্যাঁ',
    no: 'না',
    reviewNoteLabel: 'মন্তব্য (ঐচ্ছিক)',
    reviewPlaceholder: 'আপনার অভিজ্ঞতার বিবরণ দিন...',
    submitReview: 'রিভিউ জমা দিন',
    reviewSuccess: 'রিভিউ সফলভাবে জমা হয়েছে!',
    
    // Errors
    loadError: 'ডাক্তারের প্রোফাইল লোড করতে ব্যর্থ। লিংক চেক করুন।',
    submitError: 'বুকিং করতে ব্যর্থ। আবার চেষ্টা করুন।',
  },
};

interface Doctor {
  userId: string;
  slug: string;
  doctorCode: string | null;
  fullNameEn: string | null;
  fullNameBn: string | null;
  specialty: string;
  experience: number | null;
  education: string | null;
  about: string | null;
  photoUrl: string | null;
  bmdcVerified: boolean;
  consultationLanguages: string[];
  rating: number;
  recommendationRate: number;
  reviewsCount: number;
}

interface Chamber {
  id: string;
  name: string;
  address: string;
  firstVisitFee: number;
  followUpFee: number;
  schedules: Array<{
    day: number;
    startTime: string;
    endTime: string;
    consultationDuration: number;
    bufferTime: number;
  }>;
}

export default function DoctorBookingPage() {
  const params = useParams();
  const router = useRouter();
  const { lang } = useLang();
  const t = translations[lang];

  const slug = params.slug as string;

  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [chambers, setChambers] = useState<Chamber[]>([]);
  const [selectedChamberId, setSelectedChamberId] = useState<string>('');
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Booking states
  const [selectedDateIndex, setSelectedDateIndex] = useState<number>(0);
  const [selectedSlot, setSelectedSlot] = useState<Date | null>(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [familyMembers, setFamilyMembers] = useState<any[]>([]);
  const [selectedFamilyMember, setSelectedFamilyMember] = useState<string>('myself');
  const [reviews, setReviews] = useState<any[]>([]);
  const [writeRating, setWriteRating] = useState(5);
  const [writeRecommend, setWriteRecommend] = useState(true);
  const [writeNote, setWriteNote] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  async function handleFeedbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingFeedback(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/portal/doctor/${slug}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: writeRating,
          recommend: writeRecommend,
          note: writeNote.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit review');
      setFeedbackMsg(t.reviewSuccess);
      setWriteNote('');
      loadDoctorData();
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Error submitting review');
    } finally {
      setSubmittingFeedback(false);
    }
  }

  // Generate 7 days list starting from today
  const [daysList, setDaysList] = useState<Date[]>([]);

  useEffect(() => {
    const list: Date[] = [];
    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      list.push(d);
    }
    setDaysList(list);
  }, []);

  const loadDoctorData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/portal/doctor/${slug}`);
      if (!res.ok) throw new Error('Not found');
      const data = await res.json();
      setDoctor(data.doctor);
      setChambers(data.chambers || []);
      if (data.chambers?.length > 0) {
        setSelectedChamberId(data.chambers[0].id);
      }
      setBookedSlots(data.bookedSlots);
      setReviews(data.reviews || []);
    } catch {
      setError(t.loadError);
    } finally {
      setLoading(false);
    }
  }, [slug, t]);

  useEffect(() => {
    loadDoctorData();
    // Check if patient logged in
    fetchAuthPayload().then(async (auth) => {
      if (auth && auth.role === 'patient') {
        setIsLoggedIn(true);
        // Fetch profile to get family members
        try {
          const res = await fetch('/api/portal/profile');
          if (res.ok) {
            const data = await res.json();
            if (data.profile?.family_members) {
              setFamilyMembers(data.profile.family_members);
            }
          }
        } catch (e) {
          console.error(e);
        }
      }
    });
  }, [slug, loadDoctorData]);

  function displayDoctorName(doc: Doctor): string {
    const name = lang === 'bn'
      ? (doc.fullNameBn || doc.fullNameEn)
      : (doc.fullNameEn || doc.fullNameBn);
    if (name && name.trim()) return name;
    return doc.slug
      .replace(/-chd\d+$/i, '')
      .split('-')
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' ');
  }

  function getAvatarInitials(doc: Doctor): string {
    const name = displayDoctorName(doc);
    return name
      .replace(/^dr\.?\s*/i, '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  }

  // Calculate slots for the currently selected date and chamber
  function getSlotsForSelectedDate(): Date[] {
    const chamber = chambers.find(c => c.id === selectedChamberId);
    if (!chamber || daysList.length === 0) return [];
    
    const targetDate = daysList[selectedDateIndex];
    const dayOfWeek = targetDate.getDay(); // 0 = Sunday, 6 = Saturday

    const schedule = chamber.schedules.find((s) => s.day === dayOfWeek);
    if (!schedule) return [];

    const slots: Date[] = [];
    const [startHour, startMin] = schedule.startTime.split(':').map(Number);
    const [endHour, endMin] = schedule.endTime.split(':').map(Number);

    const slotSizeMinutes = schedule.consultationDuration + schedule.bufferTime;

    const start = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), startHour, startMin, 0);
    const end = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), endHour, endMin, 0);

    const current = new Date(start);
    while (current < end) {
      slots.push(new Date(current));
      current.setMinutes(current.getMinutes() + slotSizeMinutes);
    }

    return slots;
  }

  const activeSlots = getSlotsForSelectedDate();

  async function handleBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot) return;
    setError(null);
    setBookingLoading(true);

    try {
      const body: any = {
        doctorSlug: slug,
        chamberId: selectedChamberId,
        slotTime: selectedSlot.toISOString(),
      };
      
      if (selectedFamilyMember !== 'myself') {
        body.family_member_id = selectedFamilyMember;
      }

      const res = await fetch('/api/portal/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t.submitError);

      setBookingSuccess(true);
      setTimeout(() => {
        router.push(`/portal/appointment/${data.appointmentId}`);
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.submitError);
      setBookingLoading(false);
    }
  }

  function formatTimeOnly(date: Date) {
    const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: true });
  }

  function isSlotBooked(slot: Date): boolean {
    return bookedSlots.includes(slot.toISOString());
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-3">
        <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
        <span className="text-xs text-slate-500 font-semibold">{t.loadingProfile}</span>
      </div>
    );
  }

  if (error && !doctor) {
    return (
      <div className="p-5 bg-white shadow-sm border border-slate-200 rounded-2xl text-center space-y-4 max-w-md mx-auto mt-10">
        <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
        <p className="text-sm font-semibold text-red-400">{error}</p>
        <Link href="/portal" className="inline-flex items-center space-x-1.5 text-xs text-blue-500 font-bold hover:underline">
          <ChevronLeft className="h-4 w-4" />
          <span>{t.backBtn}</span>
        </Link>
      </div>
    );
  }

  if (!doctor) return null;

  // ── JSON-LD Structured Data (Physician schema) ────────────────────────────
  const canonicalUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/dr/${doctor.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Physician',
    name: displayDoctorName(doctor),
    description: doctor.about || doctor.specialty,
    medicalSpecialty: doctor.specialty,
    image: doctor.photoUrl || undefined,
    url: canonicalUrl,
    ...(doctor.rating > 0 && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: doctor.rating.toFixed(1),
        reviewCount: doctor.reviewsCount,
        bestRating: '5',
        worstRating: '1',
      },
    }),
    ...(chambers.length > 0 && {
      address: {
        '@type': 'PostalAddress',
        streetAddress: chambers[0].address,
        addressCountry: 'BD',
      },
    }),
  };

  const chamber = chambers.find(c => c.id === selectedChamberId) || chambers[0];

  return (
    <div className="space-y-6">
      {/* Canonical + JSON-LD for SEO */}
      <link rel="canonical" href={canonicalUrl} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Back button */}
      <Link
        href="/portal"
        className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
        <span>{t.backBtn}</span>
      </Link>

      {/* Doctor Info Card */}
      <div className="glass-card rounded-2xl border border-slate-200/80 p-5 sm:p-6 relative overflow-hidden flex flex-col sm:flex-row gap-5">
        <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-blue-500/5 blur-[40px] pointer-events-none" />

        {/* Profile Photo or Avatar */}
        {doctor.photoUrl ? (
          <img
            src={doctor.photoUrl}
            alt={displayDoctorName(doctor)}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0 border border-slate-200/50 shadow-xl"
          />
        ) : (
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-slate-900 text-2xl sm:text-3xl font-extrabold shrink-0 shadow-xl shadow-blue-500/5">
            {getAvatarInitials(doctor)}
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <h1 className="text-base sm:text-xl font-extrabold text-slate-900">
              {displayDoctorName(doctor)}
            </h1>
            <p className="text-xs sm:text-sm text-blue-400 font-bold flex items-center gap-1 mt-0.5">
              <Stethoscope className="h-4 w-4 text-blue-400" />
              <span>{doctor.specialty}</span>
            </p>
          </div>

          {doctor.education && (
            <p className="text-xs text-slate-500 font-medium">
              {doctor.education}{doctor.experience ? ` • ${doctor.experience} ${t.experience}` : ''}
            </p>
          )}

          {/* BMDC Verified badge + Doctor Code */}
          <div className="flex flex-wrap items-center gap-2">
            {doctor.bmdcVerified && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 rounded-full px-2.5 py-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t.bmdcVerified}
              </span>
            )}
            {doctor.doctorCode && (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 bg-white border border-slate-200 rounded-full px-2.5 py-1">
                <CheckCircle2 className="h-3 w-3 text-slate-500" />
                {t.doctorId}: {doctor.doctorCode}
              </span>
            )}
            {doctor.rating > 0 && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-full px-2.5 py-1">
                ★ {doctor.rating} ({doctor.reviewsCount} {lang === 'bn' ? 'রিভিউ' : 'reviews'})
              </span>
            )}
          </div>

          {doctor.consultationLanguages && doctor.consultationLanguages.length > 0 && (
            <p className="text-[10px] sm:text-xs text-slate-500 font-semibold">
              {t.languages}: <span className="text-slate-500">{doctor.consultationLanguages.join(', ')}</span>
            </p>
          )}

          {doctor.about && (
            <div className="pt-3 border-t border-slate-100">
              <h3 className="text-xs font-bold text-slate-700 mb-1">{t.about}</h3>
              <p className="text-xs text-slate-500 leading-relaxed font-medium">{doctor.about}</p>
            </div>
          )}
        </div>
      </div>

      {/* Booking Wizard Section */}
      {!chamber ? (
        <div className="py-12 text-center bg-white/10 rounded-2xl border border-slate-100">
          <AlertCircle className="h-8 w-8 text-slate-600 mx-auto mb-2" />
          <p className="text-xs sm:text-sm text-slate-500 font-medium">{t.noChamber}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Chamber details & fees */}
          <div className="glass-card rounded-2xl border border-slate-200/80 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1 min-w-0">
              <p className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">{t.chamberAddress}</p>
              <p className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1">
                <MapPin className="h-4 w-4 text-slate-500 shrink-0" />
                <span className="truncate">{chamber.name}</span>
              </p>
              <p className="text-[10px] sm:text-xs text-slate-500 pl-5 leading-normal">{chamber.address}</p>
            </div>
            
            <div className="space-y-2">
              <p className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">{t.fees}</p>
              <div className="flex gap-4">
                <div className="bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-xl flex-1 text-center">
                  <span className="text-[9px] font-bold text-slate-500 block leading-none mb-1">{t.firstVisit}</span>
                  <span className="text-xs sm:text-sm font-extrabold text-emerald-400">৳{formatDigitsByLanguage(chamber.firstVisitFee, lang)}</span>
                </div>
                <div className="bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-xl flex-1 text-center">
                  <span className="text-[9px] font-bold text-slate-500 block leading-none mb-1">{t.followUp}</span>
                  <span className="text-xs sm:text-sm font-extrabold text-slate-700">৳{formatDigitsByLanguage(chamber.followUpFee, lang)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Stepper Wizard */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Left Col: Step 1 - Choose Date & Step 2 - Choose Slot */}
            <div className="space-y-6">
              
              {/* Step 1: Select Date */}
              <div className="glass-card rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3.5">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 text-blue-500" />
                  <span>{t.selectDay}</span>
                </h3>
                
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
                  {daysList.map((d, index) => {
                    const isActive = selectedDateIndex === index;
                    return (
                      <button
                        key={index}
                        onClick={() => { setSelectedDateIndex(index); setSelectedSlot(null); }}
                        className={`px-3.5 py-2.5 rounded-xl border flex flex-col items-center justify-center shrink-0 min-w-16 transition-all ${
                          isActive
                            ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/10'
                            : 'bg-slate-50/60 border-slate-100 text-slate-500 hover:border-slate-200 hover:text-slate-900'
                        }`}
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                          {d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { weekday: 'short' })}
                        </span>
                        <span className="text-base font-extrabold mt-0.5 leading-none">
                          {lang === 'bn' ? d.toLocaleDateString('bn-BD', { day: 'numeric' }) : d.getDate()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Select Slot */}
              <div className="glass-card rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3.5">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-500" />
                  <span>{t.selectSlot}</span>
                </h3>

                {activeSlots.length === 0 ? (
                  <p className="text-xs text-slate-500 font-semibold py-4 text-center">{t.noSlots}</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {activeSlots.map((slot) => {
                      const isBooked = isSlotBooked(slot);
                      const isSelected = selectedSlot?.getTime() === slot.getTime();
                      return (
                        <button
                          key={slot.toISOString()}
                          onClick={() => !isBooked && setSelectedSlot(slot)}
                          disabled={isBooked}
                          className={`py-2 rounded-xl text-[10px] sm:text-xs font-bold border transition-all text-center ${
                            isBooked
                              ? 'bg-slate-50/20 border-slate-200 text-slate-700 cursor-not-allowed line-through'
                              : isSelected
                              ? 'bg-blue-600 border-blue-500 text-white shadow-md'
                              : 'bg-slate-50/50 border-slate-100 text-slate-700 hover:border-slate-200 hover:text-slate-900'
                          }`}
                        >
                          {formatTimeOnly(slot)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right Col: Step 3 - Personal Booking Form */}
            <div>
              <div className="glass-card rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
                  <User className="h-4 w-4 text-blue-500" />
                  <span>{t.bookDetails}</span>
                </h3>

                {error && (
                  <div className="p-3 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-400 flex items-start space-x-2 animate-shake">
                    <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {bookingSuccess ? (
                  <div className="py-8 text-center space-y-3">
                    <CheckCircle2 className="h-10 w-10 text-emerald-500 animate-pulse mx-auto" />
                    <p className="text-xs text-emerald-400 font-bold">{t.successRedirect}</p>
                  </div>
                ) : (
                  <form onSubmit={handleBookingSubmit} className="space-y-4">
                    {!isLoggedIn ? (
                      <div className="text-center py-6 px-4 border border-dashed border-slate-200 rounded-2xl space-y-4 bg-slate-50/20">
                        <AlertCircle className="h-8 w-8 text-blue-500 mx-auto" />
                        <div>
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900">{t.loginRequired}</h4>
                          <p className="text-[10px] sm:text-xs text-slate-500 mt-1 leading-relaxed">
                            {t.loginRequiredDesc}
                          </p>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
                          <Link
                            href={`/login?redirect=/dr/${slug}`}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-blue-500/20"
                          >
                            {t.signIn}
                          </Link>
                          <Link
                            href={`/register?redirect=/dr/${slug}`}
                            className="px-4 py-2 border border-slate-200 hover:border-slate-200 text-slate-700 hover:text-slate-900 text-xs font-semibold rounded-xl transition-all"
                          >
                            {t.createAccount}
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Logged in auto-fill banner */}
                        <div className="p-3.5 bg-blue-950/20 border border-blue-900/40 rounded-xl flex items-center space-x-2">
                          <ShieldCheck className="h-5 w-5 text-blue-400 shrink-0" />
                          <span className="text-[10px] sm:text-xs text-blue-300 font-semibold leading-normal">
                            {t.loggedInNote}
                          </span>
                        </div>

                        {/* Family Member Selection */}
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-semibold text-slate-500">
                            {lang === 'bn' ? 'কার জন্য বুক করছেন?' : 'Who is this booking for?'}
                          </label>
                          <select
                            value={selectedFamilyMember}
                            onChange={(e) => setSelectedFamilyMember(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-500"
                          >
                            <option value="myself">{lang === 'bn' ? 'আমার জন্য' : 'Myself'}</option>
                            {familyMembers.map((m) => (
                              <option key={m.id} value={m.id}>
                                {lang === 'bn' ? (m.name_bn || m.name_en) : (m.name_en || m.name_bn)} ({m.relation || 'Family'})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Submit Booking button */}
                        <button
                          type="submit"
                          disabled={bookingLoading || !selectedSlot}
                          className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-lg shadow-blue-500/10"
                        >
                          {bookingLoading ? (
                            <span className="flex items-center justify-center gap-1.5">
                              <Loader2 className="h-4.5 w-4.5 animate-spin" />
                              <span>{t.confirmingBtn}</span>
                            </span>
                          ) : (
                            t.confirmBtn
                          )}
                        </button>
                      </>
                    )}
                  </form>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Reviews & Patient Feedback */}
      <div className="glass-card rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-6">
        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
          <span>{t.reviewsTitle}</span>
          <span className="text-xs bg-slate-850 text-slate-500 px-2 py-0.5 rounded-full font-bold">
            {reviews.length}
          </span>
        </h2>

        {/* Feedback stats & rating overview */}
        {reviews.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-100 p-4 rounded-2xl">
            <div className="flex flex-col items-center justify-center text-center py-2">
              <span className="text-3xl sm:text-4xl font-black text-slate-900">{doctor.rating}</span>
              <div className="flex gap-0.5 my-1.5">
                {[...Array(5)].map((_, i) => (
                  <span key={i} className={`text-sm ${i < Math.round(doctor.rating) ? 'text-amber-400' : 'text-slate-700'}`}>★</span>
                ))}
              </div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{t.avgRating}</span>
            </div>
            <div className="flex flex-col items-center justify-center text-center py-2 border-t sm:border-t-0 sm:border-l border-slate-100">
              <span className="text-3xl sm:text-4xl font-black text-emerald-400">{doctor.recommendationRate}%</span>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-2.5">{t.wouldRecommend}</span>
            </div>
          </div>
        )}

        {/* Review list */}
        {reviews.length === 0 ? (
          <p className="text-xs text-slate-500 italic py-6 text-center">{t.noReviews}</p>
        ) : (
          <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
            {reviews.map((rev) => (
              <div key={rev.id} className="p-4 bg-slate-50/20 border border-slate-100 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      {resolvePatientName(rev.patientNameEn, rev.patientNameBn, lang)}
                    </span>
                    <span className="text-[9px] text-slate-500 font-medium">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="flex gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <span key={i} className={`text-xs ${i < rev.rating ? 'text-amber-400' : 'text-slate-800'}`}>★</span>
                      ))}
                    </div>
                    {rev.recommend ? (
                      <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full font-sans">{t.recommended}</span>
                    ) : (
                      <span className="text-[9px] font-bold text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full font-sans">{t.notRecommended}</span>
                    )}
                  </div>
                </div>
                {rev.note && <p className="text-xs text-slate-700 leading-relaxed font-medium">{rev.note}</p>}
              </div>
            ))}
          </div>
        )}

        {/* Write a review form (visible to logged-in patients) */}
        {isLoggedIn && (
          <form onSubmit={handleFeedbackSubmit} className="space-y-4 border-t border-slate-100 pt-5">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">{t.shareExperience}</h3>
            {feedbackMsg && (
              <div className={`p-3 rounded-xl text-xs text-center border ${
                feedbackMsg.includes('success') || feedbackMsg.includes('সফল')
                  ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-400'
                  : 'bg-red-950/30 border-red-800/50 text-red-400'
              }`}>
                {feedbackMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">{t.ratingLabel}</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((stars) => (
                    <button
                      key={stars}
                      type="button"
                      onClick={() => setWriteRating(stars)}
                      className={`text-xl transition-all ${
                        stars <= writeRating ? 'text-amber-400 scale-110' : 'text-slate-700 hover:text-slate-500'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">{t.recommendLabel}</label>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setWriteRecommend(true)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      writeRecommend === true
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400 shadow-md'
                        : 'bg-slate-50 border-slate-100 text-slate-500'
                    }`}
                  >
                    {t.yes}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWriteRecommend(false)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      writeRecommend === false
                        ? 'bg-red-500/15 border-red-500 text-red-400 shadow-md'
                        : 'bg-slate-50 border-slate-100 text-slate-500'
                    }`}
                  >
                    {t.no}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">{t.reviewNoteLabel}</label>
              <textarea
                value={writeNote}
                onChange={(e) => setWriteNote(e.target.value)}
                rows={3}
                placeholder={t.reviewPlaceholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 placeholder-slate-750 focus:outline-none focus:border-blue-500 resize-none font-medium"
              />
            </div>

            <button
              type="submit"
              disabled={submittingFeedback}
              className="py-2.5 px-5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-blue-500/10 flex items-center justify-center gap-1.5"
            >
              {submittingFeedback && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {t.submitReview}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
