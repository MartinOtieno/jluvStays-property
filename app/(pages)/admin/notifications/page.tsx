"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;   // ← correct field name from model
  isRead: boolean;   // ← correct field name from model
  link?: string;
  createdAt: string;
}

type FilterType = "all" | "unread" | "booking" | "viewing" | "system";

// ─── Icons ────────────────────────────────────────────────────────────────────

const Icons = {
  Bell:     () => <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/></svg>,
  Check:    () => <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M20 6L9 17l-5-5"/></svg>,
  CheckAll: () => <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M1.5 12.5L5.57 17 9 13.5M6 12l4-4M11.5 17l8.5-8.5"/></svg>,
  Trash:    () => <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>,
  Calendar: () => <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>,
  Eye:      () => <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>,
  Info:     () => <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>,
  Link:     () => <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/></svg>,
};

// ─── Notification type metadata ───────────────────────────────────────────────

function getNotificationMeta(type: string): {
  icon: React.ReactNode;
  accent: string;
  bg: string;
  category: FilterType;
} {
  if (type?.includes("booking")) return { icon: <Icons.Calendar />, accent: "text-[#B5532C]", bg: "bg-[#B5532C]/10", category: "booking" };
  if (type?.includes("viewing")) return { icon: <Icons.Eye />,      accent: "text-[#1F3A34]", bg: "bg-[#1F3A34]/10", category: "viewing" };
  if (type === "welcome")        return { icon: <Icons.Info />,     accent: "text-[#6B4E16]", bg: "bg-[#D4BF9B]/30", category: "system"  };
  return                                { icon: <Icons.Info />,     accent: "text-[#1F3A34]/70", bg: "bg-[#1F3A34]/5", category: "system"  };
}

function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7)  return `${d}d ago`;
  return new Date(date).toLocaleDateString("en-KE", { day: "numeric", month: "short" });
}

const FILTER_TABS: { key: FilterType; label: string }[] = [
  { key: "all",     label: "All"      },
  { key: "unread",  label: "Unread"   },
  { key: "booking", label: "Bookings" },
  { key: "viewing", label: "Viewings" },
  { key: "system",  label: "System"   },
];


// ─── Style tokens (shared with the Units admin page) ──────────────────────────

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5532C] focus-visible:ring-offset-2";

const PILL_BTN = `inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-full border text-xs font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminNotificationsPage() {
  const { data: session } = useSession();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter,        setFilter]        = useState<FilterType>("all");
  const [loading,       setLoading]       = useState(true);
  const [toastMsg,      setToastMsg]      = useState("");
  const [deleting,      setDeleting]      = useState<string | null>(null);

  const userId = (session?.user as { id?: string })?.id;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3000);
  };

  // ── Fetch notifications ────────────────────────────────────────────────────
  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res  = await fetch(`/api/notifications?userId=${userId}`);
      const data = await res.json();
      if (data.success) setNotifications(data.data ?? []);
    } catch {
      /* silent */
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchNotifications();
    // Poll every 60s for new notifications
    const iv = setInterval(fetchNotifications, 60_000);
    return () => clearInterval(iv);
  }, [fetchNotifications]);

  // ── Mark single as read ────────────────────────────────────────────────────
  const markRead = async (id: string) => {
    // Optimistic update
    setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
    try {
      await fetch(`/api/notifications/${id}`, { method: "PATCH" });
    } catch { /* silent */ }
  };

  // ── Mark all as read ───────────────────────────────────────────────────────
  const markAllRead = async () => {
    if (!userId) return;
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    try {
      await fetch("/api/notifications/mark-all-read", {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ userId }),
      });
      showToast("All notifications marked as read.");
    } catch { /* silent */ }
  };

  // ── Delete single notification ─────────────────────────────────────────────
  const deleteNotification = async (id: string) => {
    setDeleting(id);
    setNotifications(prev => prev.filter(n => n._id !== id));
    try {
      await fetch(`/api/notifications/${id}`, { method: "DELETE" });
      showToast("Notification deleted.");
    } catch { /* silent */ } finally {
      setDeleting(null);
    }
  };

  // ── Clear all read ─────────────────────────────────────────────────────────
  const clearAllRead = async () => {
    const readIds = notifications.filter(n => n.isRead).map(n => n._id);
    if (readIds.length === 0) { showToast("No read notifications to clear."); return; }
    setNotifications(prev => prev.filter(n => !n.isRead));
    try {
      await Promise.all(readIds.map(id =>
        fetch(`/api/notifications/${id}`, { method: "DELETE" })
      ));
      showToast(`${readIds.length} notification${readIds.length > 1 ? "s" : ""} cleared.`);
    } catch { /* silent */ }
  };

  // ── Filtering ──────────────────────────────────────────────────────────────
  const filtered = notifications.filter(n => {
    if (filter === "all")    return true;
    if (filter === "unread") return !n.isRead;
    return getNotificationMeta(n.type).category === filter;
  });

  const unreadCount = notifications.filter(n => !n.isRead).length;
  const readCount   = notifications.filter(n => n.isRead).length;


  return (
    <div className="max-w-4xl">
      {/* TOAST */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 bg-[#1F3A34] text-white text-sm px-5 py-3 rounded-xl shadow-xl"
        >
          {toastMsg}
        </div>
      )}

      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif font-normal text-3xl text-[#1F3A34] flex items-center gap-3">
            Notifications
            {unreadCount > 0 && (
              <span className="inline-flex items-center justify-center h-6 min-w-[24px] px-2 bg-[#B5532C] text-white font-sans text-xs font-semibold rounded-full">
                {unreadCount}
              </span>
            )}
          </h1>

          <p className="text-[#1F3A34]/70 text-sm mt-1">
            {unreadCount > 0
              ? `${unreadCount} unread notification${unreadCount !== 1 ? "s" : ""}.`
              : "You're all caught up."}
          </p>
        </div>

        <div className="flex gap-2 flex-wrap">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className={`${PILL_BTN} h-10 px-5 text-sm border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white`}
            >
              <Icons.CheckAll /> Mark all read
            </button>
          )}

          {readCount > 0 && (
            <button
              type="button"
              onClick={clearAllRead}
              className={`${PILL_BTN} h-10 px-5 text-sm border-red-200 text-red-600 hover:bg-red-600 hover:text-white`}
            >
              <Icons.Trash /> Clear read
            </button>
          )}
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-8">
        {[
          { label: "Total",  value: notifications.length, color: "text-[#1F3A34]" },
          { label: "Unread", value: unreadCount,          color: "text-[#B5532C]" },
          { label: "Read",   value: readCount,            color: "text-[#1F3A34]/60" },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white border border-[#1F3A34]/10 rounded-2xl p-3 sm:p-5 min-w-0"
          >
            <p className="text-[11px] sm:text-xs text-[#1F3A34]/70 uppercase tracking-wide sm:tracking-wider truncate">
              {card.label}
            </p>
            <p className={`text-2xl font-semibold mt-2 tabular-nums ${card.color}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* FILTERS */}
      <div className="bg-white rounded-2xl border border-[#1F3A34]/10 p-5 mb-6">
        <div className="flex gap-2 flex-wrap">
          {FILTER_TABS.map((tab) => {
            const count =
              tab.key === "all"    ? notifications.length :
              tab.key === "unread" ? unreadCount :
              notifications.filter(n => getNotificationMeta(n.type).category === tab.key).length;

            const isActive = filter === tab.key;

            return (
              <button
                type="button"
                key={tab.key}
                aria-pressed={isActive}
                onClick={() => setFilter(tab.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition ${FOCUS} ${
                  isActive
                    ? "bg-[#1F3A34] border-[#1F3A34] text-white"
                    : "border-[#1F3A34]/20 bg-white text-[#1F3A34] hover:bg-[#F0E6D3]/60"
                }`}
              >
                {tab.label}
                {count > 0 && (
                  <span
                    className={`text-xs font-semibold px-1.5 rounded-full ${
                      isActive ? "bg-white/20 text-white" : "bg-[#1F3A34]/10 text-[#1F3A34]/80"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* LIST */}
      <h2 className="font-serif text-xl text-[#1F3A34] mb-4">
        {FILTER_TABS.find((tab) => tab.key === filter)?.label} notifications
      </h2>

      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5 animate-pulse flex gap-4"
            >
              <div className="w-11 h-11 bg-[#1F3A34]/10 rounded-full flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-[#1F3A34]/10 rounded w-1/3" />
                <div className="h-4 bg-[#1F3A34]/10 rounded w-2/3" />
              </div>
            </div>
          ))
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-[#1F3A34]/10 px-6">
            <h2 className="font-serif text-2xl text-[#1F3A34] mb-2">
              No notifications here
            </h2>

            <p className="text-[#1F3A34]/70 text-sm">
              {filter === "unread"
                ? "Nothing unread. You're all caught up."
                : "No notifications in this category yet."}
            </p>
          </div>
        ) : (
          filtered.map((n) => {
            const meta = getNotificationMeta(n.type);

            return (
              <article
                key={n._id}
                className={`relative rounded-2xl border p-5 flex gap-4 transition ${
                  n.isRead
                    ? "bg-white border-[#1F3A34]/10"
                    : "bg-[#FAF5EC] border-[#B5532C]/30"
                }`}
              >
                {/* Icon */}
                <div
                  className={`w-11 h-11 ${meta.bg} ${meta.accent} rounded-full flex items-center justify-center flex-shrink-0`}
                  aria-hidden="true"
                >
                  {meta.icon}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <h3
                      className={`text-sm text-[#1F3A34] ${
                        n.isRead ? "font-medium" : "font-semibold"
                      }`}
                    >
                      {!n.isRead && (
                        <span
                          className="inline-block w-2 h-2 bg-[#B5532C] rounded-full mr-2 align-middle"
                          aria-label="Unread"
                        />
                      )}
                      {n.title}
                    </h3>

                    <time
                      dateTime={n.createdAt}
                      className="text-xs text-[#1F3A34]/70 whitespace-nowrap flex-shrink-0"
                    >
                      {timeAgo(n.createdAt)}
                    </time>
                  </div>

                  <p className="text-sm text-[#1F3A34]/80 mt-1 leading-relaxed">
                    {n.message}
                  </p>

                  <div className="flex items-center gap-2 mt-3 flex-wrap">
                    {n.link && (
                      <a
                        href={n.link}
                        className={`${PILL_BTN} border-[#B5532C]/30 text-[#B5532C] hover:bg-[#B5532C] hover:text-white`}
                      >
                        <Icons.Link /> View details
                      </a>
                    )}

                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(n._id)}
                        className={`${PILL_BTN} border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white`}
                      >
                        <Icons.Check /> Mark read
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteNotification(n._id)}
                      disabled={deleting === n._id}
                      className={`${PILL_BTN} border-red-200 text-red-600 hover:bg-red-600 hover:text-white`}
                    >
                      <Icons.Trash /> Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}