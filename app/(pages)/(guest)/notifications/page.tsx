
"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import toast, { Toaster } from "react-hot-toast";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  link?: string;
  createdAt: string;
}

type FilterTab = "all" | "unread" | "read";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(date: string) {
  return new Date(date).toLocaleDateString("en-KE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();

  if (Number.isNaN(diff) || diff < 0) return "Just now";

  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor(diff / 3_600_000);
  const mins = Math.floor(diff / 60_000);

  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (mins > 0) return `${mins}m ago`;

  return "Just now";
}

// ─── Notification styling ─────────────────────────────────────────────────────

const TYPE_CONFIG: Record<
  string,
  {
    accent: string;
    bg: string;
    text: string;
    label: string;
  }
> = {
  booking_confirmed: {
    accent: "border-l-[#1F3A34]",
    bg: "bg-[#DCE5E1]",
    text: "text-[#1F3A34]",
    label: "Booking confirmed",
  },

  booking_cancelled: {
    accent: "border-l-red-400",
    bg: "bg-red-50",
    text: "text-red-700",
    label: "Booking cancelled",
  },

  booking_pending: {
    accent: "border-l-[#B5532C]",
    bg: "bg-[#F2C4A8]/40",
    text: "text-[#8E4024]",
    label: "Booking pending",
  },

  checkin_reminder: {
    accent: "border-l-[#1F3A34]",
    bg: "bg-[#DCE5E1]",
    text: "text-[#1F3A34]",
    label: "Check-in reminder",
  },

  checkout_reminder: {
    accent: "border-l-[#1F3A34]",
    bg: "bg-[#DCE5E1]",
    text: "text-[#1F3A34]",
    label: "Check-out reminder",
  },

  viewing_approved: {
    accent: "border-l-[#1F3A34]",
    bg: "bg-[#DCE5E1]",
    text: "text-[#1F3A34]",
    label: "Viewing approved",
  },

  viewing_rejected: {
    accent: "border-l-red-400",
    bg: "bg-red-50",
    text: "text-red-700",
    label: "Viewing rejected",
  },

  viewing_pending: {
    accent: "border-l-[#B5532C]",
    bg: "bg-[#F2C4A8]/40",
    text: "text-[#8E4024]",
    label: "Viewing pending",
  },

  welcome: {
    accent: "border-l-[#1F3A34]",
    bg: "bg-[#DCE5E1]",
    text: "text-[#1F3A34]",
    label: "Welcome",
  },

  general: {
    accent: "border-l-[#CBBFA8]",
    bg: "bg-[#F0E6D3]",
    text: "text-[#4A5A55]",
    label: "General",
  },
};

function getConfig(type: string) {
  return (
    TYPE_CONFIG[type] ?? {
      accent: "border-l-[#CBBFA8]",
      bg: "bg-[#F0E6D3]",
      text: "text-[#4A5A55]",
      label: "Notification",
    }
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const userId = (session?.user as { id?: string })?.id;

  // ─── Authentication ────────────────────────────────────────────────────────

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  // ─── Fetch notifications ───────────────────────────────────────────────────

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;

    try {
      const response = await fetch(
        `/api/notifications?userId=${encodeURIComponent(userId)}`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load notifications.");
      }

      setNotifications(Array.isArray(data.data) ? data.data : []);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (status === "authenticated" && userId) {
      fetchNotifications();
    }
  }, [status, userId, fetchNotifications]);

  // ─── Mark individual notification as read ──────────────────────────────────

  const markRead = async (notification: Notification) => {
    if (!notification.isRead) {
      try {
        const response = await fetch(
          `/api/notifications/${notification._id}`,
          {
            method: "PATCH",
          }
        );

        const data = await response.json();

        if (!response.ok || data.success === false) {
          throw new Error(data.message || "Could not mark notification as read.");
        }

        setNotifications((previous) =>
          previous.map((item) =>
            item._id === notification._id
              ? { ...item, isRead: true }
              : item
          )
        );
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to update notification."
        );
        return;
      }
    }

    if (notification.link) {
      router.push(notification.link);
    }
  };

  // ─── Mark all notifications as read ────────────────────────────────────────

  const markAllRead = async () => {
    if (!userId || unreadCount === 0 || markingAll) return;

    setMarkingAll(true);

    try {
      const response = await fetch("/api/notifications/mark-all-read", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId }),
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(data.message || "Failed to mark notifications as read.");
      }

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          isRead: true,
        }))
      );

      toast.success("All notifications marked as read.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to mark all as read."
      );
    } finally {
      setMarkingAll(false);
    }
  };

  // ─── Delete individual notification ────────────────────────────────────────

  const deleteOne = async (id: string) => {
    if (deleting) return;

    setDeleting(id);

    try {
      const response = await fetch(`/api/notifications/${id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(data.message || "Failed to delete notification.");
      }

      setNotifications((previous) =>
        previous.filter((notification) => notification._id !== id)
      );

      toast.success("Notification deleted.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to delete notification."
      );
    } finally {
      setDeleting(null);
    }
  };

  // ─── Clear all read notifications ─────────────────────────────────────────

  const clearAllRead = async () => {
    const readIds = notifications
      .filter((notification) => notification.isRead)
      .map((notification) => notification._id);

    if (readIds.length === 0 || clearing) {
      toast.error("There are no read notifications to clear.");
      return;
    }

    const confirmed = window.confirm(
      `Clear ${readIds.length} read notification${
        readIds.length > 1 ? "s" : ""
      }?`
    );

    if (!confirmed) return;

    setClearing(true);

    try {
      const responses = await Promise.all(
        readIds.map((id) =>
          fetch(`/api/notifications/${id}`, {
            method: "DELETE",
          })
        )
      );

      if (responses.some((response) => !response.ok)) {
        throw new Error("Some notifications could not be deleted.");
      }

      setNotifications((previous) =>
        previous.filter((notification) => !notification.isRead)
      );

      toast.success(
        `${readIds.length} notification${
          readIds.length > 1 ? "s" : ""
        } cleared.`
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to clear notifications."
      );

      // Refresh to reflect any deletions that succeeded.
      await fetchNotifications();
    } finally {
      setClearing(false);
    }
  };

  // ─── Counts and filtering ──────────────────────────────────────────────────

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  const readCount = notifications.filter(
    (notification) => notification.isRead
  ).length;

  const filtered = notifications.filter((notification) => {
    if (activeTab === "unread") return !notification.isRead;
    if (activeTab === "read") return notification.isRead;
    return true;
  });

  const tabs: { key: FilterTab; label: string; count: number }[] = [
    {
      key: "all",
      label: "All",
      count: notifications.length,
    },
    {
      key: "unread",
      label: "Unread",
      count: unreadCount,
    },
    {
      key: "read",
      label: "Read",
      count: readCount,
    },
  ];

  // ─── Loading screen ────────────────────────────────────────────────────────

  if (status === "loading" || (loading && !userId)) {
    return (
      <div className="min-h-screen bg-[#FAF5EC]">
        <Navbar />

        <main className="flex min-h-[60vh] items-center justify-center px-4">
          <div className="flex flex-col items-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#DCE5E1] border-t-[#1F3A34]" />
            <p className="mt-4 text-sm text-[#4A5A55]">
              Loading your notifications...
            </p>
          </div>
        </main>

        <Footer />
      </div>
    );
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#FAF5EC] text-[#1F2D2A]">
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3500,
          style: {
            borderRadius: "12px",
            background: "#1F3A34",
            color: "#FFFFFF",
            fontSize: "14px",
          },
        }}
      />

      <Navbar />

      {/* Page header */}
      <section className="border-b border-[#DCE5E1] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#B5532C]">
                Your JluvStays account
              </p>

              <h1 className="text-3xl font-semibold tracking-tight text-[#1F3A34] sm:text-4xl">
                Notifications
              </h1>

              <p className="mt-2 text-sm text-[#4A5A55]" aria-live="polite">
                {unreadCount > 0
                  ? `You have ${unreadCount} unread notification${
                      unreadCount === 1 ? "" : "s"
                    }.`
                  : "You're all caught up!"}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={markingAll}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#1F3A34] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14241F] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {markingAll ? "Updating..." : "Mark all as read"}
                </button>
              )}

              {readCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllRead}
                  disabled={clearing}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#DCE5E1] bg-white px-5 py-2.5 text-sm font-semibold text-[#1F3A34] transition hover:bg-[#FAF5EC] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {clearing ? "Clearing..." : "Clear read"}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main content */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Summary cards */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              label: "Total notifications",
              value: notifications.length,
              description: "All your updates",
              icon: "all",
            },
            {
              label: "Unread",
              value: unreadCount,
              description: "Waiting for your attention",
              icon: "unread",
            },
            {
              label: "Read",
              value: readCount,
              description: "Notifications you've viewed",
              icon: "read",
            },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-[#DCE5E1] bg-white p-5 shadow-sm transition hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-[#4A5A55]">
                    {card.label}
                  </p>

                  <p className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3A34]">
                    {card.value}
                  </p>

                  <p className="mt-1 text-xs text-[#68736E]">
                    {card.description}
                  </p>
                </div>

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCE5E1] text-[#1F3A34]">
                  {card.icon === "all" && <BellIcon />}
                  {card.icon === "unread" && <UnreadIcon />}
                  {card.icon === "read" && <CheckIcon />}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Notification panel */}
        <section className="overflow-hidden rounded-2xl border border-[#DCE5E1] bg-white shadow-sm">
          {/* Panel header */}
          <div className="flex flex-col justify-between gap-4 border-b border-[#DCE5E1] px-5 py-5 sm:flex-row sm:items-center sm:px-7">
            <div>
              <h2 className="text-lg font-semibold text-[#1F3A34]">
                Your updates
              </h2>

              <p className="mt-1 text-xs text-[#4A5A55]">
                Booking, viewing and account activity.
              </p>
            </div>

            <button
              type="button"
              onClick={fetchNotifications}
              disabled={loading}
              className="inline-flex min-h-9 items-center justify-center gap-2 self-start rounded-lg border border-[#DCE5E1] px-3 py-2 text-xs font-semibold text-[#1F3A34] transition hover:bg-[#FAF5EC] disabled:opacity-50 sm:self-auto"
            >
              <RefreshIcon />
              Refresh
            </button>
          </div>

          {/* Filters */}
          <div className="flex gap-2 overflow-x-auto border-b border-[#DCE5E1] px-5 py-4 sm:px-7">
            {tabs.map((tab) => {
              const selected = activeTab === tab.key;

              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    selected
                      ? "bg-[#1F3A34] text-white"
                      : "bg-[#FAF5EC] text-[#4A5A55] hover:bg-[#F0E6D3] hover:text-[#1F3A34]"
                  }`}
                >
                  {tab.label}

                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      selected
                        ? "bg-white/15 text-white"
                        : "bg-white text-[#4A5A55]"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Loading skeleton */}
          {loading && (
            <div className="space-y-4 p-5 sm:p-7">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="flex animate-pulse gap-4 rounded-xl border border-[#DCE5E1] p-5"
                >
                  <div className="h-11 w-11 shrink-0 rounded-xl bg-[#DCE5E1]" />

                  <div className="flex-1 space-y-3">
                    <div className="h-4 w-1/3 rounded bg-[#DCE5E1]" />
                    <div className="h-3 w-3/4 rounded bg-[#DCE5E1]" />
                    <div className="h-3 w-1/4 rounded bg-[#DCE5E1]" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!loading && filtered.length === 0 && (
            <div className="px-5 py-16 text-center sm:px-8">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#DCE5E1] text-[#1F3A34]">
                <BellIcon />
              </div>

              <h3 className="mt-5 text-xl font-semibold text-[#1F3A34]">
                {activeTab === "all" && "No notifications yet"}
                {activeTab === "unread" && "You're all caught up"}
                {activeTab === "read" && "No read notifications"}
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#4A5A55]">
                {activeTab === "all"
                  ? "Updates about your bookings, viewing requests and account activity will appear here."
                  : activeTab === "unread"
                    ? "You don't have any unread notifications at the moment."
                    : "Notifications you have read will appear here."}
              </p>

              {activeTab === "all" && (
                <Link
                  href="/listings"
                  className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1F3A34] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#14241F]"
                >
                  Explore available rooms
                </Link>
              )}
            </div>
          )}

          {/* Notification list */}
          {!loading && filtered.length > 0 && (
            <ul className="divide-y divide-[#DCE5E1]">
              {filtered.map((notification) => {
                const config = getConfig(notification.type);

                return (
                  <li
                    key={notification._id}
                    className={`border-l-4 transition hover:bg-[#FAF5EC]/70 ${
                      config.accent
                    } ${
                      notification.isRead ? "bg-white" : "bg-[#FAF5EC]/60"
                    }`}
                  >
                    <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-start sm:px-7">
                      {/* Notification icon */}
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${config.bg} ${config.text}`}
                      >
                        <NotificationIcon type={notification.type} />
                      </div>

                      {/* Notification content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            className={`text-sm ${
                              notification.isRead
                                ? "font-medium text-[#3C4A46]"
                                : "font-bold text-[#1F2D2A]"
                            }`}
                          >
                            {notification.title}
                          </h3>

                          {!notification.isRead && (
                            <span className="rounded-full bg-[#1F3A34] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                              New
                            </span>
                          )}
                        </div>

                        <p className="mt-1.5 text-sm leading-6 text-[#4A5A55]">
                          {notification.message}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${config.bg} ${config.text}`}
                          >
                            {config.label}
                          </span>

                          <span className="text-xs text-[#68736E]">
                            {timeAgo(notification.createdAt)}
                          </span>

                          <span className="hidden text-[#CBBFA8] sm:inline">
                            ·
                          </span>

                          <span
                            className="text-xs text-[#68736E]"
                            title={fmt(notification.createdAt)}
                          >
                            {fmt(notification.createdAt)}
                          </span>
                        </div>

                        {/* Actions */}
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          {notification.link && (
                            <button
                              type="button"
                              onClick={() => markRead(notification)}
                              className="inline-flex min-h-9 items-center justify-center rounded-lg bg-[#1F3A34] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#14241F]"
                            >
                              View details
                              <ArrowIcon />
                            </button>
                          )}

                          {!notification.isRead && (
                            <button
                              type="button"
                              onClick={() => markRead(notification)}
                              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-[#DCE5E1] bg-white px-4 py-2 text-xs font-semibold text-[#1F3A34] transition hover:bg-[#DCE5E1]"
                            >
                              <CheckIcon />
                              Mark as read
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => deleteOne(notification._id)}
                            disabled={deleting === notification._id}
                            aria-label={`Delete notification: ${notification.title}`}
                            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#68736E] transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {deleting === notification._id ? (
                              <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#DCE5E1] border-t-[#1F3A34]" />
                            ) : (
                              <TrashIcon />
                            )}
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Bottom navigation */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#68736E]">
            Showing {filtered.length} of {notifications.length} notifications
          </p>

          <Link
            href="/trips"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#1F3A34] transition hover:text-[#B5532C]"
          >
            View your trips
            <ArrowIcon />
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}

// ─── Notification icons ───────────────────────────────────────────────────────

function NotificationIcon({ type }: { type: string }) {
  if (type.startsWith("booking")) {
    return (
      <svg
        className="h-5 w-5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 7.5A1.5 1.5 0 014.5 6h15A1.5 1.5 0 0121 7.5v11.25A1.25 1.25 0 0119.75 20H4.25A1.25 1.25 0 013 18.75V7.5zM3 10h18M7.5 6V4m9 2V4"
        />
      </svg>
    );
  }

  if (type.startsWith("viewing")) {
    return (
      <svg
        className="h-5 w-5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.25 12s3.5-6.75 9.75-6.75S21.75 12 21.75 12 18.25 18.75 12 18.75 2.25 12 2.25 12z"
        />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }

  if (type.includes("checkin") || type.includes("checkout")) {
    return (
      <svg
        className="h-5 w-5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 011 1v14H4V6a1 1 0 011-1z"
        />
      </svg>
    );
  }

  return <BellIcon />;
}

// ─── Shared icons ─────────────────────────────────────────────────────────────

function BellIcon() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-5-5.9V4a1 1 0 00-2 0v1.1A6 6 0 006 11v3.2a2 2 0 01-.6 1.4L4 17h5m6 0a3 3 0 11-6 0"
      />
    </svg>
  );
}

function UnreadIcon() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3v3m0 12v3m9-9h-3M6 12H3m15.36-6.36l-2.12 2.12M7.76 16.24l-2.12 2.12m12.72 0l-2.12-2.12M7.76 7.76L5.64 5.64"
      />
      <circle cx="12" cy="12" r="4" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5 12.5l4.5 4.5L19 7"
      />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      className="ml-1 h-3.5 w-3.5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5 12h14m-6-6l6 6-6 6"
      />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M20 7v5h-5M4 17v-5h5m10.5-2A7.5 7.5 0 006 6.5L4 8m16 8l-2 1.5A7.5 7.5 0 014.5 14"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 7h16m-10 4v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"
      />
    </svg>
  );
}
