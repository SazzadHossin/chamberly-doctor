'use client';

import React, { useEffect, useState } from 'react';
import { Bell, ShieldCheck, Inbox } from 'lucide-react';
import Link from 'next/link';

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAllNotifications() {
      try {
        const res = await fetch('/api/admin/notifications?limit=50');
        if (res.ok) {
          const data = await res.json();
          setNotifications(data.notifications || []);
        }
      } catch (err) {
        console.error('Failed to fetch notifications:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchAllNotifications();
  }, []);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <Bell className="h-6 w-6 text-purple-500" />
            Admin Notifications
          </h1>
          <p className="text-sm text-slate-600 mt-1">Review pending requests and support tickets.</p>
        </div>
      </div>

      {/* Notifications List */}
      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm">
        {loading ? (
          <div className="p-10 flex justify-center">
            <div className="animate-spin h-8 w-8 border-4 border-purple-500 border-t-transparent rounded-full" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center">
            <div className="h-16 w-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <Inbox className="h-8 w-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-800">All caught up!</h3>
            <p className="text-sm text-slate-500 mt-1">There are no actionable notifications at the moment.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((log) => (
              <Link
                href={log.link}
                key={log.id}
                className="block p-5 sm:px-6 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-start gap-4">
                  {log.type === 'doctor_pending' ? (
                    <div className="mt-1 h-3 w-3 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
                  ) : (
                    <div className="mt-1 h-3 w-3 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                  )}
                  <div className="flex-1">
                    <h4 className="text-sm font-bold text-slate-900">{log.title}</h4>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">{log.message}</p>
                    <p className="text-[10px] sm:text-xs text-slate-400 mt-2 font-medium">
                      {new Date(log.timestamp).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div className="hidden sm:block">
                    <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-purple-50 text-purple-600 text-xs font-bold">
                      View details &rarr;
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
