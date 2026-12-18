"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";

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

// ─── Nav links (single source of truth for desktop + mobile) ─────────────────

const NAV_LINKS = [
  { href: "/listings", label: "Listings" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

// Pages that open with a dark hero image: the navbar floats over it with white text.
// Add any other page that starts with a dark hero, e.g. "/about".
const HERO_PAGES = ["/"];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  if (mins  < 1)  return "Just now";
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function Navbar() {
  const { data: session }   = useSession();
  const router              = useRouter();
  const pathname            = usePathname();
  const [menuOpen,     setMenuOpen]     = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [bellOpen,     setBellOpen]     = useState(false);
  const [scrolled,     setScrolled]     = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount,   setUnreadCount]   = useState(0);
  const [notifLoading,  setNotifLoading]  = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const bellRef     = useRef<HTMLDivElement>(null);

  const userId = (session?.user as { id?: string })?.id;
  const photo  = (session?.user as { photo?: string })?.photo ?? "";
  const name   = session?.user?.name ?? "";

  const isHero    = HERO_PAGES.includes(pathname);
  const lightText = isHero && !menuOpen; // white text only over dark hero pages

  // Transparent at the top of every page. Once scrolled it gets a frosted
  // background so the links stay readable. An open mobile menu is solid cream.
  let navBg = "bg-transparent";
  if (menuOpen) {
    navBg = "bg-[#FAF5EC] shadow-sm";
  } else if (scrolled) {
    navBg = isHero
      ? "bg-[#4A5A55]/60 backdrop-blur-md shadow-sm"
      : "bg-[#FAF5EC]/80 backdrop-blur-md shadow-sm";
  }

  // ── Track scroll position ─────────────────────────────────────────────────
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // ── Close dropdowns on outside click ──────────────────────────────────────
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // ── Fetch notifications ────────────────────────────────────────────────────
  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    setNotifLoading(true);
    try {
      const res  = await fetch(`/api/notifications?userId=${userId}`);
      const data = await res.json();
      if (data.success) {
        setNotifications(data.data);
        setUnreadCount(data.unreadCount);
      }
    } catch { /* silent */ } finally {
      setNotifLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    fetchNotifications();
    // Poll every 60 seconds
    const iv = setInterval(fetchNotifications, 60_000);
    return () => clearInterval(iv);
  }, [userId, fetchNotifications]);

  // ── Mark single as read ────────────────────────────────────────────────────
  const markRead = async (notif: Notification) => {
    if (!notif.isRead) {
      await fetch(`/api/notifications/${notif._id}`, { method: "PATCH" });
      setNotifications(prev =>
        prev.map(n => n._id === notif._id ? { ...n, isRead: true } : n)
      );
      setUnreadCount(c => Math.max(0, c - 1));
    }
    if (notif.link) {
      setBellOpen(false);
      router.push(notif.link);
    }
  };

  // ── Mark all as read ───────────────────────────────────────────────────────
  const markAllRead = async () => {
    if (!userId || unreadCount === 0) return;
    await fetch("/api/notifications/mark-all-read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  // ── Delete notification ────────────────────────────────────────────────────
  const deleteNotif = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await fetch(`/api/notifications/${id}`, { method: "DELETE" });
    setNotifications(prev => prev.filter(n => n._id !== id));
    setUnreadCount(prev =>
      notifications.find(n => n._id === id && !n.isRead) ? Math.max(0, prev - 1) : prev
    );
  };

  const DROPDOWN_ITEMS = [
    { href: "/trips", label: "My Bookings" },
    { href: "/viewing-requests", label: "Viewing Requests" },
    { href: "/profile", label: "My Profile" },
    { href: "/profile#password", label: "Change Password" },
  ];

  return (
    <nav
      className={`${
        isHero ? "fixed inset-x-0" : "sticky"
      } top-0 z-50 transition-colors duration-300 ${navBg}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">

          {/* Logo */}
      <Link href="/" className="flex items-center gap-2">
        <Image
          src="/rhodes/jluv-stays-wreath-logo.svg"
          alt="Jluv Stays"
          width={160}
          height={70}
          priority
          className="h-12 w-auto object-contain"
        />

        <p className="font-serif text-xl font-bold tracking-tight text-[#1F3A34]">
          Jluv <span className="font-normal italic">Stays</span>
        </p>
      </Link>

          {/* Desktop: nav links + auth, grouped on the right */}
          <div className="hidden md:flex items-center gap-8">

            {/* Nav links */}
            <div className="flex items-center gap-8">
              {NAV_LINKS.map(link => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`font-medium transition ${
                    lightText
                      ? "text-white/90 hover:text-white"
                      : "text-[#1F3A34]/80 hover:text-[#B5532C]"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* Auth */}
            <div className="flex items-center gap-2">
              {session ? (
                <div className="flex items-center gap-2">

                  {/* ── Notification Bell ── */}
                  <div className="relative" ref={bellRef}>
                    <button
                      type="button"
                      onClick={() => {
                        setBellOpen(v => !v);
                        setDropdownOpen(false);
                      }}
                      className={`relative h-10 w-10 flex items-center justify-center rounded-full transition ${
                        lightText
                          ? "text-white/90 hover:text-white hover:bg-white/10"
                          : "text-[#1F3A34]/70 hover:text-[#1F3A34] hover:bg-[#1F3A34]/10"
                      }`}
                      aria-label={
                        unreadCount > 0
                          ? `Notifications, ${unreadCount} unread`
                          : "Notifications"
                      }
                      title="Notifications"
                    >
                      {/* Bell icon */}
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-6 h-6"
                        aria-hidden="true"
                      >
                        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                        <path d="M10 21h4" />
                      </svg>

                      {/* Unread notification badge */}
                      {unreadCount > 0 && (
                        <span className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#FAF5EC]">
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </span>
                      )}
                    </button>

                    {/* Bell dropdown */}
                    {bellOpen && (
                      <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-[#1F3A34]/10 overflow-hidden z-50">

                        {/* Header */}
                        <div className="px-4 py-3 border-b border-[#1F3A34]/10 flex items-center justify-between">
                          <div>
                            <h3 className="font-semibold text-[#1F3A34] text-sm">Notifications</h3>
                            {unreadCount > 0 && (
                              <p className="text-xs text-[#1F3A34]/50">{unreadCount} unread</p>
                            )}
                          </div>
                          {unreadCount > 0 && (
                            <button
                              onClick={markAllRead}
                              className="text-xs text-[#B5532C] hover:opacity-80 font-medium"
                            >
                              Mark all read
                            </button>
                          )}
                        </div>

                        {/* List */}
                        <div className="max-h-80 overflow-y-auto divide-y divide-[#1F3A34]/5">
                          {notifLoading ? (
                            <div className="flex justify-center py-8">
                              <div className="w-5 h-5 border-2 border-[#B5532C] border-t-transparent rounded-full animate-spin" />
                            </div>
                          ) : notifications.length === 0 ? (
                            <div className="py-10 text-center">
                              <p className="text-[#1F3A34]/50 text-sm">No notifications yet.</p>
                            </div>
                          ) : (
                            notifications.map(n => (
                              <div
                                key={n._id}
                                onClick={() => markRead(n)}
                                className={`flex gap-3 px-4 py-3.5 cursor-pointer hover:bg-[#F0E6D3]/40 transition group relative ${
                                  !n.isRead ? "bg-[#F0E6D3]/60" : ""
                                }`}
                              >
                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                  <p className={`text-sm leading-snug ${!n.isRead ? "font-semibold text-[#1F3A34]" : "font-medium text-[#1F3A34]/80"}`}>
                                    {n.title}
                                  </p>
                                  <p className="text-xs text-[#1F3A34]/60 mt-0.5 line-clamp-2">
                                    {n.message}
                                  </p>
                                  <p className="text-[11px] text-[#1F3A34]/40 mt-1">
                                    {timeAgo(n.createdAt)}
                                  </p>
                                </div>

                                {/* Unread dot */}
                                {!n.isRead && (
                                  <div className="w-2 h-2 rounded-full bg-[#B5532C] flex-shrink-0 mt-1.5" />
                                )}

                                {/* Delete button */}
                                <button
                                  onClick={e => deleteNotif(e, n._id)}
                                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 text-[#1F3A34]/30 hover:text-red-500 transition px-1.5 py-0.5 rounded text-xs"
                                  aria-label="Delete notification"
                                >
                                  Remove
                                </button>
                              </div>
                            ))
                          )}
                        </div>

                        {/* Footer */}
                        {notifications.length > 0 && (
                          <div className="border-t border-[#1F3A34]/10 px-4 py-2.5 text-center">
                            <Link
                              href="/notifications"
                              onClick={() => setBellOpen(false)}
                              className="text-xs text-[#B5532C] hover:opacity-80 font-medium"
                            >
                              View all notifications →
                            </Link>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* ── Avatar + Dropdown ── */}
                  <div className="relative" ref={dropdownRef}>
                    <button
                      onClick={() => { setDropdownOpen(v => !v); setBellOpen(false); }}
                      className={`flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-full border transition-all duration-150 ${
                        lightText
                          ? "border-white/40 bg-white/10 backdrop-blur-sm hover:bg-white/20"
                          : "border-[#1F3A34]/20 bg-white hover:border-[#B5532C] hover:shadow-sm"
                      }`}
                    >
                      {photo ? (
                        <Image src={photo} alt={name} width={32} height={32} className="w-8 h-8 rounded-full object-cover ring-2 ring-[#1F3A34]/15" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#1F3A34] flex items-center justify-center text-[#FAF5EC] text-sm font-semibold ring-2 ring-[#1F3A34]/15">
                          {name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span
                        className={`text-sm font-medium max-w-[100px] truncate ${
                          lightText ? "text-white" : "text-[#1F3A34]"
                        }`}
                      >
                        {name.split(" ")[0]}
                      </span>
                    </button>

                    {/* Avatar dropdown */}
                    {dropdownOpen && (
                      <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-[#1F3A34]/10 overflow-hidden z-50">
                        {/* User info */}
                        <div className="px-4 py-3.5 bg-[#FAF5EC] border-b border-[#1F3A34]/10 flex items-center gap-3">
                          {photo ? (
                            <Image src={photo} alt={name} width={36} height={36} className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-[#1F3A34] flex items-center justify-center text-[#FAF5EC] text-sm font-semibold flex-shrink-0">
                              {name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#1F3A34] truncate">{name}</p>
                            <p className="text-xs text-[#1F3A34]/50 truncate">{session.user?.email}</p>
                          </div>
                        </div>

                        {/* Menu items */}
                        <div className="py-1.5">
                          {DROPDOWN_ITEMS.map(item => (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => setDropdownOpen(false)}
                              className="flex items-center gap-3 px-4 py-2.5 text-sm text-[#1F3A34]/80 hover:bg-[#F0E6D3]/60 hover:text-[#B5532C] transition-colors"
                            >
                              {item.label}
                            </Link>
                          ))}
                        </div>

                        {/* Sign out */}
                        <div className="border-t border-[#1F3A34]/10 py-1.5">
                          <button
                            onClick={() => signOut({ callbackUrl: "/" })}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors"
                          >
                            Sign Out
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <Link
                    href="/login"
                    className={`px-4 py-2 text-sm font-medium transition ${
                      lightText
                        ? "text-white/90 hover:text-white"
                        : "text-[#1F3A34] hover:text-[#B5532C]"
                    }`}
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className={`px-4 py-2 text-sm font-medium rounded-full hover:opacity-90 transition ${
                      lightText
                        ? "bg-[#FAF5EC] text-[#1F2D2A]"
                        : "bg-[#B5532C] text-white"
                    }`}
                  >
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Mobile hamburger (three lines, turns into an X when open) */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className={`md:hidden p-2 rounded-lg transition ${
              lightText
                ? "text-white hover:bg-white/10"
                : "text-[#1F3A34] hover:bg-[#1F3A34]/10"
            }`}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            <svg
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              {menuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {/* ── Mobile Menu ── */}
        {menuOpen && (
          <div className="md:hidden py-4 border-t border-[#1F3A34]/10 space-y-1 max-h-[calc(100vh-4rem)] overflow-y-auto">
            {NAV_LINKS.map(link => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="block text-[#1F3A34]/80 hover:text-[#B5532C] py-2.5 px-2 font-medium rounded-lg hover:bg-[#F0E6D3]/60 transition"
              >
                {link.label}
              </Link>
            ))}

            {session ? (
              <>
                {/* Mobile user info */}
                <div className="flex items-center gap-3 px-2 py-3 mt-1 border-t border-[#1F3A34]/10">
                  {photo ? (
                    <Image src={photo} alt={name} width={40} height={40} className="w-10 h-10 rounded-full object-cover" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#1F3A34] flex items-center justify-center text-[#FAF5EC] font-semibold">
                      {name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-semibold text-[#1F3A34]">{name}</p>
                    <p className="text-xs text-[#1F3A34]/50">{session.user?.email}</p>
                  </div>
                  {/* Mobile notification badge */}
                  {unreadCount > 0 && (
                    <Link
                      href="/notifications"
                      onClick={() => setMenuOpen(false)}
                      className="ml-auto flex items-center gap-1.5 px-2.5 py-1 bg-red-50 text-red-500 rounded-full text-xs font-semibold"
                    >
                      {unreadCount} new
                    </Link>
                  )}
                </div>

                {DROPDOWN_ITEMS.map(item => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 text-[#1F3A34]/80 hover:text-[#B5532C] py-2.5 px-2 font-medium rounded-lg hover:bg-[#F0E6D3]/60 transition"
                  >
                    {item.label}
                  </Link>
                ))}

                <Link
                  href="/notifications"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 text-[#1F3A34]/80 hover:text-[#B5532C] py-2.5 px-2 font-medium rounded-lg hover:bg-[#F0E6D3]/60 transition"
                >
                  Notifications
                  {unreadCount > 0 && (
                    <span className="ml-auto bg-red-500 text-white text-[10px] font-semibold rounded-full w-5 h-5 flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </Link>

                <button
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="w-full flex items-center gap-3 text-red-500 py-2.5 px-2 font-medium rounded-lg hover:bg-red-50 transition"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="pt-2 border-t border-[#1F3A34]/10 space-y-2">
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="block text-[#1F3A34]/80 hover:text-[#B5532C] py-2.5 px-2 font-medium rounded-lg hover:bg-[#F0E6D3]/60 transition"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="block py-2.5 px-4 bg-[#1F3A34] text-white rounded-full font-medium text-center hover:opacity-90 transition"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}