'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  Calendar, 
  Clock, 
  Activity, 
  Pill, 
  FileText, 
  AlertCircle,
  User,
  ChevronDown,
  ChevronUp,
  Stethoscope,
  Printer
} from 'lucide-react';
import { useLang } from '@/context/LanguageContext';

export default function PatientHistoryPage() {
  const params = useParams();
  const router = useRouter();
  const { lang } = useLang();
  
  const [patient, setPatient] = useState<any>(null);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // State for expanded prescription cards
  const [expandedAppts, setExpandedAppts] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedAppts(prev => ({ ...prev, [id]: !prev[id] }));
  };

  useEffect(() => {
    async function fetchHistory() {
      try {
        const res = await fetch(`/api/dashboard/patients/${params.patient_id}/history`);
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.error || 'Failed to fetch history');
        
        setPatient(data.patient);
        setAppointments(data.appointments);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    
    if (params.patient_id) {
      fetchHistory();
    }
  }, [params.patient_id]);

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500" />
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl flex items-center gap-3">
        <AlertCircle className="h-5 w-5" />
        <p>{error || 'Patient not found'}</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => router.back()}
            className="p-2 bg-slate-100/50 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200/50"
          >
            <ArrowLeft className="h-5 w-5 text-slate-700" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <User className="h-6 w-6 text-purple-400" />
              {lang === 'en' ? patient.name_en : patient.name_bn || patient.name_en}
            </h1>
            <p className="text-sm text-slate-700 mt-1">
              {patient.age ? `${patient.age} years` : 'Age unknown'} • {patient.gender || 'Gender not specified'}
            </p>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="space-y-6">
        {appointments.length === 0 ? (
          <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-200">
            <FileText className="h-12 w-12 text-slate-700 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-700">No Visit History</h3>
            <p className="text-slate-600">This patient has no past appointments recorded.</p>
          </div>
        ) : (
          appointments.map((appt) => {
            const isExpanded = expandedAppts[appt.id];
            const hasPrescription = !!appt.prescription;
            const date = new Date(appt.slot_time);
            
            return (
              <div key={appt.id} className="bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden transition-all hover:border-purple-500/30">
                {/* Appointment Header */}
                <div 
                  className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${hasPrescription ? 'cursor-pointer hover:bg-slate-100/30' : ''}`}
                  onClick={() => hasPrescription && toggleExpand(appt.id)}
                >
                  <div className="flex items-start gap-4">
                    <div className="bg-purple-500/10 p-3 rounded-xl border border-purple-500/20 text-purple-400">
                      <Calendar className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#1E293B]">
                        {date.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </h3>
                      <div className="flex items-center gap-3 mt-1.5 text-sm text-slate-700">
                        <span className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          {date.toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Stethoscope className="h-3.5 w-3.5" />
                          {lang === 'en' ? appt.doctor?.full_name_en : appt.doctor?.full_name_bn || appt.doctor?.full_name_en}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {hasPrescription ? (
                      <span className="px-3 py-1 bg-green-500/10 text-green-400 border border-green-500/20 rounded-lg text-xs font-medium">
                        Prescription Issued
                      </span>
                    ) : (
                      <span className="px-3 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-medium">
                        No Prescription
                      </span>
                    )}
                    
                    {hasPrescription && (
                      <div className="text-slate-600">
                        {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                      </div>
                    )}
                  </div>
                </div>

                {/* Prescription Details (Expanded) */}
                {hasPrescription && isExpanded && (
                  <div className="border-t border-slate-200 bg-white/80 p-5">
                    
                    <div className="flex justify-end mb-4">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/dashboard/prescriptions/${appt.id}/print`);
                        }}
                        className="flex items-center gap-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-medium transition-colors"
                      >
                        <Printer className="h-4 w-4" />
                        Print Prescription
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      
                      {/* Left Column: Diagnoses & Tests */}
                      <div className="space-y-6">
                        {/* Complaints */}
                        {appt.prescription.complaints && appt.prescription.complaints.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                              <AlertCircle className="h-4 w-4" /> Chief Complaints
                            </h4>
                            <ul className="list-disc list-inside text-sm text-slate-700 space-y-1">
                              {appt.prescription.complaints.map((c: any) => (
                                <li key={c.id}>
                                  {lang === 'en' ? c.name_en : c.name_bn || c.name_en}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Diagnoses */}
                        {appt.prescription.diagnoses && appt.prescription.diagnoses.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                              <Activity className="h-4 w-4" /> Diagnoses
                            </h4>
                            <ul className="list-disc list-inside text-sm text-slate-700 space-y-1">
                              {appt.prescription.diagnoses.map((d: any) => (
                                <li key={d.id}>
                                  {lang === 'en' ? d.name_en : d.name_bn || d.name_en}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Investigations */}
                        {appt.prescription.investigations && appt.prescription.investigations.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                              <FileText className="h-4 w-4" /> Investigations
                            </h4>
                            <ul className="list-disc list-inside text-sm text-slate-700 space-y-1">
                              {appt.prescription.investigations.map((i: any) => (
                                <li key={i.id}>
                                  {lang === 'en' ? i.name_en : i.name_bn || i.name_en}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      {/* Right Column: Medicines */}
                      {appt.prescription.items && appt.prescription.items.length > 0 && (
                        <div className="bg-slate-100/30 rounded-xl p-4 border border-slate-200/50">
                          <h4 className="text-sm font-medium text-slate-700 mb-3 flex items-center gap-2">
                            <Pill className="h-4 w-4" /> Medicines
                          </h4>
                          <div className="space-y-3">
                            {appt.prescription.items.map((item: any) => (
                              <div key={item.id} className="text-sm">
                                <div className="font-medium text-[#1E293B]">
                                  {item.medicine_name} {item.medicine?.strength && <span className="text-slate-600 font-normal">{item.medicine.strength}</span>}
                                </div>
                                <div className="text-slate-700 mt-0.5">
                                  {item.dosage} • {item.duration} {item.duration_type}
                                  {item.instructions && <span className="text-slate-600 block text-xs mt-0.5">{item.instructions}</span>}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Advice */}
                    {appt.prescription.advices && appt.prescription.advices.length > 0 && (
                      <div className="mt-6 pt-4 border-t border-slate-200">
                        <h4 className="text-sm font-medium text-slate-700 mb-2">Advice</h4>
                        <ul className="list-disc list-inside text-sm text-slate-700 space-y-1">
                          {appt.prescription.advices.map((a: any) => (
                            <li key={a.id}>
                              {lang === 'en' ? a.text_en : a.text_bn || a.text_en}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
