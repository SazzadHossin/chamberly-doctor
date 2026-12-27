'use client';

import { useState, useEffect } from 'react';
import { useLang } from '@/context/LanguageContext';
import { Users, Plus, Trash2, Mail, Phone, Lock, Shield, Check, X, Edit, Power, PowerOff } from 'lucide-react';

interface Permission {
  can_manage_doctors: boolean;
  can_manage_billing: boolean;
  can_view_tickets: boolean;
  can_view_medicines: boolean;
  can_view_diagnoses: boolean;
  can_view_investigations: boolean;
  can_view_complaints: boolean;
  can_view_patients: boolean;
}

interface Staff {
  id: string;
  fullName: string;
  email: string | null;
  mobile: string;
  isActive: boolean;
  createdAt: string;
  permissions: Permission;
}

export default function StaffManagementPage() {
  const { lang } = useLang();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  
  // Form State
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    permissions: {
      can_manage_doctors: false,
      can_manage_billing: false,
      can_view_tickets: false,
      can_view_medicines: false,
      can_view_diagnoses: false,
      can_view_investigations: false,
      can_view_complaints: false,
      can_view_patients: false,
    },
    isActive: true
  });

  const fetchStaff = async () => {
    try {
      const res = await fetch('/api/admin/staff');
      if (res.ok) {
        const data = await res.json();
        setStaff(data.staff || []);
      }
    } catch (err) {
      console.error('Failed to fetch staff:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const isEdit = !!editingStaffId;
      const url = isEdit ? `/api/admin/staff/${editingStaffId}` : '/api/admin/staff';
      const method = isEdit ? 'PATCH' : 'POST';
      
      const payload = isEdit 
        ? { 
            can_approve_doctors: formData.permissions.can_manage_doctors,
            can_view_tickets: formData.permissions.can_view_tickets,
            can_manage_billing: formData.permissions.can_manage_billing,
            can_view_medicines: formData.permissions.can_view_medicines,
            can_view_diagnoses: formData.permissions.can_view_diagnoses,
            can_view_investigations: formData.permissions.can_view_investigations,
            can_view_complaints: formData.permissions.can_view_complaints,
            can_view_patients: formData.permissions.can_view_patients,
            is_active: formData.isActive
          } 
        : formData;

      const res = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        handleCloseModal();
        fetchStaff();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to save staff');
      }
    } catch (err) {
      console.error(err);
      alert('An error occurred');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (s: Staff) => {
    setFormData({
      fullName: s.fullName,
      email: s.email || '',
      mobile: s.mobile,
      password: '',
      permissions: s.permissions,
      isActive: s.isActive
    });
    setEditingStaffId(s.id);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingStaffId(null);
    setFormData({
      fullName: '', email: '', mobile: '', password: '',
      permissions: { 
        can_manage_doctors: false, 
        can_manage_billing: false, 
        can_view_tickets: false,
        can_view_medicines: false,
        can_view_diagnoses: false,
        can_view_investigations: false,
        can_view_complaints: false,
        can_view_patients: false,
      },
      isActive: true
    });
  };

  const handleDelete = async (id: string, isActive: boolean) => {
    const action = isActive ? 'suspend' : 'activate';
    if (!confirm(`Are you sure you want to ${action} this staff member?`)) return;
    try {
      // Using PATCH to toggle is_active instead of full delete
      const res = await fetch(`/api/admin/staff/${id}`, { 
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !isActive })
      });
      if (res.ok) {
        fetchStaff();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Shield className="h-6 w-6 text-purple-600" />
            Support Staff Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage admin dashboard access and permissions for support staff
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-medium transition-colors shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Add Staff
        </button>
      </div>

      {/* Staff List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
              <tr>
                <th className="px-6 py-4">Name</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4">Permissions</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-slate-500">
                    Loading staff...
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center">
                      <Users className="h-10 w-10 text-slate-300 mb-3" />
                      <p>No support staff found</p>
                    </div>
                  </td>
                </tr>
              ) : (
                staff.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className={`font-medium ${s.isActive ? 'text-slate-900' : 'text-slate-400 line-through'}`}>{s.fullName}</div>
                        {!s.isActive && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-600 border border-red-100">
                            Suspended
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">Added: {new Date(s.createdAt).toLocaleDateString()}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1 text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5" /> {s.mobile}
                        </div>
                        {s.email && (
                          <div className="flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5" /> {s.email}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-2">
                        {s.permissions.can_manage_doctors && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                            Manage Doctors
                          </span>
                        )}
                        {s.permissions.can_manage_billing && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-green-50 text-green-700 border border-green-200">
                            Billing & Subscriptions
                          </span>
                        )}
                        {s.permissions.can_view_tickets && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                            Support Tickets
                          </span>
                        )}
                        {s.permissions.can_view_medicines && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Medicines
                          </span>
                        )}
                        {s.permissions.can_view_diagnoses && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                            Diagnoses
                          </span>
                        )}
                        {s.permissions.can_view_investigations && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-cyan-50 text-cyan-700 border border-cyan-200">
                            Investigations
                          </span>
                        )}
                        {s.permissions.can_view_complaints && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200">
                            Complaints
                          </span>
                        )}
                        {s.permissions.can_view_patients && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-teal-50 text-teal-700 border border-teal-200">
                            Patients
                          </span>
                        )}
                        {!s.permissions.can_manage_doctors && !s.permissions.can_manage_billing && !s.permissions.can_view_tickets && !s.permissions.can_view_medicines && !s.permissions.can_view_diagnoses && !s.permissions.can_view_investigations && !s.permissions.can_view_complaints && !s.permissions.can_view_patients && (
                          <span className="text-slate-400 text-xs italic">No special permissions</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleEdit(s)}
                          className="p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 rounded-lg transition-colors"
                          title="Edit Permissions"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(s.id, s.isActive)}
                          className={`p-2 rounded-lg transition-colors ${
                            s.isActive 
                              ? 'text-amber-500 hover:bg-amber-50 hover:text-amber-600' 
                              : 'text-emerald-500 hover:bg-emerald-50 hover:text-emerald-600'
                          }`}
                          title={s.isActive ? "Suspend Staff" : "Reactivate Staff"}
                        >
                          {s.isActive ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <h2 className="text-lg font-semibold text-slate-900">{editingStaffId ? 'Edit Staff Permissions' : 'Add Support Staff'}</h2>
              <button onClick={handleCloseModal} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg">
                <X className="h-4 w-4" />
              </button>
            </div>
            
            <div className="overflow-y-auto p-6">
              <form id="add-staff-form" onSubmit={handleAddStaff} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={e => setFormData({...formData, fullName: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                    placeholder="e.g. John Doe"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingStaffId}
                    value={formData.mobile}
                    onChange={e => setFormData({...formData, mobile: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 disabled:bg-slate-50 disabled:text-slate-500"
                    placeholder="e.g. 01712345678"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={e => setFormData({...formData, email: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                    placeholder="john@example.com"
                  />
                </div>

                {!editingStaffId && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                    <input
                      type="text"
                      required
                      minLength={6}
                      value={formData.password}
                      onChange={e => setFormData({...formData, password: e.target.value})}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                      placeholder="Temporary password"
                    />
                  </div>
                )}

                <div className="pt-2">
                  <label className="block text-sm font-medium text-slate-900 mb-3 border-b border-slate-100 pb-2">Access Permissions</label>
                  <div className="space-y-3">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.permissions.can_manage_doctors}
                        onChange={e => setFormData({
                          ...formData, 
                          permissions: {...formData.permissions, can_manage_doctors: e.target.checked}
                        })}
                        className="w-4 h-4 text-purple-600 border-slate-300 rounded focus:ring-purple-600"
                      />
                      <span className="text-sm text-slate-700">Can Manage Doctors (Approve/Reject)</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.permissions.can_manage_billing}
                        onChange={e => setFormData({
                          ...formData, 
                          permissions: {...formData.permissions, can_manage_billing: e.target.checked}
                        })}
                        className="w-4 h-4 text-purple-600 border-slate-300 rounded focus:ring-purple-600"
                      />
                      <span className="text-sm text-slate-700">Can Manage Billing & Subscriptions</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.permissions.can_view_tickets}
                        onChange={e => setFormData({
                          ...formData, 
                          permissions: {...formData.permissions, can_view_tickets: e.target.checked}
                        })}
                        className="w-4 h-4 text-purple-600 border-slate-300 rounded focus:ring-purple-600"
                      />
                      <span className="text-sm text-slate-700">Can View & Reply Support Tickets</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.permissions.can_view_medicines}
                        onChange={e => setFormData({
                          ...formData, 
                          permissions: {...formData.permissions, can_view_medicines: e.target.checked}
                        })}
                        className="w-4 h-4 text-purple-600 border-slate-300 rounded focus:ring-purple-600"
                      />
                      <span className="text-sm text-slate-700">Can Manage Medicines</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.permissions.can_view_diagnoses}
                        onChange={e => setFormData({
                          ...formData, 
                          permissions: {...formData.permissions, can_view_diagnoses: e.target.checked}
                        })}
                        className="w-4 h-4 text-purple-600 border-slate-300 rounded focus:ring-purple-600"
                      />
                      <span className="text-sm text-slate-700">Can Manage Diagnoses</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.permissions.can_view_investigations}
                        onChange={e => setFormData({
                          ...formData, 
                          permissions: {...formData.permissions, can_view_investigations: e.target.checked}
                        })}
                        className="w-4 h-4 text-purple-600 border-slate-300 rounded focus:ring-purple-600"
                      />
                      <span className="text-sm text-slate-700">Can Manage Investigations</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.permissions.can_view_complaints}
                        onChange={e => setFormData({
                          ...formData, 
                          permissions: {...formData.permissions, can_view_complaints: e.target.checked}
                        })}
                        className="w-4 h-4 text-purple-600 border-slate-300 rounded focus:ring-purple-600"
                      />
                      <span className="text-sm text-slate-700">Can Manage Complaints</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.permissions.can_view_patients}
                        onChange={e => setFormData({
                          ...formData, 
                          permissions: {...formData.permissions, can_view_patients: e.target.checked}
                        })}
                        className="w-4 h-4 text-purple-600 border-slate-300 rounded focus:ring-purple-600"
                      />
                      <span className="text-sm text-slate-700">Can Manage Patients (coming soon)</span>
                    </label>
                  </div>
                </div>

                {editingStaffId && (
                  <div className="pt-2">
                    <label className="flex items-center gap-3 cursor-pointer p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <input
                        type="checkbox"
                        checked={formData.isActive}
                        onChange={e => setFormData({ ...formData, isActive: e.target.checked })}
                        className="w-4 h-4 text-purple-600 border-slate-300 rounded focus:ring-purple-600"
                      />
                      <div>
                        <span className="text-sm font-medium text-slate-900 block">Account Active</span>
                        <span className="text-xs text-slate-500">Uncheck to suspend this staff member from logging in</span>
                      </div>
                    </label>
                  </div>
                )}
              </form>
            </div>
            
            <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3 bg-slate-50 sticky bottom-0 z-10">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/50 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="add-staff-form"
                disabled={submitting}
                className="px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors shadow-sm"
              >
                {submitting ? 'Saving...' : editingStaffId ? 'Save Changes' : 'Create Staff'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
