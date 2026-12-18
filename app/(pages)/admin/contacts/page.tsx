"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

// ── Types ────────────────────────────────────────────────────────────────────

type MessageStatus = "unread" | "read" | "resolved";

interface ContactMessage {
  _id:       string;
  name:      string;
  email:     string;
  phone?:    string;
  message:   string;
  status:    MessageStatus;
  createdAt: string;
  updatedAt: string;
}

interface MessagesResponse {
  success:  boolean;
  messages: ContactMessage[];
}

// ── Style tokens (shared with the Units admin page) ──────────────────────────

const INPUT_CLASS =
  "w-full px-4 py-2.5 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";

const SECTION_TITLE_CLASS =
  "text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5532C] focus-visible:ring-offset-2";

const PILL_BTN = `inline-flex items-center justify-center gap-2 h-9 px-4 rounded-full border text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;

// ── Helpers ──────────────────────────────────────────────────────────────────

// Status colors use the same palette as the rest of the admin area:
// unread = terracotta (needs attention), read = muted green, resolved = green.
const STATUS_CONFIG: Record<MessageStatus, { label: string; classes: string; dot: string }> = {
  unread:   { label: "Unread",   classes: "bg-[#B5532C]/10 text-[#B5532C] border-[#B5532C]/30", dot: "bg-[#B5532C]" },
  read:     { label: "Read",     classes: "bg-[#D4BF9B]/30 text-[#6B4E16] border-[#D4BF9B]",     dot: "bg-[#6B4E16]" },
  resolved: { label: "Resolved", classes: "bg-[#1F3A34]/10 text-[#1F3A34] border-[#1F3A34]/25",  dot: "bg-[#1F3A34]" },
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  if (mins  < 1)  return "just now";
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days  < 7)  return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-US", { day: "numeric", month: "short" });
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString("en-US", {
    weekday: "short", day: "numeric", month: "short",
    year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

// ── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: MessageStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.classes}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

// ── Empty State ───────────────────────────────────────────────────────────────

function EmptyState({ filter }: { filter: MessageStatus | "all" }) {
  const msgs: Record<string, { heading: string; sub: string }> = {
    all:      { heading: "No messages yet",       sub: "When visitors submit the contact form, their messages will appear here." },
    unread:   { heading: "No unread messages",    sub: "You're all caught up. Every message has been opened."                    },
    read:     { heading: "No read messages",      sub: "Messages you've opened will appear here."                                },
    resolved: { heading: "No resolved messages",  sub: "Mark messages as resolved once you've followed up with the sender."      },
  };
  const m = msgs[filter];
  return (
    <div className="text-center py-20 px-6">
      <h2 className="font-serif text-2xl text-[#1F3A34] mb-2">{m.heading}</h2>
      <p className="text-[#1F3A34]/70 text-sm max-w-sm mx-auto">{m.sub}</p>
    </div>
  );
}

// ── Message Detail Panel ──────────────────────────────────────────────────────

function MessagePanel({
  msg, onClose, onStatusChange, updating,
}: {
  msg:            ContactMessage;
  onClose:        () => void;
  onStatusChange: (id: string, status: MessageStatus) => void;
  updating:       boolean;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="message-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 sm:p-6 bg-[#1F3A34]/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-[#1F3A34]/10"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">
          <div className="flex-1 min-w-0">
            <h2 id="message-title" className="font-serif font-normal text-2xl text-[#1F3A34] truncate">
              {msg.name}
            </h2>
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              <StatusBadge status={msg.status} />
              <p className="text-xs text-[#1F3A34]/70">{formatDate(msg.createdAt)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`shrink-0 w-9 h-9 flex items-center justify-center rounded-full text-[#1F3A34] hover:bg-[#1F3A34]/10 transition ${FOCUS}`}
            aria-label="Close"
          >
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
              <path d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="px-6 py-6 space-y-8">
          {/* Contact info */}
          <section>
            <h3 className={`${SECTION_TITLE_CLASS} mb-3`}>Contact</h3>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <a
                href={`mailto:${msg.email}`}
                className={`flex items-center gap-2 text-sm text-[#B5532C] hover:underline font-medium rounded ${FOCUS}`}
              >
                <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                </svg>
                {msg.email}
              </a>
              {msg.phone && (
                <a
                  href={`tel:${msg.phone}`}
                  className={`flex items-center gap-2 text-sm text-[#B5532C] hover:underline font-medium rounded ${FOCUS}`}
                >
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/>
                  </svg>
                  {msg.phone}
                </a>
              )}
            </div>
          </section>

          {/* Message body */}
          <section>
            <h3 className={`${SECTION_TITLE_CLASS} mb-3`}>Message</h3>
            <p className="text-sm text-[#1F3A34] leading-relaxed whitespace-pre-wrap rounded-2xl bg-[#FAF5EC] border border-[#1F3A34]/10 p-4">
              {msg.message}
            </p>
          </section>

          {/* Actions */}
          <section className="border-t border-[#1F3A34]/10 pt-6">
            <h3 className={`${SECTION_TITLE_CLASS} mb-3`}>Mark as</h3>
            <div className="flex flex-wrap gap-2">
              {(["unread", "read", "resolved"] as MessageStatus[]).map(s => (
                <button
                  type="button"
                  key={s}
                  disabled={msg.status === s || updating}
                  onClick={() => onStatusChange(msg._id, s)}
                  aria-pressed={msg.status === s}
                  className={`${PILL_BTN} ${
                    msg.status === s
                      ? `${STATUS_CONFIG[s].classes} disabled:opacity-100 cursor-default`
                      : "border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white"
                  }`}
                >
                  {STATUS_CONFIG[s].label}
                </button>
              ))}

              <a
                href={`mailto:${msg.email}?subject=Re: your message`}
                className={`${PILL_BTN} ml-auto border-[#B5532C] bg-[#B5532C] text-white hover:opacity-90`}
              >
                <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                  <path d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"/>
                </svg>
                Reply by email
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function AdminContactMessages() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [messages,    setMessages]    = useState<ContactMessage[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState("");
  const [filter,      setFilter]      = useState<MessageStatus | "all">("all");
  const [search,      setSearch]      = useState("");
  const [selected,    setSelected]    = useState<ContactMessage | null>(null);
  const [updating,    setUpdating]    = useState(false);

  // ── Auth guard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  // ── Fetch messages ──────────────────────────────────────────────────────────
  const fetchMessages = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const url = filter === "all"
        ? "/api/contact"
        : `/api/contact?status=${filter}`;
      const res  = await fetch(url);
      const data: MessagesResponse = await res.json();
      if (!res.ok) throw new Error("Failed to load messages");
      setMessages(data.messages);
    } catch {
      setError("Could not load messages. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  // ── Auto-mark as read when opened ──────────────────────────────────────────
  const openMessage = async (msg: ContactMessage) => {
    setSelected(msg);
    if (msg.status === "unread") {
      await handleStatusChange(msg._id, "read", false);
    }
  };

  // ── Update status ───────────────────────────────────────────────────────────
  const handleStatusChange = async (
    id: string,
    newStatus: MessageStatus,
    updateSelected = true,
  ) => {
    setUpdating(true);
    try {
      const res = await fetch(`/api/contact/${id}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error();
      setMessages(prev =>
        prev.map(m => m._id === id ? { ...m, status: newStatus } : m)
      );
      if (updateSelected && selected?._id === id) {
        setSelected(prev => prev ? { ...prev, status: newStatus } : null);
      }
    } catch {
      // silently fail — the UI stays consistent
    } finally {
      setUpdating(false);
    }
  };

  // ── Derived counts ──────────────────────────────────────────────────────────
  const counts = {
    all:      messages.length,
    unread:   messages.filter(m => m.status === "unread").length,
    read:     messages.filter(m => m.status === "read").length,
    resolved: messages.filter(m => m.status === "resolved").length,
  };

  // ── Filtered + searched list ────────────────────────────────────────────────
  const visible = messages.filter(m => {
    const matchesFilter = filter === "all" || m.status === filter;
    const q = search.toLowerCase();
    const matchesSearch = !q || [m.name, m.email, m.phone ?? "", m.message]
      .some(v => v.toLowerCase().includes(q));
    return matchesFilter && matchesSearch;
  });

  if (status === "loading") return null;


  return (
    <div>

      {/* ── Page header ──────────────────────────────────────────────────── */}
      <div className="mb-8">
        <h1 className="font-serif font-normal text-3xl text-[#1F3A34]">
          Contact Messages
        </h1>
        <p className="text-[#1F3A34]/70 text-sm mt-1">
          View and respond to enquiries submitted through the contact form.
        </p>
      </div>

      {/* ── Summary cards (click to filter) ──────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {(["all", "unread", "read", "resolved"] as const).map(key => {
          const labels = { all: "Total Messages", unread: "Unread", read: "Read", resolved: "Resolved" };
          const active = filter === key;
          return (
            <button
              type="button"
              key={key}
              aria-pressed={active}
              onClick={() => setFilter(key)}
              className={`rounded-2xl border p-5 text-left transition ${FOCUS}
                ${active
                  ? "bg-[#1F3A34] border-[#1F3A34] text-white"
                  : "bg-white border-[#1F3A34]/10 hover:border-[#1F3A34]/30"}`}
            >
              <p className={`text-xs uppercase tracking-wider ${active ? "text-white/70" : "text-[#1F3A34]/70"}`}>
                {labels[key]}
              </p>
              <p className={`text-2xl font-semibold mt-2 tabular-nums flex items-center gap-2 ${
                active ? "text-white" : key === "unread" ? "text-[#B5532C]" : "text-[#1F3A34]"
              }`}>
                {loading ? "–" : counts[key]}
              </p>
            </button>
          );
        })}
      </div>

      {/* ── Search + refresh ─────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-[#1F3A34]/10 p-5 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <svg
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1F3A34]/50 pointer-events-none"
              width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input
              type="search"
              aria-label="Search messages"
              placeholder="Search by name, email, or message…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className={`${INPUT_CLASS} pl-10`}
            />
          </div>
          <button
            type="button"
            onClick={fetchMessages}
            disabled={loading}
            className={`${PILL_BTN} h-auto py-2.5 px-5 border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#F0E6D3]/60`}
          >
            <svg className={loading ? "animate-spin" : ""} width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* ── Message list ─────────────────────────────────────────────────── */}
      <h2 className="font-serif text-xl text-[#1F3A34] mb-4">Inbox</h2>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl"
        >
          {error}
          <button
            type="button"
            onClick={fetchMessages}
            className={`ml-auto text-red-700 underline font-semibold text-xs rounded ${FOCUS}`}
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !error && (
        <div className="space-y-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="bg-white border border-[#1F3A34]/10 rounded-2xl p-4 animate-pulse flex gap-4">
              <div className="w-11 h-11 rounded-full bg-[#1F3A34]/10 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-[#1F3A34]/10 rounded w-1/3" />
                <div className="h-4 bg-[#1F3A34]/10 rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && visible.length === 0 && (
        <div className="bg-white rounded-2xl border border-[#1F3A34]/10">
          <EmptyState filter={filter} />
        </div>
      )}

      {/* Message rows */}
      {!loading && !error && visible.length > 0 && (
        <ul className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden divide-y divide-[#1F3A34]/15">
          {visible.map(msg => (
            <li key={msg._id} className={msg.status === "unread" ? "bg-[#FAF5EC]" : ""}>
              <button
                type="button"
                onClick={() => openMessage(msg)}
                className={`w-full flex items-start gap-4 px-5 py-4 text-left transition hover:bg-[#FAF5EC] ${FOCUS} focus-visible:ring-inset focus-visible:ring-offset-0`}
              >
                {/* Avatar */}
                <div className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-semibold shrink-0
                  ${msg.status === "unread"
                    ? "bg-[#B5532C] text-white"
                    : "bg-[#1F3A34]/10 text-[#1F3A34]"}`}>
                  {msg.name.charAt(0).toUpperCase()}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm text-[#1F3A34] truncate ${msg.status === "unread" ? "font-semibold" : "font-medium"}`}>
                      {msg.name}
                    </span>
                    {msg.status === "unread" && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B5532C] shrink-0" aria-label="Unread" />
                    )}
                  </div>
                  <p className="text-xs text-[#1F3A34]/70 truncate mt-0.5">{msg.email}</p>
                  <p className={`text-sm truncate mt-1 ${msg.status === "unread" ? "text-[#1F3A34]" : "text-[#1F3A34]/70"}`}>
                    {msg.message}
                  </p>
                </div>

                {/* Right side */}
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className="text-xs text-[#1F3A34]/70">{timeAgo(msg.createdAt)}</span>
                  <StatusBadge status={msg.status} />
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Footer count */}
      {!loading && visible.length > 0 && (
        <p className="text-xs text-[#1F3A34]/70 mt-4">
          Showing <span className="font-semibold text-[#B5532C]">{visible.length}</span> of{" "}
          <span className="font-semibold">{messages.length}</span> message{messages.length !== 1 ? "s" : ""}.
        </p>
      )}

      {/* ── Detail panel ─────────────────────────────────────────────────── */}
      {selected && (
        <MessagePanel
          msg={selected}
          onClose={() => setSelected(null)}
          onStatusChange={handleStatusChange}
          updating={updating}
        />
      )}
    </div>
  );
}