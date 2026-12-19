// room-booking/app/(pages)/admin/check-in-out/page.tsx

"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type BookingStatus = "pending" | "confirmed" | "cancelled" | "completed";

type RentalType = "long_term" | "mid_term" | "short_term";

interface Booking {
  _id: string;

  rentalType: RentalType;

  tenant?: {
    _id?: string;
    name?: string;
    email?: string;
    phone?: string;
  } | null;

  unit?: {
    _id?: string;
    title?: string;
    Space_name?: string;
    Space_id?: string;
    pricePerMonth?: number;
    images?: string[];
    rentalType?: RentalType;
  } | null;

  room?: {
    _id?: string;
    label?: string;
    pricePerMonth?: number;
    pricePerNight?: number;
    images?: string[];
  } | null;

  moveInDate: string;
  moveOutDate: string;

  // Current booking schema
  pricePerMonth?: number;

  // Legacy fields, retained for older bookings
  price?: number;
  priceUnit?: "month" | "night";

  currency: string;

  status: BookingStatus;

  createdAt?: string;
  updatedAt?: string;
}

type Tab = "arrivals" | "departures" | "inhouse";

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────

// Table grid lines, same as the Units and Rooms pages: every cell has a right
// border (except the last in its row) and every body row has a bottom border
// (except the last row). The outer frame comes from the wrapper.
const TH_CLASS =
  "px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[#D4BF9B] border-r border-white/15 last:border-r-0 whitespace-nowrap";
const TD_CLASS =
  "px-6 py-4 align-middle border-r border-[#1F3A34]/15 last:border-r-0";

const TABLE_HEADERS = [
  "Guest",
  "Accommodation",
  "Rental",
  "Move-in",
  "Move-out",
  "Price",
  "Status",
];

// ─────────────────────────────────────────────────────────────────────────────
// Icons
// ─────────────────────────────────────────────────────────────────────────────

function SvgIcon({
  size = 20,
  children,
}: {
  size?: number;
  children: React.ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const Icons = {
  Arrival: () => (
    <SvgIcon>
      <path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" />
    </SvgIcon>
  ),
  Departure: () => (
    <SvgIcon>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
    </SvgIcon>
  ),
  InHouse: () => (
    <SvgIcon>
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
      <path d="M9 21V12h6v9" />
    </SvgIcon>
  ),
  Info: () => (
    <SvgIcon size={16}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </SvgIcon>
  ),
};

// ─────────────────────────────────────────────────────────────────────────────
// Date helpers
// ─────────────────────────────────────────────────────────────────────────────

// Today's calendar day in the viewer's own timezone, as "YYYY-MM-DD".
function localDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// A booking's calendar day as "YYYY-MM-DD".
//
// Booking dates come from <input type="date"> ("2026-08-20") and are stored
// as UTC midnight, so the calendar day is the UTC date. Reading them in local
// time shifts them back a day for anyone west of UTC (Chicago staff would see
// every arrival one day early).
function storedDayKey(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  // timeZone: "UTC" shows the stored calendar day, whatever the viewer's zone.
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-US")}`;
  }
}

function getBookingPrice(booking: Booking): number {
  const amount =
    booking.pricePerMonth ??
    booking.unit?.pricePerMonth ??
    booking.room?.pricePerMonth ??
    booking.price ??
    0;

  return Number(amount) || 0;
}

function getBookingPriceUnit(booking: Booking): string {
  // The current JluvStays pricing model uses monthly rates.
  // Preserve the old unit only for legacy bookings.
  return booking.priceUnit || "month";
}

// ─────────────────────────────────────────────────────────────────────────────
// Booking helpers
// ─────────────────────────────────────────────────────────────────────────────

function getGuestName(booking: Booking): string {
  return booking.tenant?.name || "Unknown guest";
}

function getGuestEmail(booking: Booking): string {
  return booking.tenant?.email || "No email";
}

function getGuestPhone(booking: Booking): string {
  return booking.tenant?.phone || "";
}

function getAccommodationName(booking: Booking): string {
  if (booking.unit) return booking.unit.title || "Unit";
  if (booking.room) return booking.room.label || "Room";
  return "Accommodation";
}

function getRentalLabel(rentalType: RentalType): string {
  switch (rentalType) {
    case "short_term":
      return "Short-term";
    case "mid_term":
      return "Mid-term";
    case "long_term":
      return "Long-term";
    default:
      return rentalType;
  }
}

function getAccommodationType(booking: Booking): string {
  if (booking.rentalType === "short_term") return "Room";
  if (booking.rentalType === "long_term") return "Long-term unit";
  if (booking.rentalType === "mid_term") return "Mid-term unit";
  return "Accommodation";
}

// ─────────────────────────────────────────────────────────────────────────────
// Avatar
// ─────────────────────────────────────────────────────────────────────────────

function Avatar({ name }: { name: string }) {
  const initial = name?.trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="w-10 h-10 rounded-full bg-[#1F3A34] text-[#D4BF9B] flex items-center justify-center flex-shrink-0 font-semibold text-sm">
      {initial}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Status badge
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_STYLE: Record<BookingStatus, { badge: string; dot: string }> = {
  pending: {
    badge: "bg-[#D4BF9B]/30 text-[#6B4E16] border-[#D4BF9B]",
    dot: "bg-[#B8923A]",
  },
  confirmed: {
    badge: "bg-[#1F3A34]/10 text-[#1F3A34] border-[#1F3A34]/20",
    dot: "bg-[#1F3A34]",
  },
  cancelled: {
    badge: "bg-red-50 text-red-700 border-red-200",
    dot: "bg-red-500",
  },
  completed: {
    badge: "bg-[#F0E6D3] text-[#1F3A34]/70 border-[#1F3A34]/10",
    dot: "bg-[#1F3A34]/40",
  },
};

function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const style = STATUS_STYLE[status] ?? STATUS_STYLE.completed;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold capitalize whitespace-nowrap ${style.badge}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      {status}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function StaffCheckinPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("arrivals");

  // Set after mount: the server and the browser can be on different days, so
  // rendering the date during SSR can cause a hydration mismatch.
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
  }, []);

  // ──────────────────────────────────────────────────────────────────────────
  // Fetch bookings
  // ──────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    let mounted = true;

    const fetchBookings = async () => {
      try {
        setLoading(true);

        const response = await fetch("/api/bookings", {
          method: "GET",
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(`Failed to fetch bookings (${response.status})`);
        }

        const data = await response.json();

        if (!data.success) {
          throw new Error(data.message || "Failed to fetch bookings");
        }

        const bookingData: Booking[] = Array.isArray(data.data) ? data.data : [];

        if (mounted) {
          setBookings(bookingData);
        }
      } catch (error) {
        console.error("Failed to load check-in/check-out bookings:", error);

        if (mounted) {
          toast.error("Failed to load bookings");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchBookings();

    return () => {
      mounted = false;
    };
  }, []);

  // ──────────────────────────────────────────────────────────────────────────
  // ONLY CONFIRMED BOOKINGS
  //
  // This intentionally does NOT check the user's role. A Booking stores the
  // person who booked as tenant: ObjectId -> User, so everyone with a booking
  // can appear here, whatever their User.role is.
  // ──────────────────────────────────────────────────────────────────────────

  const todayKey = now ? localDayKey(now) : "";

  const { arrivals, departures, inhouse } = useMemo(() => {
    const confirmed = bookings.filter(booking => booking.status === "confirmed");

    if (!todayKey) {
      return {
        arrivals: [] as Booking[],
        departures: [] as Booking[],
        inhouse: [] as Booking[],
      };
    }

    return {
      // Move-in date is today
      arrivals: confirmed.filter(
        booking => storedDayKey(booking.moveInDate) === todayKey
      ),

      // Move-out date is today
      departures: confirmed.filter(
        booking => storedDayKey(booking.moveOutDate) === todayKey
      ),

      // moveIn <= today AND moveOut > today. A guest leaving today is a
      // departure, not in-house.
      inhouse: confirmed.filter(booking => {
        const moveIn = storedDayKey(booking.moveInDate);
        const moveOut = storedDayKey(booking.moveOutDate);

        return moveIn !== "" && moveOut !== "" && moveIn <= todayKey && moveOut > todayKey;
      }),
    };
  }, [bookings, todayKey]);

  const lists: Record<Tab, Booking[]> = { arrivals, departures, inhouse };
  const currentBookings = lists[tab];

  const summary: { key: Tab; label: string; tabLabel: string; icon: React.ReactNode }[] = [
    {
      key: "arrivals",
      label: "Arriving today",
      tabLabel: "Arrivals",
      icon: <Icons.Arrival />,
    },
    {
      key: "departures",
      label: "Departing today",
      tabLabel: "Departures",
      icon: <Icons.Departure />,
    },
    {
      key: "inhouse",
      label: "Currently in-house",
      tabLabel: "In-house",
      icon: <Icons.InHouse />,
    },
  ];

  // In the table, highlight the date that matters for the current tab.
  const highlightMoveIn = tab === "arrivals";
  const highlightMoveOut = tab === "departures" || tab === "inhouse";

  // ──────────────────────────────────────────────────────────────────────────
  // Render
  // (Toasts come from the <Toaster /> already in app/layout.tsx. A second
  // <Toaster /> on this page showed every toast twice.)
  // ──────────────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div>
        <h1 className="font-serif font-normal text-3xl tracking-[-0.01em] text-[#1F3A34]">
          Check-in / Check-out
        </h1>

        <p className="text-[#1F3A34]/70 text-sm mt-1 min-h-5">
          {now &&
            `Today · ${now.toLocaleDateString("en-US", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}`}
        </p>
      </div>

      {/* ── Summary cards (they also switch the tab) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {summary.map(item => {
          const active = tab === item.key;
          const count = lists[item.key].length;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              aria-pressed={active}
              className={`text-left rounded-2xl border p-5 transition ${
                active
                  ? "bg-[#1F3A34] border-[#1F3A34] shadow-md"
                  : "bg-white border-[#1F3A34]/10 shadow-sm hover:shadow-md"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p
                    className={`font-serif text-4xl leading-none ${
                      active ? "text-[#FAF5EC]" : "text-[#1F3A34]"
                    }`}
                  >
                    {loading || !now ? "—" : count}
                  </p>

                  <p
                    className={`text-sm mt-2 ${
                      active ? "text-[#FAF5EC]/80" : "text-[#1F3A34]/70"
                    }`}
                  >
                    {item.label}
                  </p>
                </div>

                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    active
                      ? "bg-white/10 text-[#D4BF9B]"
                      : "bg-[#1F3A34]/10 text-[#1F3A34]"
                  }`}
                >
                  {item.icon}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-1 bg-[#1F3A34]/10 rounded-full p-1 w-fit flex-wrap">
        {summary.map(item => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            aria-pressed={tab === item.key}
            className={`px-4 py-2 rounded-full text-sm font-medium transition ${
              tab === item.key
                ? "bg-[#1F3A34] text-[#FAF5EC] shadow-sm"
                : "text-[#1F3A34]/70 hover:text-[#1F3A34]"
            }`}
          >
            {item.tabLabel} ({lists[item.key].length})
          </button>
        ))}
      </div>

      {/* ── Booking table ── */}
      {loading || !now ? (
        <div className="bg-white rounded-2xl border border-[#1F3A34]/10 shadow-sm">
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-2 border-[#B5532C] border-t-transparent rounded-full animate-spin" />
          </div>
        </div>
      ) : currentBookings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#1F3A34]/10 shadow-sm py-20 text-center px-6">
          <h2 className="font-serif font-normal text-2xl text-[#1F3A34] mb-2">
            {tab === "arrivals" && "No confirmed arrivals today"}
            {tab === "departures" && "No confirmed departures today"}
            {tab === "inhouse" && "No confirmed guests in-house"}
          </h2>

          <p className="text-[#1F3A34]/70 text-sm">
            Only confirmed bookings are shown here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="bg-[#1F3A34]">
                  {TABLE_HEADERS.map(header => (
                    <th key={header} scope="col" className={TH_CLASS}>
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {currentBookings.map(booking => {
                  const guestName = getGuestName(booking);
                  const phone = getGuestPhone(booking);

                  return (
                    <tr
                      key={booking._id}
                      className="border-b border-[#1F3A34]/15 last:border-b-0 hover:bg-[#FAF5EC] transition"
                    >
                      {/* Guest */}
                      <td className={TD_CLASS}>
                        <div className="flex items-center gap-3">
                          <Avatar name={guestName} />

                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#1F3A34] whitespace-nowrap">
                              {guestName}
                            </p>

                            <p
                              className="max-w-[200px] truncate text-xs text-[#1F3A34]/60"
                              title={getGuestEmail(booking)}
                            >
                              {getGuestEmail(booking)}
                            </p>

                            {phone && (
                              <p className="text-xs text-[#1F3A34]/60">{phone}</p>
                            )}

                            <p
                              className="mt-0.5 font-mono text-[10px] text-[#1F3A34]/40"
                              title={`Booking ID: ${booking._id}`}
                            >
                              #{booking._id.slice(-6)}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Accommodation */}
                      <td className={TD_CLASS}>
                        <p className="text-sm font-medium text-[#1F3A34]">
                          {getAccommodationName(booking)}
                        </p>

                        <p className="text-xs text-[#1F3A34]/60">
                          {getAccommodationType(booking)}
                        </p>
                      </td>

                      {/* Rental type */}
                      <td className={TD_CLASS}>
                        <span className="inline-flex px-2.5 py-1 rounded-full bg-[#1F3A34]/10 text-[#1F3A34] text-xs font-semibold whitespace-nowrap">
                          {getRentalLabel(booking.rentalType)}
                        </span>
                      </td>

                      {/* Move-in */}
                      <td
                        className={`${TD_CLASS} text-sm whitespace-nowrap ${
                          highlightMoveIn
                            ? "font-semibold text-[#B5532C]"
                            : "text-[#1F3A34]"
                        }`}
                      >
                        {formatDate(booking.moveInDate)}
                      </td>

                      {/* Move-out */}
                      <td
                        className={`${TD_CLASS} text-sm whitespace-nowrap ${
                          highlightMoveOut
                            ? "font-semibold text-[#B5532C]"
                            : "text-[#1F3A34]"
                        }`}
                      >
                        {formatDate(booking.moveOutDate)}
                      </td>

                      {/* Price */}
                      <td className={`${TD_CLASS} text-sm text-[#1F3A34] whitespace-nowrap`}>
                        <span className="font-semibold">
                          {formatMoney(
                            getBookingPrice(booking),
                            booking.currency || "USD"
                          )}
                        </span>

                        <span className="text-[#1F3A34]/50">
                          /{getBookingPriceUnit(booking)}
                        </span>
                      </td>

                      {/* Status */}
                      <td className={TD_CLASS}>
                        <BookingStatusBadge status={booking.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Information box ── */}
      {!loading && (
        <div className="rounded-2xl border border-[#B5532C]/30 bg-[#F0E6D3] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#1F3A34] text-[#D4BF9B] flex items-center justify-center flex-shrink-0">
              <Icons.Info />
            </div>

            <div>
              <p className="text-sm font-semibold text-[#1F3A34]">
                Check-in / Check-out information
              </p>

              <p className="text-xs text-[#3C4A46] mt-1 leading-relaxed">
                Arrivals and departures are determined from the booking&apos;s{" "}
                <strong>move-in</strong> and <strong>move-out</strong> dates.
                Only bookings with a <strong>confirmed</strong> status are
                included. A guest is considered in-house when their move-in
                date has started and their move-out date has not yet been
                reached.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}