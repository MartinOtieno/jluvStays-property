// room-booking/app/(pages)/admin/page.tsx

"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import Link from "next/link";

// ─── Types ────────────────────────────────────────────────────────────────────

interface StatCard {
  label: string;
  value: string | number;
  sub: string;
  color: string;
  icon: React.ReactNode;
}

interface UnitApiShape {
  _id: string;
  status: "active" | "inactive" | "archived";
}

interface RoomApiShape {
  _id: string;
  status: "active" | "inactive";
  currentTenant: string | null;
}

interface BookingListItem {
  _id: string;
  status: string;
  rentalType: "long_term" | "mid_term" | "short_term";
  moveInDate: string;
  tenant?: { name?: string };
  unit?: { title?: string };
  room?: { label?: string };
  createdAt: string;
}

// NOTE: I don't have your ViewingRequest model, so these field names are
// guesses (name, user, unit, room, preferredDate, date). Verify them against
// your schema. Every field except _id/status/createdAt is optional on purpose.
interface ViewingRequestItem {
  _id: string;
  status: string;
  createdAt: string;
  name?: string;
  user?: { name?: string };
  unit?: { title?: string };
  room?: { label?: string };
  preferredDate?: string;
  date?: string;
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function SvgIcon({
  size = 20,
  strokeWidth = 1.8,
  children,
}: {
  size?: number;
  strokeWidth?: number;
  children: React.ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const Icons = {
  Units: () => (
    <SvgIcon>
      <path d="M4 21V7l8-4 8 4v14" />
      <path d="M9 21v-6h6v6M4 11h16" />
    </SvgIcon>
  ),
  Rooms: () => (
    <SvgIcon>
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
      <path d="M9 21V12h6v9" />
    </SvgIcon>
  ),
  Bookings: () => (
    <SvgIcon>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </SvgIcon>
  ),
  Users: () => (
    <SvgIcon>
      <circle cx="9" cy="7" r="4" />
      <path d="M3 21v-2a4 4 0 014-4h4a4 4 0 014 4v2" />
      <path d="M16 3.13a4 4 0 010 7.75M21 21v-2a4 4 0 00-3-3.87" />
    </SvgIcon>
  ),
  Viewings: () => (
    <SvgIcon>
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
    </SvgIcon>
  ),
  Clock: () => (
    <SvgIcon size={14} strokeWidth={2}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </SvgIcon>
  ),
  Check: () => (
    <SvgIcon size={14} strokeWidth={2.5}>
      <path d="M5 13l4 4L19 7" />
    </SvgIcon>
  ),
  X: () => (
    <SvgIcon size={14} strokeWidth={2.5}>
      <path d="M18 6L6 18M6 6l12 12" />
    </SvgIcon>
  ),
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const RENTAL_TYPE_LABEL: Record<string, string> = {
  long_term: "Long Term",
  mid_term: "Mid Term",
  short_term: "Short Term",
};

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
    pending: {
      label: "Pending",
      cls: "bg-[#D4BF9B]/30 text-[#6B4E16]",
      icon: <Icons.Clock />,
    },
    confirmed: {
      label: "Confirmed",
      cls: "bg-[#1F3A34]/10 text-[#1F3A34]",
      icon: <Icons.Check />,
    },
    approved: {
      label: "Approved",
      cls: "bg-[#1F3A34]/10 text-[#1F3A34]",
      icon: <Icons.Check />,
    },
    cancelled: {
      label: "Cancelled",
      cls: "bg-red-50 text-red-700",
      icon: <Icons.X />,
    },
  };

  const meta = map[status] ?? {
    label: status.replace(/_/g, " "),
    cls: "bg-[#1F3A34]/5 text-[#1F3A34]/70 capitalize",
    icon: null,
  };

  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${meta.cls}`}
    >
      {meta.icon}
      {meta.label}
    </span>
  );
}

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-[#1F3A34]/10 rounded-lg ${className}`} />;
}

// A booking's "listing" is either its unit (long/mid term) or its room
// (short term), never both. Falls back gracefully if neither is populated.
function bookingListingName(b: BookingListItem): string {
  return b.unit?.title ?? b.room?.label ?? "Listing";
}

// Fetches one list endpoint. A failing endpoint returns [] instead of
// breaking the whole dashboard.
async function getList<T>(url: string): Promise<T[]> {
  try {
    const res = await fetch(url);
    const json = await res.json();
    return json?.success && Array.isArray(json.data) ? (json.data as T[]) : [];
  } catch (err) {
    console.error(`[admin overview] ${url} failed`, err);
    return [];
  }
}

const QUICK_ACTIONS = [
  { label: "View Units", href: "/admin/units", primary: true },
  { label: "View Rooms", href: "/admin/rooms", primary: false },
  { label: "View all bookings", href: "/admin/bookings", primary: false },
  { label: "Manage staff", href: "/admin/staff", primary: false },
  { label: "View reports", href: "/admin/reports", primary: false },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminOverviewPage() {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    totalUnits: 0,
    availableUnits: 0,
    totalRooms: 0,
    availableRooms: 0,
    totalBookings: 0,
    pendingBookings: 0,
    totalUsers: 0,
    pendingViewings: 0,
  });

  const [recentBookings, setRecentBookings] = useState<BookingListItem[]>([]);
  const [recentViewings, setRecentViewings] = useState<ViewingRequestItem[]>([]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const [unitList, roomList, bookingList, userList, viewingList] =
        await Promise.all([
          getList<UnitApiShape>("/api/units?status=all"),
          getList<RoomApiShape>("/api/rooms?status=all"),
          getList<BookingListItem>("/api/bookings"),
          getList<unknown>("/api/users"),
          getList<ViewingRequestItem>("/api/viewing-request"),
        ]);

      if (cancelled) return;

      setStats({
        totalUnits: unitList.length,
        availableUnits: unitList.filter(u => u.status === "active").length,
        totalRooms: roomList.length,
        // "Available" here means listed and not currently assigned a
        // tenant, the same heuristic used on the public listings pages.
        // It's a point-in-time signal, not a real date-range availability
        // check (that only happens via Booking.hasOverlap when actual
        // dates are supplied).
        availableRooms: roomList.filter(
          r => r.status === "active" && r.currentTenant === null
        ).length,
        totalBookings: bookingList.length,
        pendingBookings: bookingList.filter(b => b.status === "pending").length,
        totalUsers: userList.length,
        pendingViewings: viewingList.filter(v => v.status === "pending").length,
      });

      const newestFirst = <T extends { createdAt: string }>(a: T, b: T) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

      setRecentBookings([...bookingList].sort(newestFirst).slice(0, 5));
      setRecentViewings([...viewingList].sort(newestFirst).slice(0, 5));
      setLoading(false);
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = session?.user?.name?.split(" ")[0] ?? "there";

  const statCards: StatCard[] = [
    {
      label: "Total Units",
      value: stats.totalUnits,
      sub: `${stats.availableUnits} active`,
      color: "bg-[#1F3A34]/10 text-[#1F3A34]",
      icon: <Icons.Units />,
    },
    {
      label: "Total Rooms",
      value: stats.totalRooms,
      sub: `${stats.availableRooms} available`,
      color: "bg-[#B5532C]/10 text-[#B5532C]",
      icon: <Icons.Rooms />,
    },
    {
      label: "Total Bookings",
      value: stats.totalBookings,
      sub: `${stats.pendingBookings} pending`,
      color: "bg-[#D4BF9B]/30 text-[#1F3A34]",
      icon: <Icons.Bookings />,
    },
    {
      label: "Registered Users",
      value: stats.totalUsers,
      sub: "All time",
      color: "bg-[#1F3A34]/10 text-[#1F3A34]",
      icon: <Icons.Users />,
    },
    {
      label: "Viewing Requests",
      value: stats.pendingViewings,
      sub: "Awaiting review",
      color: "bg-[#B5532C]/10 text-[#B5532C]",
      icon: <Icons.Viewings />,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* ── Header ── */}
      <div>
        <h1 className="font-serif font-normal text-3xl md:text-4xl leading-tight tracking-[-0.01em] text-[#1F3A34]">
          Good {getGreeting()}, {firstName}
        </h1>
        <p className="text-[#1F3A34]/70 text-sm md:text-base mt-1.5">
          Here&apos;s what&apos;s happening with Jluv Stays today.
        </p>
      </div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card, i) => (
          <div
            key={card.label}
            className={`bg-white rounded-2xl border border-[#1F3A34]/10 shadow-sm p-5 flex flex-col gap-4 ${
              // 5 cards in a 2-column grid: let the last one span the row on phones
              i === statCards.length - 1 ? "col-span-2 lg:col-span-1" : ""
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.color}`}
            >
              {card.icon}
            </div>

            <div>
              {loading ? (
                <Skeleton className="h-9 w-16" />
              ) : (
                <p className="font-serif text-4xl leading-none text-[#1F3A34]">
                  {card.value}
                </p>
              )}

              <p className="text-sm font-medium text-[#1F3A34] mt-2">
                {card.label}
              </p>

              {loading ? (
                <Skeleton className="h-3.5 w-24 mt-1.5" />
              ) : (
                <p className="text-xs text-[#1F3A34]/60 mt-0.5">{card.sub}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ── Recent Activity ── */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Bookings */}
        <div className="bg-white rounded-2xl border border-[#1F3A34]/10 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1F3A34]/10 flex items-center justify-between">
            <h2 className="font-serif font-normal text-xl tracking-[-0.01em] text-[#1F3A34]">
              Recent Bookings
            </h2>
            <Link
              href="/admin/bookings"
              className="text-xs text-[#B5532C] hover:underline font-medium"
            >
              View all
            </Link>
          </div>

          <div className="divide-y divide-[#1F3A34]/5">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="px-6 py-3.5 flex items-center gap-3">
                  <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
              ))
            ) : recentBookings.length === 0 ? (
              <p className="px-6 py-8 text-center text-[#1F3A34]/50 text-sm">
                No bookings yet
              </p>
            ) : (
              recentBookings.map(b => (
                <div
                  key={b._id}
                  className="px-6 py-3.5 flex items-center gap-3 hover:bg-[#FAF5EC] transition"
                >
                  <div className="w-8 h-8 rounded-full bg-[#1F3A34] text-[#D4BF9B] font-semibold text-xs flex items-center justify-center flex-shrink-0">
                    {(b.tenant?.name ?? "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#1F3A34] truncate">
                      {b.tenant?.name ?? "Guest"}
                    </p>
                    <p className="text-xs text-[#1F3A34]/55 truncate">
                      {bookingListingName(b)} &middot;{" "}
                      {RENTAL_TYPE_LABEL[b.rentalType] ?? b.rentalType} &middot;{" "}
                      {formatDate(b.moveInDate)}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Viewing Requests */}
        <div className="bg-white rounded-2xl border border-[#1F3A34]/10 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1F3A34]/10 flex items-center justify-between">
            <h2 className="font-serif font-normal text-xl tracking-[-0.01em] text-[#1F3A34]">
              Viewing Requests
            </h2>
            <Link
              href="/admin/viewing-requests"
              className="text-xs text-[#B5532C] hover:underline font-medium"
            >
              View all
            </Link>
          </div>

          <div className="divide-y divide-[#1F3A34]/5">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="px-6 py-3.5 flex items-center gap-3">
                  <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
              ))
            ) : recentViewings.length === 0 ? (
              <p className="px-6 py-8 text-center text-[#1F3A34]/50 text-sm">
                No viewing requests yet
              </p>
            ) : (
              recentViewings.map(v => (
                <div
                  key={v._id}
                  className="px-6 py-3.5 flex items-center gap-3 hover:bg-[#FAF5EC] transition"
                >
                  <div className="w-8 h-8 rounded-full bg-[#B5532C]/10 text-[#B5532C] font-semibold text-xs flex items-center justify-center flex-shrink-0">
                    {(v.name ?? v.user?.name ?? "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#1F3A34] truncate">
                      {v.name ?? v.user?.name ?? "Visitor"}
                    </p>
                    <p className="text-xs text-[#1F3A34]/55 truncate">
                      {v.unit?.title ?? v.room?.label ?? "Listing"} &middot;{" "}
                      {formatDate(v.preferredDate ?? v.date ?? v.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ── Quick Actions ── */}
      <div className="bg-white rounded-2xl border border-[#1F3A34]/10 shadow-sm p-6">
        <h2 className="font-serif font-normal text-xl tracking-[-0.01em] text-[#1F3A34] mb-4">
          Quick actions
        </h2>
        <div className="flex flex-wrap gap-3">
          {QUICK_ACTIONS.map(action => (
            <Link
              key={action.href}
              href={action.href}
              className={`px-5 py-2.5 rounded-full text-sm font-medium text-white hover:opacity-90 transition ${
                action.primary ? "bg-[#B5532C]" : "bg-[#1F3A34]"
              }`}
            >
              {action.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Utils ────────────────────────────────────────────────────────────────────

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

function formatDate(raw: string | undefined) {
  if (!raw) return "—";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}