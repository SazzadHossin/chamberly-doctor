/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  MapPin,
  Stethoscope,
  ChevronDown,
  RefreshCw,
  AlertCircle,
  Activity,
  ArrowRight,
  BadgeCheck,
  X,
  User,
  Users,
  CheckCircle2,
  Clock,
  Calendar,
} from "lucide-react";
import { useLang } from "@/context/LanguageContext";
import { BANGLADESH_GEO } from "@/lib/bd-geo";
import { formatDigitsByLanguage } from "@/lib/name-helper";

// Pre-sorted district list (stable reference)
const SORTED_DISTRICTS = [...BANGLADESH_GEO].sort((a, b) =>
  a.district.localeCompare(b.district),
);

function DistrictDropdown({
  value,
  onChange,
  placeholder,
  lang,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  lang: "en" | "bn";
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (!open) {
      if (value) {
        const selected = SORTED_DISTRICTS.find(d => d.district === value);
        setSearch(lang === "bn" ? (selected?.districtBn || value) : value);
      } else {
        setSearch("");
      }
    }
  }, [open, value, lang]);

  const filteredDistricts = SORTED_DISTRICTS.filter(d => 
    !search || 
    d.district.toLowerCase().includes(search.toLowerCase()) || 
    d.districtBn.includes(search)
  );

  return (
    <div ref={ref} className="relative w-full">
      <div className="relative">
        <input
          type="text"
          value={search}
          placeholder={placeholder}
          onFocus={() => {
            setSearch("");
            setOpen(true);
          }}
          onChange={(e) => {
            setSearch(e.target.value);
            setOpen(true);
          }}
          className={`w-full px-3 py-2.5 pr-10 border rounded-xl bg-slate-50/80 text-xs text-slate-900 transition-all focus:outline-none placeholder-slate-500 ${
            open
              ? "border-blue-500/60 ring-1 ring-blue-500/30"
              : "border-slate-200 hover:border-slate-200"
          }`}
        />
        <ChevronDown
          className={`absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-600 transition-transform ${open ? "rotate-180" : ""} pointer-events-none`}
        />
      </div>

      {open && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col">
          <div className="max-h-56 overflow-y-auto">
            {/* Clear / All Districts option */}
            <button
              type="button"
              onMouseDown={() => {
                onChange("");
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                !value
                  ? "text-blue-400 bg-blue-500/10"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {placeholder}
            </button>
            {filteredDistricts.map((d) => {
              const label = lang === "bn" ? d.districtBn : d.district;
              return (
                <button
                  key={d.district}
                  type="button"
                  onMouseDown={() => {
                    onChange(d.district);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                    value === d.district
                      ? "text-blue-400 bg-blue-500/10 font-semibold"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              );
            })}
            {filteredDistricts.length === 0 && (
               <div className="p-3 text-xs text-slate-600 text-center">
                 {lang === 'en' ? 'No districts found' : 'কোনো জেলা পাওয়া যায়নি'}
               </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SpecialtyDropdown({
  value,
  onChange,
  placeholder,
  lang,
  specialties
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  lang: "en" | "bn";
  specialties: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (!open) {
      if (value) {
        setSearch(specialties[value as keyof typeof specialties] || value);
      } else {
        setSearch("");
      }
    }
  }, [open, value, specialties]);

  const entries = Object.entries(specialties);
  const filtered = entries.filter(([k, v]) => 
    !search ||
    k.toLowerCase().includes(search.toLowerCase()) || 
    v.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div ref={ref} className="relative w-full">
      <div className="relative">
        <input
          type="text"
          value={search}
          placeholder={placeholder}
          onFocus={() => {
            setSearch("");
            setOpen(true);
          }}
          onChange={(e) => {
            setSearch(e.target.value);
            setOpen(true);
          }}
          className={`w-full px-3 py-2.5 pr-10 border rounded-xl bg-slate-50/80 text-xs text-slate-900 transition-all focus:outline-none placeholder-slate-500 ${
            open
              ? "border-blue-500/60 ring-1 ring-blue-500/30"
              : "border-slate-200 hover:border-slate-200"
          }`}
        />
        <ChevronDown
          className={`absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-600 transition-transform ${open ? "rotate-180" : ""} pointer-events-none`}
        />
      </div>

      {open && (
        <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col">
          <div className="max-h-56 overflow-y-auto">
            <button
              type="button"
              onMouseDown={() => {
                onChange("");
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                !value
                  ? "text-blue-400 bg-blue-500/10"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {placeholder}
            </button>
            {filtered.map(([k, v]) => (
              <button
                key={k}
                type="button"
                onMouseDown={() => {
                  onChange(k);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                  value === k
                    ? "text-blue-400 bg-blue-500/10 font-semibold"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {v}
              </button>
            ))}
            {filtered.length === 0 && (
               <div className="p-3 text-xs text-slate-600 text-center">
                 {lang === 'en' ? 'No specialties found' : 'কোনো স্পেশালিটি পাওয়া যায়নি'}
               </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const translations = {
  en: {
    title: "Patient Portal",
    subtitle:
      "Find doctors, schedule bookings, and monitor your live queue position.",
    searchPlaceholder:
      "Search by name, specialty, area, or Doctor ID (CHD-XXXX)...",
    searchBtn: "Search",
    tabSearch: "Find Doctors",
    tabBookings: "My Appointments",
    tabProfile: "My Profile",
    tabRecords: "My Records",
    recordsTitle: "Medical Records",
    recordsSubtitle: "View and download your past prescriptions.",
    noRecords: "No medical records found.",
    viewPrescription: "View / Download",

    // Profile translation
    profileTitle: "Profile Settings",
    profileSubtitle: "View and manage your patient profile details.",
    nameLabel: "Full Name",
    ageLabel: "Age (Years)",
    genderLabel: "Gender",
    addressLabel: "Address / Area",
    saveBtn: "Save Changes",
    saving: "Saving...",
    updateSuccess: "Profile updated successfully!",
    genderMale: "Male",
    genderFemale: "Female",
    genderOther: "Other",
    phoneLabel: "Phone Number (Verified)",
    emailLabel: "Email Address",

    // Doctor Card info
    experience: "yrs exp",
    firstVisit: "First Visit",
    followUp: "Follow-up",
    bookBtn: "Book Appointment",
    noDoctor: "No verified doctors matching your search query found.",
    bmdcVerified: "BMDC Verified",
    doctorId: "Doctor ID",

    // Booking list info
    noBooking: "You have no active appointments booked.",
    token: "Token",
    status: "Status",
    trackBtn: "Track Live Turn",

    // Queue in appointments list
    nowServing: "Now Serving",
    youAre: "You are",
    ahead: "ahead",
    patientsAhead: "patients ahead",
    yourTurn: "Your turn!",
    queuePaused: "Queue paused",

    // Appointment Status
    confirmed: "Confirmed",
    completed: "Completed",
    cancelled: "Cancelled",
    no_show: "No Show",

    // Queue Status
    waiting: "Waiting",
    seeing_doctor: "In Consultation",
    skipped: "Skipped",

    // Search Filters
    districtFilter: "District",
    specialtyFilter: "Specialty",
    allDistricts: "All Districts",
    allSpecialties: "All Specialties",

    // Notifications tab
    tabNotifications: "Notifications",
    notificationsTitle: "My Notifications",
    notificationsSubtitle:
      "Stay updated on your appointments and doctor availability.",
    noNotifications: "No notifications yet.",
    markAllRead: "Mark all as read",
    unreadBadge: "new",
    soloDoctorsTab: "Private Chambers",
    quickBookTitle: "Quick Booking",
    selectChamber: "Select Chamber",
    selectDate: "Select Date",
    selectTime: "Select Time Slot",
    patientDetails: "Patient Details",
    bookMyself: "Book for Myself",
    confirmBookingBtn: "Confirm Booking",
    bookingSuccessful: "Booking Successful! Opening ticket...",
    noChamberActive: "This doctor has no active chambers.",
    slotUnavailable: "No available slots on this date.",

    specialties: {
      "Allergy and immunology": "Allergy & Immunology",
      "Anesthesiology": "Anesthesiology",
      "Dermatology": "Dermatology",
      "Diagnostic radiology": "Diagnostic Radiology",
      "Emergency medicine": "Emergency Medicine",
      "Family medicine": "Family Medicine",
      "Internal medicine": "Internal Medicine",
      "Medical genetics": "Medical Genetics",
      "Neurology": "Neurology",
      "Nuclear medicine": "Nuclear Medicine",
      "Obstetrics and gynecology": "Obstetrics & Gynecology",
      "Ophthalmology": "Ophthalmology",
      "Pathology": "Pathology",
      "Pediatrics": "Pediatrics",
      "Physical medicine and rehabilitation": "Physical Medicine & Rehabilitation",
      "Preventive medicine": "Preventive Medicine",
      "Psychiatry": "Psychiatry",
      "Radiation oncology": "Radiation Oncology",
      "Surgery": "Surgery",
      "Urology": "Urology",
      Cardiology: "Cardiology",
      Medicine: "Medicine",
      "General Surgery": "General Surgery",
      "Gynecology & Obstetrics": "Gynecology & Obstetrics",
      Orthopedics: "Orthopedics",
      ENT: "ENT",
      "Dental/Dentistry": "Dental / Dentistry",
    },
  },
  bn: {
    title: "রোগী পোর্টাল",
    subtitle:
      "ডাক্তার খুঁজুন, বুকিং করুন এবং রিয়েল-টাইমে সিরিয়াল পজিশন ট্র্যাক করুন।",
    searchPlaceholder:
      "নাম, স্পেশালিটি, এলাকা বা ডাক্তার আইডি (CHD-XXXX) দিয়ে খুঁজুন...",
    searchBtn: "খুঁজুন",
    tabSearch: "ডাক্তার খুঁজুন",
    tabBookings: "আমার অ্যাপয়েন্টমেন্ট",
    soloDoctorsTab: "চেম্বারের ডাক্তার",
    quickBookTitle: "কুইক বুকিং",
    selectChamber: "চেম্বার নির্বাচন করুন",
    selectDate: "তারিখ নির্বাচন করুন",
    selectTime: "সময় নির্বাচন করুন",
    patientDetails: "রোগীর বিবরণ",
    bookMyself: "আমার নিজের জন্য",
    confirmBookingBtn: "বুকিং নিশ্চিত করুন",
    bookingSuccessful: "বুকিং সফল হয়েছে! ট্র্যাকার লোড হচ্ছে...",
    noChamberActive: "এই ডাক্তারের কোনো সক্রিয় চেম্বার নেই।",
    slotUnavailable: "এই তারিখে কোনো সময় খালি নেই।",
    tabProfile: "আমার প্রোফাইল",
    tabRecords: "মেডিক্যাল রেকর্ডস",
    recordsTitle: "মেডিক্যাল রেকর্ডস",
    recordsSubtitle: "আপনার পূর্বের প্রেসক্রিপশন দেখুন এবং ডাউনলোড করুন।",
    noRecords: "কোন মেডিক্যাল রেকর্ড পাওয়া যায়নি।",
    viewPrescription: "দেখুন / ডাউনলোড",

    // Profile translation
    profileTitle: "প্রোফাইল সেটিংস",
    profileSubtitle: "আপনার রোগী প্রোফাইল তথ্য পরিবর্তন বা আপডেট করুন।",
    nameLabel: "পূর্ণ নাম",
    ageLabel: "বয়স (বছর)",
    genderLabel: "লিঙ্গ",
    addressLabel: "ঠিকানা / এলাকা",
    saveBtn: "পরিবর্তন সংরক্ষণ করুন",
    saving: "সংরক্ষণ হচ্ছে...",
    updateSuccess: "প্রোফাইল সফলভাবে আপডেট করা হয়েছে!",
    genderMale: "পুরুষ",
    genderFemale: "নারী",
    genderOther: "অন্যান্য",
    phoneLabel: "ফোন নম্বর (যাচাইকৃত)",
    emailLabel: "ইমেল ঠিকানা",

    // Doctor Card info
    experience: "বছরের অভিজ্ঞতা",
    firstVisit: "প্রথম ভিজিট",
    followUp: "ফলো-আপ",
    bookBtn: "সিরিয়াল বুক করুন",
    noDoctor: "আপনার সার্চের সাথে মিলে এমন কোনো ডাক্তার পাওয়া যায়নি।",
    bmdcVerified: "BMDC যাচাইকৃত",
    doctorId: "ডাক্তার আইডি",

    // Booking list info
    noBooking: "আপনার কোনো বুক করা অ্যাপয়েন্টমেন্ট নেই।",
    token: "টোকেন",
    status: "অবস্থা",
    trackBtn: "সিরিয়াল ট্র্যাক করুন",

    // Queue in appointments list
    nowServing: "চলতি সিরিয়াল",
    youAre: "আপনি",
    ahead: "নম্বর আগে",
    patientsAhead: "জন আপনার আগে আছেন",
    yourTurn: "আপনার পালা!",
    queuePaused: "সিরিয়াল বিরতিতে",

    // Appointment Status
    confirmed: "নিশ্চিত",
    completed: "সম্পন্ন",
    cancelled: "বাতিল",
    no_show: "অনুপস্থিত",

    // Queue Status
    waiting: "অপেক্ষমাণ",
    seeing_doctor: "চেম্বারে আছেন",
    skipped: "বাদ পড়া",

    // Search Filters
    districtFilter: "জেলা",
    specialtyFilter: "বিশেষজ্ঞতা",
    allDistricts: "সকল জেলা",
    allSpecialties: "সকল বিশেষজ্ঞতা",

    // Notifications tab
    tabNotifications: "বিজ্ঞপ্তি",
    notificationsTitle: "আমার বিজ্ঞপ্তি",
    notificationsSubtitle:
      "আপনার অ্যাপয়েন্টমেন্ট ও ডাক্তারের প্রাপ্যতা সম্পর্কে আপডেট থাকুন।",
    noNotifications: "এখন পর্যন্ত কোনো বিজ্ঞপ্তি নেই।",
    markAllRead: "সব পড়া হিসেবে চিহ্নিত করুন",
    unreadBadge: "নতুন",

    specialties: {
      "Allergy and immunology": "অ্যালার্জি ও ইমিউনোলজি",
      "Anesthesiology": "অ্যানেসথেসিওলজি",
      "Dermatology": "ডার্মাটোলজি (চর্ম ও যৌন রোগ)",
      "Diagnostic radiology": "ডায়াগনস্টিক রেডিওলজি",
      "Emergency medicine": "ইমার্জেন্সি মেডিসিন",
      "Family medicine": "ফ্যামিলি মেডিসিন",
      "Internal medicine": "ইন্টারনাল মেডিসিন (মেডিসিন)",
      "Medical genetics": "মেডিকেল জেনেটিক্স",
      "Neurology": "নিউরোলজি (স্নায়ুরোগ)",
      "Nuclear medicine": "নিউক্লিয়ার মেডিসিন",
      "Obstetrics and gynecology": "স্ত্রী ও প্রসূতি রোগ (গাইনি)",
      "Ophthalmology": "অফথালমোলজি (চক্ষু রোগ)",
      "Pathology": "প্যাথলজি (রোগনির্ণয়)",
      "Pediatrics": "পেডিয়াট্রিক্স (শিশু রোগ)",
      "Physical medicine and rehabilitation": "ফিজিক্যাল মেডিসিন ও রিহ্যাবিলিটেশন",
      "Preventive medicine": "প্রিভেন্টিভ মেডিসিন",
      "Psychiatry": "সাইকিয়াট্রি (মানসিক রোগ)",
      "Radiation oncology": "রেডিয়েশন অনকোলজি",
      "Surgery": "সার্জারি (শল্যচিকিৎসা)",
      "Urology": "ইউরোলজি (মূত্ররোগ)",
      Cardiology: "হৃদরোগ বিশেষজ্ঞ",
      Medicine: "মেডিসিন",
      "General Surgery": "সাধারণ শল্যচিকিৎসা",
      "Gynecology & Obstetrics": "স্ত্রীরোগ ও প্রসূতিবিদ্যা",
      Orthopedics: "অর্থোপেডিকস",
    },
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
  rating: number;
  reviewsCount: number;
  planType: string | null;
  chamber: {
    id: string;
    nameEn: string | null;
    nameBn: string | null;
    addressEn: string | null;
    addressBn: string | null;
    firstVisitFee: number;
    followUpFee: number;
  } | null;
}


/** Generate avatar initials from a Doctor's localized name */
function getInitials(doc: Doctor, lang: "en" | "bn"): string {
  const name =
    lang === "bn"
      ? doc.fullNameBn || doc.fullNameEn
      : doc.fullNameEn || doc.fullNameBn;
  if (name && name.trim()) {
    const parts = name
      .replace(/^dr\.?\s*/i, "")
      .trim()
      .split(/\s+/);
    return parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("");
  }
  // Fallback: first letter of slug
  return doc.slug.charAt(0).toUpperCase();
}

/** Display name: prefer language-specific name, else derive from slug */
function displayName(doc: Doctor, lang: "en" | "bn"): string {
  const name =
    lang === "bn"
      ? doc.fullNameBn || doc.fullNameEn
      : doc.fullNameEn || doc.fullNameBn;
  if (name && name.trim()) return name;
  // Fallback slug → readable (legacy records)
  return doc.slug
    .replace(/-chd\d+$/i, "") // Remove CHD code suffix from slug
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}
/** Render star rating display (5-star scale) */
function StarRating({ rating, count }: { rating: number; count: number }) {
  const { lang } = useLang();
  const stars = Array.from({ length: 5 }, (_, i) => {
    const filled = i + 1 <= Math.floor(rating);
    const half = !filled && i < rating;
    return (
      <span
        key={i}
        className={`text-[10px] ${filled ? "text-amber-400" : half ? "text-amber-400/60" : "text-slate-700"}`}
      >
        ★
      </span>
    );
  });
  return (
    <span className="inline-flex items-center gap-0.5">
      {stars}
      {count > 0 && (
        <span className="ml-1 text-[9px] text-slate-600 font-semibold">
          {formatDigitsByLanguage(rating.toFixed(1), lang)} (
          {formatDigitsByLanguage(count, lang)})
        </span>
      )}
    </span>
  );
}
export default function PortalPage() {
  const { lang } = useLang();
  const t = translations[lang];

  const [activeTab] = useState<"search">("search");

  // Quick-Booking Drawer State
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [bookingChamberId, setBookingChamberId] = useState<string>("");
  const [bookingDateIndex, setBookingDateIndex] = useState<number>(0);
  const [bookingSlot, setBookingSlot] = useState<Date | null>(null);
  const [bookingVisitType, setBookingVisitType] = useState<string>("first_visit");
  const [bookingFamilyMember, setBookingFamilyMember] = useState<string>("myself");
  const [bookingChambers, setBookingChambers] = useState<any[]>([]);
  const [bookingBookedSlots, setBookingBookedSlots] = useState<string[]>([]);
  const [bookingFamilyMembersList, setBookingFamilyMembersList] = useState<any[]>([]);
  const [bookingLoading, setBookingLoading] = useState<boolean>(false);
  const [bookingSuccess, setBookingSuccess] = useState<boolean>(false);
  const [bookingSerialNumber, setBookingSerialNumber] = useState<number | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Profile Form States
  const [, setProfileNameEn] = useState("");
  const [, setProfileNameBn] = useState("");
  const [, setProfileAge] = useState("");
  const [, setProfileGender] = useState("Male");
  const [, setProfileAddressEn] = useState("");
  const [, setProfileAddressBn] = useState("");
  const [, setProfilePhone] = useState("");
  const [, setProfileEmail] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchDistrict, setSearchDistrict] = useState("");
  const [searchSpecialty, setSearchSpecialty] = useState("");
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  async function searchDoctors(query = searchQuery) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.append("query", query.trim());
      if (searchDistrict) params.append("district", searchDistrict);
      if (searchSpecialty) params.append("specialty", searchSpecialty);
      params.append("doctorType", "solo");

      const res = await fetch(`/api/portal/search?${params.toString()}`);
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      setDoctors(data.doctors);
    } catch {
      setError(
        lang === "en"
          ? "Failed to fetch doctors list."
          : "ডাক্তার তালিকা লোড করতে ব্যর্থ।",
      );
    } finally {
      setLoading(false);
    }
  }

  async function initiateQuickBooking(doc: Doctor) {
    setBookingDoctor(doc);
    setBookingChamberId("");
    setBookingDateIndex(0);
    setBookingSlot(null);
    setBookingVisitType("first_visit");
    setBookingFamilyMember("myself");
    setBookingChambers([]);
    setBookingBookedSlots([]);
    setBookingError(null);
    setBookingSuccess(false);

    try {
      const res = await fetch(`/api/portal/doctor/${doc.slug}`);
      if (!res.ok) throw new Error("Failed to load doctor setup");
      const data = await res.json();
      setBookingChambers(data.chambers || []);
      setBookingBookedSlots(data.bookedSlots || []);
      if (data.chambers?.length > 0) {
        setBookingChamberId(data.chambers[0].id);
      }

      // Load patient profile to get family members
      const profileRes = await fetch("/api/portal/profile");
      if (profileRes.ok) {
        const profileData = await profileRes.json();
        setBookingFamilyMembersList(profileData.profile?.family_members || []);
      }
    } catch {
      setBookingError(
        lang === "en"
          ? "Failed to initialize booking."
          : "বুকিং সেটআপ লোড করতে ব্যর্থ।",
      );
    }
  }

  async function handleQuickBookingSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!bookingSlot || !bookingDoctor || !bookingChamberId) return;
    setBookingError(null);
    setBookingLoading(true);

    try {
      const body: any = {
        doctorSlug: bookingDoctor.slug,
        chamberId: bookingChamberId,
        slotTime: bookingSlot.toISOString(),
        visitType: bookingVisitType,
      };

      if (bookingFamilyMember !== "myself") {
        body.family_member_id = bookingFamilyMember;
      }

      const res = await fetch("/api/portal/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error ||
            (lang === "en" ? "Failed to book slot." : "স্লট বুক করতে ব্যর্থ।")
        );
      }

      setBookingSerialNumber(data.appointment?.serial_number || data.serial_number || null);
      setBookingSuccess(true);
      setTimeout(() => {
        setBookingDoctor(null);
        setBookingSuccess(false);
        setBookingSerialNumber(null);
      }, 4000); // Increased time so patient can read the serial number
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ALREADY_BOOKED') {
        setBookingError(
          lang === 'en' 
            ? 'You have already booked a serial for this session.' 
            : 'আপনি এই সেশনের জন্য ইতিমধ্যে একটি সিরিয়াল নিয়েছেন।'
        );
      } else {
        setBookingError(
          msg || (lang === "en" ? "Failed to book slot." : "স্লট বুক করতে ব্যর্থ।")
        );
      }
    } finally {
      setBookingLoading(false);
    }
  }

  useEffect(() => {
    if (activeTab === "search") {
      const timer = setTimeout(() => {
        searchDoctors();
      }, 300);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, lang, searchQuery, searchDistrict, searchSpecialty]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchDoctors();
  };




  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          <Activity className="h-5 w-5 text-blue-500" />
          {t.title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-700 mt-1">{t.subtitle}</p>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-3.5 bg-red-950/40 border border-red-800/60 rounded-xl text-xs sm:text-sm text-red-400 flex items-start space-x-2">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 1. TAB: Search Doctors */}
      {activeTab === "search" && (
        <div className="flex flex-col md:flex-row gap-6 items-start">
          {/* Left Column: Search Form */}
          <div className="w-full md:w-[350px] lg:w-[400px] bg-slate-50 border border-slate-200 p-5 rounded-2xl md:sticky md:top-24 shrink-0">
            <h2 className="text-lg font-bold text-slate-900 mb-4">{t.tabSearch}</h2>
            <form onSubmit={handleSearchSubmit} className="space-y-4">
              
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{t.specialtyFilter}</label>
                <SpecialtyDropdown
                  value={searchSpecialty}
                  onChange={setSearchSpecialty}
                  placeholder={t.allSpecialties}
                  lang={lang}
                  specialties={t.specialties}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{t.districtFilter}</label>
                <DistrictDropdown
                  value={searchDistrict}
                  onChange={setSearchDistrict}
                  placeholder={t.allDistricts}
                  lang={lang}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">{lang === 'en' ? "Doctor's Name" : "ডাক্তারের নাম"}</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-600" />
                  <input
                    type="text"
                    placeholder={lang === 'en' ? "Enter doctor's name" : "ডাক্তারের নাম লিখুন"}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50/80 text-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500/50 transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                {t.searchBtn}
              </button>
            </form>
          </div>

          {/* Right Column: List of Doctors */}
          <div className="flex-1 w-full min-w-0">
            <h2 className="text-lg font-bold text-slate-900 mb-4 hidden md:block">
              {lang === 'en' ? 'Suggested Doctors' : 'পরামর্শকৃত ডাক্তারগণ'}
            </h2>
            
          {loading && doctors.length === 0 ? (
            <div className="space-y-4">
              {[...Array(2)].map((_, i) => (
                <div
                  key={i}
                  className="h-52 rounded-2xl bg-slate-50 border border-slate-200 animate-pulse animate-duration-500"
                />
              ))}
            </div>
          ) : doctors.length === 0 ? (
            <div className="py-16 text-center bg-white/10 rounded-2xl border border-slate-200">
              <Search className="h-8 w-8 text-slate-700 mx-auto mb-2" />
              <p className="text-xs sm:text-sm text-slate-700 font-medium">
                {t.noDoctor}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {doctors.map((doc) => {
                const name = displayName(doc, lang);
                const initials = getInitials(doc, lang);
                return (
                  <div
                    key={doc.userId}
                    className={`glass-card rounded-2xl border p-5 hover:border-slate-200/60 transition-all flex flex-col gap-4 relative overflow-hidden group ${
                      doc.planType === "gold" || doc.planType === "yearly_gold"
                        ? "border-amber-500/30 shadow-[0_0_24px_-8px_rgba(251,191,36,0.15)]"
                        : "border-slate-200"
                    }`}
                  >
                    <div
                      className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-[40px] pointer-events-none transition-colors ${
                        doc.planType === "gold" ||
                        doc.planType === "yearly_gold"
                          ? "bg-amber-500/8 group-hover:bg-amber-500/14"
                          : "bg-blue-500/5 group-hover:bg-blue-500/10"
                      }`}
                    />

                    {/* Top row: photo + info */}
                    <div className="flex items-start gap-4">
                      {doc.photoUrl ? (
                        <img
                          src={doc.photoUrl}
                          alt={name}
                          className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-slate-200 shadow-md"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-lg font-extrabold shrink-0 shadow-md shadow-blue-500/20">
                          {initials}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <h2 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight group-hover:text-blue-400 transition-colors">
                          {name}
                        </h2>
                        {doc.education && (
                          <p className="text-[10px] sm:text-xs text-slate-700 font-medium mt-0.5 line-clamp-1">
                            {doc.education}
                          </p>
                        )}
                        <p className="text-xs text-blue-400 font-semibold flex items-center gap-1 mt-1">
                          <Stethoscope className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {t.specialties[
                              doc.specialty as keyof typeof t.specialties
                            ] || doc.specialty}
                          </span>
                          {doc.experience && (
                            <span className="text-slate-600 font-normal">
                              • {formatDigitsByLanguage(doc.experience, lang)}{" "}
                              {t.experience}
                            </span>
                          )}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          {doc.planType &&
                            [
                              "solo_gold",
                              "gold",
                              "yearly_gold",
                            ].includes(doc.planType) && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-400 bg-amber-400/10 border border-amber-400/25 rounded-full px-2 py-0.5">
                                👑 Gold
                              </span>
                            )}
                          {doc.planType &&
                            [
                              "solo_basic",
                              "silver",
                              "yearly_silver",
                              "monthly",
                            ].includes(doc.planType) && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold text-slate-700 bg-slate-700/40 border border-slate-300/40 rounded-full px-2 py-0.5">
                                ✦ Silver
                              </span>
                            )}
                          {doc.bmdcVerified && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 rounded-full px-2 py-0.5">
                              <BadgeCheck className="h-3 w-3" />
                              {t.bmdcVerified}
                            </span>
                          )}
                          {doc.doctorCode && (
                            <span className="text-[9px] font-mono text-slate-600 bg-white border border-slate-200 rounded-full px-2 py-0.5">
                              {t.doctorId}:{" "}
                              {formatDigitsByLanguage(doc.doctorCode, lang)}
                            </span>
                          )}
                        </div>
                        {doc.reviewsCount > 0 && (
                          <div className="mt-1.5">
                            <StarRating
                              rating={doc.rating}
                              count={doc.reviewsCount}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Chamber info + fees */}
                    {doc.chamber && (
                      <div className="border-t border-slate-200 pt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                        <div className="min-w-0 space-y-0.5">
                          <p className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
                            <MapPin className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                            <span className="truncate">
                              {lang === "en"
                                ? doc.chamber.nameEn
                                : doc.chamber.nameBn}
                            </span>
                          </p>
                          <p className="text-[10px] text-slate-600 pl-4.5 truncate">
                            {lang === "en"
                              ? doc.chamber.addressEn
                              : doc.chamber.addressBn}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 bg-white/60 px-3 py-2 rounded-xl border border-slate-200">
                          <div className="text-center">
                            <span className="text-[9px] text-slate-600 font-bold block uppercase tracking-wider">
                              {t.firstVisit}
                            </span>
                            <span className="font-extrabold text-emerald-400 text-sm">
                              ৳
                              {formatDigitsByLanguage(
                                doc.chamber.firstVisitFee,
                                lang,
                              )}
                            </span>
                          </div>
                          <div className="h-6 w-px bg-slate-100" />
                          <div className="text-center">
                            <span className="text-[9px] text-slate-600 font-bold block uppercase tracking-wider">
                              {t.followUp}
                            </span>
                            <span className="font-extrabold text-slate-700 text-sm">
                              ৳
                              {formatDigitsByLanguage(
                                doc.chamber.followUpFee,
                                lang,
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      onClick={() => initiateQuickBooking(doc)}
                      className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-md shadow-blue-500/10 group/btn"
                    >
                      <span>{t.bookBtn}</span>
                      <ArrowRight className="h-3.5 w-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </div>
      )}

      {/* Quick Booking Side Drawer */}
      {bookingDoctor && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          {/* Click outside to close */}
          <div className="flex-1" onClick={() => setBookingDoctor(null)} />

          {/* Drawer Panel */}
          <div className="w-full max-w-md bg-white border-l border-slate-200 shadow-2xl h-full flex flex-col overflow-hidden relative">
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/80">
              <div className="flex items-center gap-2">
                <Stethoscope className="h-5 w-5 text-blue-600" />
                <h3 className="font-extrabold text-slate-900 text-base">
                  {t.quickBookTitle}
                </h3>
              </div>
              <button
                onClick={() => setBookingDoctor(null)}
                aria-label="Close booking modal"
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Error banner */}
            {bookingError && (
              <div className="mx-5 mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{bookingError}</span>
              </div>
            )}

            {/* Main content scroll area */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Doctor Quick Profile */}
              <div className="flex items-center gap-3 bg-blue-50/50 p-4 border border-blue-100/80 rounded-2xl">
                {bookingDoctor.photoUrl ? (
                  <img
                    src={bookingDoctor.photoUrl}
                    alt={displayName(bookingDoctor, lang)}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200 shadow-sm"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white text-base font-extrabold shrink-0 shadow-md shadow-blue-500/10">
                    {getInitials(bookingDoctor, lang)}
                  </div>
                )}
                <div>
                  <h4 className="font-extrabold text-slate-900 text-sm">
                    {displayName(bookingDoctor, lang)}
                  </h4>
                  <p className="text-xs text-blue-600 font-semibold">
                    {t.specialties[
                      bookingDoctor.specialty as keyof typeof t.specialties
                    ] || bookingDoctor.specialty}
                  </p>
                </div>
              </div>

              {/* Step 1: Chamber Location */}
              {bookingChambers.length > 0 && (
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    {t.selectChamber}
                  </label>
                  {bookingChambers.length === 1 ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700">
                      <p className="font-bold text-slate-900 flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-blue-500" />
                        {lang === "en"
                          ? bookingChambers[0].nameEn
                          : bookingChambers[0].nameBn}
                      </p>
                      <p className="text-[11px] text-slate-500 pl-5 mt-0.5">
                        {lang === "en"
                          ? bookingChambers[0].addressEn
                          : bookingChambers[0].addressBn}
                      </p>
                    </div>
                  ) : (
                    <select
                      value={bookingChamberId}
                      onChange={(e) => {
                        setBookingChamberId(e.target.value);
                        setBookingSlot(null);
                      }}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                    >
                      {bookingChambers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {lang === "en" ? c.nameEn : c.nameBn}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Step 2: Date Selector */}
              {bookingChambers.length > 0 && (
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    {t.selectDate}
                  </label>
                  <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-slate-200">
                    {Array.from({ length: 7 }).map((_, idx) => {
                      const dateObj = new Date();
                      dateObj.setDate(dateObj.getDate() + idx);

                      const isActive = bookingDateIndex === idx;
                      const dayName = dateObj.toLocaleDateString(
                        lang === "bn" ? "bn-BD" : "en-US",
                        { weekday: "short" }
                      );
                      const dateNum = dateObj.toLocaleDateString(
                        lang === "bn" ? "bn-BD" : "en-US",
                        { day: "numeric" }
                      );

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setBookingDateIndex(idx);
                            setBookingSlot(null);
                          }}
                          className={`flex-col items-center justify-center min-w-[54px] py-2 px-1 rounded-xl border transition-all flex ${
                            isActive
                              ? "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/20"
                              : "bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300"
                          }`}
                        >
                          <span className="text-[9px] font-bold uppercase tracking-wider">
                            {dayName}
                          </span>
                          <span className="text-sm font-extrabold mt-0.5">
                            {dateNum}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step 3: Slots Grid */}
              {bookingChamberId && (
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    {lang === 'en' ? 'Available Session' : 'বর্তমান সেশন'}
                  </label>
                  {(() => {
                    const formatTimeToHHMM = (val: any): string => {
                      if (!val) return "";
                      if (typeof val === "string") {
                        if (val.includes("T")) {
                          const d = new Date(val);
                          if (!isNaN(d.getTime())) {
                            const h = d.getUTCHours().toString().padStart(2, "0");
                            const m = d.getUTCMinutes().toString().padStart(2, "0");
                            return `${h}:${m}`;
                          }
                        }
                        const match12 = val.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
                        if (match12) {
                          let h = parseInt(match12[1], 10);
                          const m = match12[2];
                          const period = match12[3].toUpperCase();
                          if (period === "PM" && h < 12) h += 12;
                          if (period === "AM" && h === 12) h = 0;
                          return `${h.toString().padStart(2, "0")}:${m}`;
                        }
                        if (/^\d{1,2}:\d{2}$/.test(val.trim())) {
                          const parts = val.trim().split(":");
                          return `${parts[0].padStart(2, "0")}:${parts[1]}`;
                        }
                      }
                      if (val instanceof Date && !isNaN(val.getTime())) {
                        const h = val.getUTCHours().toString().padStart(2, "0");
                        const m = val.getUTCMinutes().toString().padStart(2, "0");
                        return `${h}:${m}`;
                      }
                      return "";
                    };

                    const chamber = bookingChambers.find(
                      (c) => c.id === bookingChamberId
                    );
                    if (!chamber) return null;

                    const targetDate = new Date();
                    targetDate.setDate(
                      targetDate.getDate() + bookingDateIndex
                    );

                    const dayOfWeek = targetDate.getDay();

                    const schedule = chamber.schedules?.find(
                      (s: any) => s.day === dayOfWeek
                    );
                    
                    if (!schedule || !schedule.startTime || !schedule.endTime) {
                      return (
                        <p className="text-xs text-slate-500 italic py-3 text-center border border-dashed border-slate-200 rounded-xl">
                          {t.slotUnavailable}
                        </p>
                      );
                    }

                    const startTimeStr = formatTimeToHHMM(schedule.startTime);
                    const endTimeStr = formatTimeToHHMM(schedule.endTime);

                    const [startHour, startMin] = startTimeStr.split(":").map(Number);
                    const [endHour, endMin] = endTimeStr.split(":").map(Number);

                    if (isNaN(startHour) || isNaN(endHour)) return null;

                    const start = new Date(
                      targetDate.getFullYear(),
                      targetDate.getMonth(),
                      targetDate.getDate(),
                      startHour,
                      startMin || 0,
                      0
                    );
                    const end = new Date(
                      targetDate.getFullYear(),
                      targetDate.getMonth(),
                      targetDate.getDate(),
                      endHour,
                      endMin || 0,
                      0
                    );

                    // Check if session has already ended for today
                    if (bookingDateIndex === 0 && new Date() > end) {
                      return (
                        <p className="text-xs text-slate-500 italic py-3 text-center border border-dashed border-slate-200 rounded-xl">
                          {t.slotUnavailable}
                        </p>
                      );
                    }

                    const startTimeFormat = formatDigitsByLanguage(
                      start.toLocaleTimeString(lang === "bn" ? "bn-BD" : "en-US", { hour: "2-digit", minute: "2-digit", hour12: true }),
                      lang
                    );
                    
                    const endTimeFormat = formatDigitsByLanguage(
                      end.toLocaleTimeString(lang === "bn" ? "bn-BD" : "en-US", { hour: "2-digit", minute: "2-digit", hour12: true }),
                      lang
                    );

                    // For the backend, we just send midnight UTC of the target date
                    const sessionDate = new Date(Date.UTC(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()));
                    const isSelected = bookingSlot && bookingSlot.getTime() === sessionDate.getTime();

                    return (
                      <button
                        type="button"
                        onClick={() => setBookingSlot(sessionDate)}
                        className={`w-full py-4 px-4 rounded-xl border text-center transition-all ${
                          isSelected
                            ? "bg-emerald-50 border-emerald-500 text-emerald-700 shadow-sm shadow-emerald-500/10"
                            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-blue-300"
                        }`}
                      >
                        <div className="flex flex-col items-center gap-1.5">
                          <span className={`text-[11px] font-extrabold uppercase tracking-widest ${isSelected ? 'text-emerald-600' : 'text-slate-500'}`}>
                            {lang === 'en' ? 'Chamber Session' : 'চেম্বার সেশন'}
                          </span>
                          <div className="flex items-center gap-2">
                            <Clock className={`h-4 w-4 ${isSelected ? 'text-emerald-500' : 'text-blue-500'}`} />
                            <span className="text-sm font-black">
                              {startTimeFormat} - {endTimeFormat}
                            </span>
                          </div>
                          <span className={`text-[10px] font-medium ${isSelected ? 'text-emerald-600/80' : 'text-slate-500'}`}>
                            {lang === 'en' ? 'Click to select this session' : 'এই সেশনের সিরিয়াল নিতে ক্লিক করুন'}
                          </span>
                        </div>
                      </button>
                    );
                  })()}
                </div>
              )}

              {/* Step 4: Patient Details */}
              {bookingSlot && (
                <div className="space-y-2.5 border-t border-slate-100 pt-4">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    {t.patientDetails}
                  </label>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setBookingFamilyMember("myself")}
                      className={`w-full text-left p-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-between ${
                        bookingFamilyMember === "myself"
                          ? "bg-blue-50 border-blue-500 text-blue-700"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span>{t.bookMyself}</span>
                      <User className="h-4 w-4 shrink-0" />
                    </button>

                    {bookingFamilyMembersList.map((member) => (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => setBookingFamilyMember(member.id)}
                        className={`w-full text-left p-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-between ${
                          bookingFamilyMember === member.id
                            ? "bg-blue-50 border-blue-500 text-blue-700"
                            : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span>
                          {member.name} (
                          {lang === "bn" && member.relationship_bn
                            ? member.relationship_bn
                            : member.relationship}
                          )
                        </span>
                        <Users className="h-4 w-4 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 5: Visit Type */}
              {bookingSlot && (
                <div className="space-y-2.5 border-t border-slate-100 pt-4">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    {lang === 'en' ? 'Visit Type' : 'ভিজিটের ধরন'}
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setBookingVisitType("first_visit")}
                      className={`flex-1 text-center p-3 rounded-xl border text-xs font-bold transition-all ${
                        bookingVisitType === "first_visit"
                          ? "bg-blue-50 border-blue-500 text-blue-700 shadow-sm"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span className="block">{lang === 'en' ? 'First Visit' : 'নতুন রোগী'}</span>
                      {bookingDoctor?.chamber && (
                        <span className="text-[10px] font-medium opacity-80 mt-0.5 block">
                          ৳{formatDigitsByLanguage(bookingDoctor.chamber.firstVisitFee, lang)}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setBookingVisitType("follow_up")}
                      className={`flex-1 text-center p-3 rounded-xl border text-xs font-bold transition-all ${
                        bookingVisitType === "follow_up"
                          ? "bg-blue-50 border-blue-500 text-blue-700 shadow-sm"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span className="block">{lang === 'en' ? 'Follow-up' : 'পুরাতন রোগী'}</span>
                      {bookingDoctor?.chamber && (
                        <span className="text-[10px] font-medium opacity-80 mt-0.5 block">
                          ৳{formatDigitsByLanguage(bookingDoctor.chamber.followUpFee, lang)}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Drawer Footer */}
            {bookingSlot && (
              <div className="p-5 border-t border-slate-100 bg-white">
                <button
                  type="button"
                  onClick={handleQuickBookingSubmit}
                  disabled={bookingLoading}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white font-extrabold text-xs py-3 rounded-xl transition-all shadow-lg shadow-blue-500/20"
                >
                  {bookingLoading ? (
                    <RefreshCw className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <>
                      <span>{t.confirmBookingBtn}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Success Overlay Screen */}
            {bookingSuccess && (
              <div className="absolute inset-0 bg-white z-50 flex flex-col items-center justify-center p-6 text-center">
                <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-4">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600 animate-pulse" />
                </div>
                <h3 className="font-extrabold text-slate-900 text-lg mb-1">
                  {t.bookingSuccessful}
                </h3>
                {bookingSerialNumber !== null && (
                  <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <p className="text-xs text-emerald-700 font-bold uppercase tracking-wider mb-1">
                      {lang === 'en' ? 'Your Token' : 'আপনার সিরিয়াল'}
                    </p>
                    <p className="text-4xl font-black text-emerald-600">
                      #{formatDigitsByLanguage(bookingSerialNumber, lang)}
                    </p>
                  </div>
                )}
                <p className="text-xs text-slate-500 mt-6 animate-pulse">
                  {lang === 'en' ? 'Closing automatically...' : 'স্বয়ংক্রিয়ভাবে বন্ধ হচ্ছে...'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
