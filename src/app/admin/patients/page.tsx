'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useLang } from '@/context/LanguageContext';
import { Users, Search, ChevronLeft, ChevronRight, Phone, Calendar } from 'lucide-react';
import debounce from 'lodash/debounce';
import { formatDigitsByLanguage } from '@/lib/name-helper';

interface Patient {
  id: string;
  full_name: string;
  mobile: string;
  gender: string;
  blood_group: string | null;
  created_at: string;
  user_id: string | null;
  is_walk_in: boolean;
}

interface Metadata {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export default function PatientsDirectoryPage() {
  const { lang } = useLang();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [metadata, setMetadata] = useState<Metadata>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false
  });

  const fetchPatients = useCallback(async (page: number, search: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/patients?page=${page}&limit=20&search=${encodeURIComponent(search)}`);
      if (res.ok) {
        const data = await res.json();
        setPatients(data.patients || []);
        setMetadata((prev) => data.metadata || prev);
      }
    } catch (err) {
      console.error('Failed to fetch patients:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const debouncedFetch = useMemo(
    () =>
      debounce((search: string) => {
        fetchPatients(1, search);
      }, 500),
    [fetchPatients]
  );

  useEffect(() => {
    fetchPatients(metadata.page, searchTerm);
    // Cleanup debounce on unmount
    return () => {
      debouncedFetch.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metadata.page]); // Only refetch when page changes, search is handled by debounce

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchTerm(value);
    debouncedFetch(value);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-6 w-6 text-purple-600" />
            Global Patient Directory
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Browse and search through {metadata.total.toLocaleString()} patients across the platform
          </p>
        </div>
        
        <div className="relative w-full sm:w-72 shrink-0">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={handleSearchChange}
            placeholder="Search by name or mobile..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 text-sm shadow-sm"
          />
        </div>
      </div>

      {/* Patient List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium sticky top-0 z-10">
              <tr>
                <th className="px-6 py-4">Patient Name</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4">Demographics</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4 text-right">Registration Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    <div className="flex justify-center items-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600"></div>
                      Loading patients...
                    </div>
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center">
                      <Users className="h-10 w-10 text-slate-300 mb-3" />
                      <p>No patients found matching your search</p>
                    </div>
                  </td>
                </tr>
              ) : (
                patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-900">{p.full_name}</div>
                      <div className="text-xs text-slate-400 mt-0.5 font-mono">{p.id.substring(0, 8)}...</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Phone className="h-3.5 w-3.5" /> 
                        {p.mobile}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span className="capitalize text-slate-700">{p.gender}</span>
                        {p.blood_group && (
                          <>
                            <span className="text-slate-300">•</span>
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-600 border border-red-100">
                              {p.blood_group}
                            </span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {p.user_id ? (
                        <span className="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-medium bg-purple-50 text-purple-700 border border-purple-200">
                          App User
                        </span>
                      ) : p.is_walk_in ? (
                        <span className="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                          Walk-in
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-1 rounded-md text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                          Family Member
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5 text-slate-500">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(p.created_at).toLocaleDateString()}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="px-6 py-4 border-t border-slate-200 bg-white flex flex-col sm:flex-row items-center justify-between shrink-0 gap-4">
          <div className="text-sm text-slate-500 text-center sm:text-left">
            {lang === 'bn' ? (
              <>
                মোট <span className="font-medium text-slate-900">{formatDigitsByLanguage(metadata.total.toString(), lang)}</span> জনের মধ্যে <span className="font-medium text-slate-900">{formatDigitsByLanguage(((metadata.page - 1) * metadata.limit + (patients.length > 0 ? 1 : 0)).toString(), lang)}</span> থেকে <span className="font-medium text-slate-900">{formatDigitsByLanguage(((metadata.page - 1) * metadata.limit + patients.length).toString(), lang)}</span> দেখানো হচ্ছে
              </>
            ) : (
              <>
                Showing <span className="font-medium text-slate-900">{(metadata.page - 1) * metadata.limit + (patients.length > 0 ? 1 : 0)}</span> to <span className="font-medium text-slate-900">{(metadata.page - 1) * metadata.limit + patients.length}</span> of <span className="font-medium text-slate-900">{metadata.total.toLocaleString()}</span> entries
              </>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMetadata({...metadata, page: metadata.page - 1})}
              disabled={!metadata.hasPrevPage || loading}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-sm font-medium text-slate-700 min-w-[4rem] text-center">
              Page {metadata.page}
            </div>
            <button
              onClick={() => setMetadata({...metadata, page: metadata.page + 1})}
              disabled={!metadata.hasNextPage || loading}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
