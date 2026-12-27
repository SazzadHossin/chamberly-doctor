'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, X, CheckCheck, Clock } from 'lucide-react';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string; // matches Prisma Notification.message field
  read_status: boolean;
  created_at: string;
}

interface NotificationBellProps {
  /** API endpoint to fetch notifications from */
  endpoint: string;
  /** Position of the dropdown */
  align?: 'left' | 'right';
  /** Dropdown placement relative to the button */
  placement?: 'top' | 'bottom';
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function getTypeIcon(type: string) {
  const icons: Record<string, string> = {
    appointment_cancelled: '❌',
    appointment_rescheduled: '🔄',
    your_turn_now: '🚨',
    your_turn_next: '⏰',
    payment_received: '💳',
    system: 'ℹ️',
  };
  return icons[type] ?? '🔔';
}

export function NotificationBell({ endpoint, align = 'right', placement = 'bottom' }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch(endpoint);
      if (!res.ok) return;
      const data = await res.json();
      
      const loadedNotifs = data.notifications ?? [];
      let readIds: string[] = [];
      try {
        readIds = JSON.parse(localStorage.getItem('chamberly_read_notifs') || '[]');
      } catch (e) {}

      const updatedNotifs = loadedNotifs.map((n: Notification) => ({
        ...n,
        read_status: n.read_status || readIds.includes(n.id)
      }));

      setNotifications(updatedNotifs);
      setUnreadCount(updatedNotifs.filter((n: Notification) => !n.read_status).length);
    } catch {
      // silently fail — user still gets the icon
    }
  }, [endpoint]);

  // Poll every 30 seconds
  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Fetch when opening dropdown
  useEffect(() => {
    if (open) {
      setLoading(true);
      fetchNotifications().finally(() => setLoading(false));
    }
  }, [open, fetchNotifications]);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  async function markAsRead(id: string) {
    try {
      await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: id }),
      });
      
      let readIds: string[] = [];
      try {
        readIds = JSON.parse(localStorage.getItem('chamberly_read_notifs') || '[]');
      } catch (e) {}
      readIds.push(id);
      localStorage.setItem('chamberly_read_notifs', JSON.stringify([...new Set(readIds)]));

      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_status: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // silent
    }
  }

  async function markAllAsRead() {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      
      let readIds: string[] = [];
      try {
        readIds = JSON.parse(localStorage.getItem('chamberly_read_notifs') || '[]');
      } catch (e) {}
      const allIds = notifications.map(n => n.id);
      localStorage.setItem('chamberly_read_notifs', JSON.stringify([...new Set([...readIds, ...allIds])]));

      setNotifications((prev) => prev.map((n) => ({ ...n, read_status: true })));
      setUnreadCount(0);
    } catch {
      // silent
    } finally {
      setMarkingAll(false);
    }
  }

  const dropdownAlign = align === 'left' ? 'left-0' : 'right-0';
  const dropdownPlacement = placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        className={`relative p-2 rounded-xl transition-all ${
          open
            ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
            : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 flex items-center justify-center bg-red-500 text-white text-[9px] font-extrabold rounded-full px-0.5 shadow-sm shadow-red-500/50 animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {open && (
        <div
          className={`absolute ${dropdownAlign} ${dropdownPlacement} w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl shadow-black/60 z-[200] overflow-hidden`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 bg-slate-50/50">
            <div className="flex items-center gap-2">
              <Bell className="h-3.5 w-3.5 text-blue-400" />
              <span className="text-xs font-bold text-slate-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="bg-red-500/20 text-red-400 text-[9px] font-bold px-1.5 py-0.5 rounded-full border border-red-500/20">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  disabled={markingAll}
                  className="flex items-center gap-1 text-[10px] font-semibold text-slate-700 hover:text-blue-400 transition-colors disabled:opacity-50"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-80 overflow-y-auto overscroll-contain">
            {loading ? (
              <div className="flex items-center justify-center py-8 gap-2 text-xs text-slate-700">
                <div className="h-4 w-4 border-2 border-slate-200 border-t-blue-500 rounded-full animate-spin" />
                Loading...
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <div className="p-3 bg-slate-50 rounded-2xl">
                  <Bell className="h-5 w-5 text-slate-600" />
                </div>
                <p className="text-xs text-slate-700 font-medium">No notifications yet</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/60">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (!n.read_status) markAsRead(n.id);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors hover:bg-slate-50/40 ${
                      !n.read_status ? 'bg-blue-950/20' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-base shrink-0 mt-0.5">{getTypeIcon(n.type)}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className={`text-xs font-semibold truncate ${!n.read_status ? 'text-slate-900' : 'text-slate-700'}`}>
                            {n.title}
                          </p>
                          {!n.read_status && (
                            <span className="shrink-0 w-1.5 h-1.5 bg-blue-400 rounded-full" />
                          )}
                        </div>
                        <p className="text-[10px] text-slate-700 mt-0.5 leading-relaxed line-clamp-2">
                          {n.message}
                        </p>
                        <div className="flex items-center gap-1 mt-1.5">
                          <Clock className="h-2.5 w-2.5 text-slate-600" />
                          <span className="text-[9px] text-slate-600 font-medium">{timeAgo(n.created_at)}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="px-4 py-2.5 border-t border-slate-200/80 bg-slate-50/30">
              <p className="text-center text-[10px] text-slate-600 font-medium">
                Showing last {notifications.length} notifications
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
