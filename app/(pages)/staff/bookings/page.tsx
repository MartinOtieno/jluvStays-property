// room-booking/app/(pages)/admin/bookings/page.tsx

"use client";

import { useEffect, useState, Fragment } from "react";

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

interface Booking {
  _id: string;

  rentalType: "long_term" | "mid_term" | "short_term";

  unit?: {
    _id?: string;
    title?: string;
    Space_name?: string;
    Space_id?: string;
  } | null;

  room?: {
    _id?: string;
    label?: string;
  } | null;

  tenant: {
    _id?: string;
    name: string;
    email: string;
    phone?: string;
  };

  moveInDate: string;
  moveOutDate: string;

  // Newer bookings carry price + priceUnit; older ones only pricePerMonth.
  price?: number;
  priceUnit?: "month" | "night";
  pricePerMonth?: number;
  currency: "USD" | "KES" | "EUR" | "GBP";

  status: "pending" | "confirmed" | "cancelled" | "completed";

  createdAt: string;
}

type FilterStatus =
  | "all"
  | "pending"
  | "confirmed"
  | "cancelled"
  | "completed";

interface ApiResult {
  success?: boolean;
  message?: string;
  error?: string;
}

// ─────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────

const LIMIT = 10;

const RENTAL_TYPE_LABEL: Record<Booking["rentalType"], string> = {
  long_term: "Long Term",
  mid_term: "Mid Term",
  short_term: "Short Term",
};

// ─────────────────────────────────────────────
// Style tokens
// ─────────────────────────────────────────────

const INPUT_CLASS =
  "w-full px-4 py-2.5 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";

const TH_CLASS =
  "px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[#D4BF9B] border-r border-white/15 last:border-r-0";

const TD_CLASS =
  "px-5 py-4 border-r border-[#1F3A34]/15 last:border-r-0";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5532C] focus-visible:ring-offset-2";

const PILL_BTN = `inline-flex items-center justify-center h-8 px-3 rounded-full border text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`;

const STATUS_STYLES: Record<Booking["status"], string> = {
  pending: "bg-[#D4BF9B]/30 text-[#6B4E16]",
  confirmed: "bg-[#1F3A34]/10 text-[#1F3A34]",
  cancelled: "bg-red-50 text-red-700",
  completed: "bg-blue-50 text-blue-700",
};

const STATUS_DOT: Record<Booking["status"], string> = {
  pending: "bg-[#6B4E16]",
  confirmed: "bg-[#1F3A34]",
  cancelled: "bg-red-600",
  completed: "bg-blue-600",
};

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

// Move-in and move-out dates come from <input type="date"> and are stored as
// UTC midnight, so show the stored calendar day. Reading them in local time
// shows the previous day for anyone west of UTC (for example Chicago staff).
const formatDay = (date: string) => {
  if (!date) return "—";

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("en-US", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

// createdAt is a real moment in time, so that one is shown in local time.
const formatTimestamp = (date: string) => {
  if (!date) return "—";

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const listingName = (booking: Booking) =>
  booking.unit?.title ??
  booking.unit?.Space_name ??
  booking.unit?.Space_id ??
  booking.room?.label ??
  "Listing";

const formatPrice = (price: number, currency: string) => {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(Number(price || 0));
  } catch {
    return `${currency || "USD"} ${Number(price || 0).toLocaleString()}`;
  }
};

const bookingRate = (booking: Booking) =>
  Number(booking.price ?? booking.pricePerMonth ?? 0);

const bookingRateUnit = (booking: Booking) => booking.priceUnit ?? "month";

// Reads a response body without throwing when it isn't JSON (for example an
// HTML error page from a route that crashed).
async function readJson(response: Response): Promise<ApiResult | null> {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text) as ApiResult;
  } catch {
    return null;
  }
}

// Turns a failed response into a message that says what actually went wrong.
function describeFailure(response: Response, result: ApiResult | null) {
  const reason = result?.message || result?.error;

  if (reason) return `${reason} (HTTP ${response.status})`;

  if (response.status === 401 || response.status === 403) {
    return `You don't have permission to change this booking (HTTP ${response.status}).`;
  }

  if (response.status === 404 || response.status === 405) {
    return `The server has no PATCH handler for /api/bookings/[id] (HTTP ${response.status}).`;
  }

  return `The server couldn't update this booking (HTTP ${response.status}).`;
}

// ─────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<FilterStatus>("all");

  const [search, setSearch] = useState("");

  const [updating, setUpdating] = useState<{
    id: string;
    status: "confirmed" | "cancelled";
  } | null>(null);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const [expanded, setExpanded] = useState<string | null>(null);

  const [page, setPage] = useState(1);

  const showSuccess = (message: string) => {
    setSuccess(message);

    setTimeout(() => {
      setSuccess("");
    }, 3000);
  };

  // ─────────────────────────────────────────
  // Load bookings
  // ─────────────────────────────────────────

  // silent = true refreshes the table without the loading skeleton.
  const loadBookings = async (silent = false) => {
    if (!silent) setLoading(true);

    try {
      const response = await fetch("/api/bookings", {
        cache: "no-store",
      });

      const data = await readJson(response);

      if (!response.ok || !data || data.success === false) {
        throw new Error(
          data?.message || `Failed to load bookings (HTTP ${response.status})`
        );
      }

      const rows = (data as { data?: unknown }).data;

      setBookings(Array.isArray(rows) ? (rows as Booking[]) : []);
    } catch (err) {
      console.error("Failed to load bookings:", err);

      if (!silent) {
        setError(
          err instanceof Error ? err.message : "Failed to load bookings."
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
    // Only run on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reset pagination
  useEffect(() => {
    setPage(1);
  }, [activeTab, search]);

  // ─────────────────────────────────────────
  // Update booking status
  // ─────────────────────────────────────────

  const updateStatus = async (
    id: string,
    status: "confirmed" | "cancelled"
  ) => {
    setError("");
    setSuccess("");
    setUpdating({ id, status });

    try {
      const response = await fetch(`/api/bookings/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status,
        }),
      });

      const result = await readJson(response);

      // Only fail on a real error. Some routes return the updated booking
      // without a `success` field, which the old check treated as a failure.
      if (!response.ok || result?.success === false) {
        throw new Error(describeFailure(response, result));
      }

      setBookings((previous) =>
        previous.map((booking) =>
          booking._id === id
            ? {
                ...booking,
                status,
              }
            : booking
        )
      );

      showSuccess(`Booking ${status} successfully!`);

      // Re-read from the server, so the table shows what was really saved.
      // If a row flips back to its old status here, the route said "success"
      // but did not save the change.
      loadBookings(true);
    } catch (err) {
      console.error(`[bookings] could not set ${id} to ${status}:`, err);

      setError(
        err instanceof Error ? err.message : "Failed to update booking."
      );
    } finally {
      setUpdating(null);
    }
  };

  const cancelBooking = (id: string) => {
    if (
      !window.confirm(
        "Cancel this booking? You can't undo this from this page."
      )
    ) {
      return;
    }

    updateStatus(id, "cancelled");
  };

  // ─────────────────────────────────────────
  // Booking counts
  // ─────────────────────────────────────────

  const counts = {
    all: bookings.length,

    pending: bookings.filter(
      (booking) => booking.status === "pending"
    ).length,

    confirmed: bookings.filter(
      (booking) => booking.status === "confirmed"
    ).length,

    cancelled: bookings.filter(
      (booking) => booking.status === "cancelled"
    ).length,

    completed: bookings.filter(
      (booking) => booking.status === "completed"
    ).length,
  };

  // ─────────────────────────────────────────
  // Filter + Search
  // ─────────────────────────────────────────

  const filtered = bookings.filter((booking) => {
    if (
      activeTab !== "all" &&
      booking.status !== activeTab
    ) {
      return false;
    }

    if (search.trim()) {
      const query = search.toLowerCase().trim();

      return (
        booking.tenant?.name?.toLowerCase().includes(query) ||
        booking.tenant?.email?.toLowerCase().includes(query) ||
        booking.tenant?.phone?.toLowerCase().includes(query) ||
        listingName(booking).toLowerCase().includes(query) ||
        RENTAL_TYPE_LABEL[booking.rentalType]
          .toLowerCase()
          .includes(query)
      );
    }

    return true;
  });

  // ─────────────────────────────────────────
  // Pagination
  // ─────────────────────────────────────────

  const totalPages = Math.ceil(filtered.length / LIMIT);

  const paginated = filtered.slice(
    (page - 1) * LIMIT,
    page * LIMIT
  );

  // ─────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────

  return (
    <div>
      {/* PAGE HEADER */}
      <div className="mb-8">
        <h1 className="font-serif font-normal text-3xl text-[#1F3A34]">
          Bookings
        </h1>

        <p className="text-[#1F3A34]/70 text-sm mt-1">
          Review booking requests and confirm or cancel them.
        </p>
      </div>

      {/* ALERTS */}
      {success && (
        <div
          role="status"
          className="mb-6 p-4 bg-[#1F3A34]/10 border border-[#1F3A34]/20 rounded-xl text-[#1F3A34] text-sm"
        >
          {success}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            className={`shrink-0 text-xs font-medium underline underline-offset-2 ${FOCUS}`}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/70 uppercase tracking-wider">
            Total Bookings
          </p>
          <p className="text-2xl font-semibold text-[#1F3A34] mt-2 tabular-nums">
            {counts.all}
          </p>
        </div>

        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/70 uppercase tracking-wider">
            Pending
          </p>
          <p className="text-2xl font-semibold text-[#6B4E16] mt-2 tabular-nums">
            {counts.pending}
          </p>
        </div>

        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/70 uppercase tracking-wider">
            Confirmed
          </p>
          <p className="text-2xl font-semibold text-[#1F3A34] mt-2 tabular-nums">
            {counts.confirmed}
          </p>
        </div>

        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/70 uppercase tracking-wider">
            Cancelled
          </p>
          <p className="text-2xl font-semibold text-red-700 mt-2 tabular-nums">
            {counts.cancelled}
          </p>
        </div>

        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/70 uppercase tracking-wider">
            Completed
          </p>
          <p className="text-2xl font-semibold text-blue-700 mt-2 tabular-nums">
            {counts.completed}
          </p>
        </div>
      </div>

      {/* FILTERS */}
      <div className="bg-white rounded-2xl border border-[#1F3A34]/10 p-5 mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          <div className="flex gap-2 flex-wrap">
            {(
              [
                "all",
                "pending",
                "confirmed",
                "cancelled",
                "completed",
              ] as const
            ).map((tab) => (
              <button
                type="button"
                key={tab}
                aria-pressed={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-full text-sm font-medium border capitalize transition ${FOCUS} ${
                  activeTab === tab
                    ? "bg-[#1F3A34] border-[#1F3A34] text-white"
                    : "border-[#1F3A34]/20 bg-white text-[#1F3A34] hover:bg-[#F0E6D3]/60"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative flex-1 lg:max-w-sm lg:ml-auto">
            <span
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1F3A34]/50"
              aria-hidden="true"
            >
              <svg
                width="16"
                height="16"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
            </span>

            <input
              type="text"
              aria-label="Search bookings"
              placeholder="Search tenant, listing or phone..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className={`${INPUT_CLASS} pl-10`}
            />
          </div>
        </div>
      </div>

      {/* BOOKINGS TABLE */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="font-serif text-xl text-[#1F3A34]">
          All Bookings
        </h2>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((item) => (
            <div
              key={item}
              className="bg-white border border-[#1F3A34]/10 rounded-2xl p-4 animate-pulse flex gap-4"
            >
              <div className="w-12 h-12 bg-[#1F3A34]/10 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-[#1F3A34]/10 rounded w-1/3" />
                <div className="h-4 bg-[#1F3A34]/10 rounded w-1/4" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-[#1F3A34]/10 px-6">
          <h2 className="font-serif text-2xl text-[#1F3A34] mb-2">
            No bookings found
          </h2>

          <p className="text-[#1F3A34]/70 text-sm">
            {search.trim()
              ? "No bookings match your search."
              : activeTab === "all"
              ? "New booking requests will appear here."
              : `There are no ${activeTab} bookings.`}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#1F3A34]">
                  <th scope="col" className={TH_CLASS}>
                    Guest
                  </th>

                  <th
                    scope="col"
                    className={`${TH_CLASS} hidden sm:table-cell`}
                  >
                    Listing
                  </th>

                  <th
                    scope="col"
                    className={`${TH_CLASS} hidden md:table-cell`}
                  >
                    Phone
                  </th>

                  <th
                    scope="col"
                    className={`${TH_CLASS} hidden lg:table-cell`}
                  >
                    Dates
                  </th>

                  <th
                    scope="col"
                    className={`${TH_CLASS} hidden lg:table-cell`}
                  >
                    Rate
                  </th>

                  <th scope="col" className={TH_CLASS}>
                    Status
                  </th>

                  <th scope="col" className={TH_CLASS}>
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {paginated.map((booking) => {
                  const isPending = booking.status === "pending";
                  const isUpdating = updating?.id === booking._id;
                  const isOpen = expanded === booking._id;

                  const toggleRow = () =>
                    setExpanded(isOpen ? null : booking._id);

                  return (
                    <Fragment key={booking._id}>
                      {/* Main row */}
                      <tr
                        tabIndex={0}
                        aria-expanded={isOpen}
                        className={`border-b border-[#1F3A34]/15 hover:bg-[#FAF5EC] transition cursor-pointer ${FOCUS} focus-visible:ring-inset focus-visible:ring-offset-0 ${
                          isOpen ? "bg-[#FAF5EC]" : ""
                        }`}
                        onClick={toggleRow}
                        onKeyDown={(event) => {
                          if (event.target !== event.currentTarget) return;

                          if (
                            event.key === "Enter" ||
                            event.key === " "
                          ) {
                            event.preventDefault();
                            toggleRow();
                          }
                        }}
                      >
                        {/* Guest */}
                        <td className={TD_CLASS}>
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <div className="w-10 h-10 rounded-full bg-[#1F3A34] text-white text-sm font-semibold flex items-center justify-center flex-shrink-0">
                              {booking.tenant?.name
                                ?.charAt(0)
                                .toUpperCase() ?? "?"}
                            </div>

                            <div className="min-w-0">
                              <p className="font-medium text-[#1F3A34] truncate max-w-[180px]">
                                {booking.tenant?.name || "—"}
                              </p>

                              <p className="text-xs text-[#1F3A34]/70 truncate max-w-[200px] mt-0.5">
                                {booking.tenant?.email || "—"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Listing */}
                        <td className={`${TD_CLASS} hidden sm:table-cell`}>
                          <p className="text-[#1F3A34] font-medium">
                            {listingName(booking)}
                          </p>

                          <span className="inline-block mt-1 px-2.5 py-0.5 bg-[#1F3A34]/10 text-[#1F3A34] text-xs font-semibold rounded-full whitespace-nowrap">
                            {RENTAL_TYPE_LABEL[booking.rentalType]}
                          </span>
                        </td>

                        {/* Phone */}
                        <td
                          className={`${TD_CLASS} text-[#1F3A34] whitespace-nowrap hidden md:table-cell`}
                        >
                          {booking.tenant?.phone || "—"}
                        </td>

                        {/* Dates */}
                        <td
                          className={`${TD_CLASS} whitespace-nowrap hidden lg:table-cell`}
                        >
                          <p className="text-[#1F3A34]">
                            {formatDay(booking.moveInDate)}
                          </p>

                          <p className="text-xs text-[#1F3A34]/70 mt-0.5">
                            to {formatDay(booking.moveOutDate)}
                          </p>
                        </td>

                        {/* Rate */}
                        <td
                          className={`${TD_CLASS} font-medium text-[#1F3A34] whitespace-nowrap hidden lg:table-cell`}
                        >
                          {formatPrice(
                            bookingRate(booking),
                            booking.currency
                          )}

                          <span className="text-xs text-[#1F3A34]/60 font-normal">
                            /{bookingRateUnit(booking)}
                          </span>
                        </td>

                        {/* Status */}
                        <td className={TD_CLASS}>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full capitalize ${
                              STATUS_STYLES[booking.status]
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                STATUS_DOT[booking.status]
                              }`}
                            />
                            {booking.status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className={`${TD_CLASS} whitespace-nowrap`}>
                          <div
                            className="flex flex-row flex-nowrap items-center gap-2"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                updateStatus(booking._id, "confirmed")
                              }
                              disabled={!isPending || updating !== null}
                              title={
                                isPending
                                  ? "Confirm this booking"
                                  : "Only pending bookings can be confirmed"
                              }
                              className={`${PILL_BTN} ${
                                isPending
                                  ? "border-[#1F3A34] bg-[#1F3A34] text-white hover:opacity-90"
                                  : "border-[#1F3A34]/25 text-[#1F3A34]"
                              }`}
                            >
                              {isUpdating && updating?.status === "confirmed"
                                ? "..."
                                : "Confirm"}
                            </button>

                            <button
                              type="button"
                              onClick={() => cancelBooking(booking._id)}
                              disabled={
                                booking.status === "cancelled" ||
                                updating !== null
                              }
                              className={`${PILL_BTN} border-red-200 text-red-600 hover:bg-red-600 hover:text-white`}
                            >
                              {isUpdating && updating?.status === "cancelled"
                                ? "..."
                                : "Cancel"}
                            </button>

                            <a
                              href={
                                booking.tenant?.phone
                                  ? `https://wa.me/${booking.tenant.phone.replace(
                                      /\D/g,
                                      ""
                                    )}`
                                  : "#"
                              }
                              target="_blank"
                              rel="noreferrer"
                              title="WhatsApp guest"
                              aria-label="WhatsApp guest"
                              aria-disabled={!booking.tenant?.phone}
                              onClick={(event) =>
                                event.stopPropagation()
                              }
                              className={`w-8 h-8 flex items-center justify-center rounded-full border transition ${FOCUS} ${
                                booking.tenant?.phone
                                  ? "border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white"
                                  : "border-[#1F3A34]/15 text-[#1F3A34]/30 pointer-events-none"
                              }`}
                            >
                              <svg
                                width="14"
                                height="14"
                                fill="currentColor"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                              >
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                              </svg>
                            </a>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded row */}
                      {isOpen && (
                        <tr className="bg-[#FAF5EC] border-b border-[#1F3A34]/15">
                          <td colSpan={7} className="px-5 py-5">
                            <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-4 text-sm">
                              <div>
                                <dt className="text-xs text-[#1F3A34]/70 mb-0.5">
                                  Rental type
                                </dt>
                                <dd className="font-medium text-[#B5532C]">
                                  {RENTAL_TYPE_LABEL[booking.rentalType]}
                                </dd>
                              </div>

                              <div>
                                <dt className="text-xs text-[#1F3A34]/70 mb-0.5">
                                  Move-in
                                </dt>
                                <dd className="text-[#1F3A34]">
                                  {formatDay(booking.moveInDate)}
                                </dd>
                              </div>

                              <div>
                                <dt className="text-xs text-[#1F3A34]/70 mb-0.5">
                                  Move-out
                                </dt>
                                <dd className="text-[#1F3A34]">
                                  {formatDay(booking.moveOutDate)}
                                </dd>
                              </div>

                              <div>
                                <dt className="text-xs text-[#1F3A34]/70 mb-0.5">
                                  Rate
                                </dt>
                                <dd className="text-[#1F3A34]">
                                  <span className="font-semibold">
                                    {formatPrice(
                                      bookingRate(booking),
                                      booking.currency
                                    )}
                                  </span>

                                  <span className="text-[#1F3A34]/60">
                                    /{bookingRateUnit(booking)}
                                  </span>
                                </dd>
                              </div>

                              <div>
                                <dt className="text-xs text-[#1F3A34]/70 mb-0.5">
                                  Booked on
                                </dt>
                                <dd className="text-[#1F3A34]">
                                  {formatTimestamp(booking.createdAt)}
                                </dd>
                              </div>

                              <div className="min-w-0">
                                <dt className="text-xs text-[#1F3A34]/70 mb-0.5">
                                  Booking ID
                                </dt>
                                <dd className="font-mono text-xs text-[#1F3A34]/80 break-all">
                                  {booking._id}
                                </dd>
                              </div>
                            </dl>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAGINATION */}
      {!loading && totalPages > 1 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4">
          <p className="text-xs text-[#1F3A34]/70">
            Page <span className="font-semibold">{page}</span> of{" "}
            <span className="font-semibold">{totalPages}</span> — showing{" "}
            <span className="font-semibold text-[#B5532C]">
              {paginated.length}
            </span>{" "}
            of <span className="font-semibold">{filtered.length}</span>{" "}
            bookings.
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                setPage((currentPage) =>
                  Math.max(1, currentPage - 1)
                )
              }
              disabled={page === 1}
              className={`px-5 py-2 rounded-full border border-[#1F3A34]/20 text-sm font-medium text-[#1F3A34] hover:bg-[#F0E6D3]/60 disabled:opacity-40 disabled:cursor-not-allowed transition ${FOCUS}`}
            >
              Previous
            </button>

            <button
              type="button"
              onClick={() =>
                setPage((currentPage) =>
                  Math.min(totalPages, currentPage + 1)
                )
              }
              disabled={page === totalPages}
              className={`px-5 py-2 rounded-full border border-[#1F3A34]/20 text-sm font-medium text-[#1F3A34] hover:bg-[#F0E6D3]/60 disabled:opacity-40 disabled:cursor-not-allowed transition ${FOCUS}`}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}