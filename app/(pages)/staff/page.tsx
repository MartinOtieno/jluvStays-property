
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface DashboardStats {
  totalUnits: number;
  totalRooms: number;
  occupiedRooms: number;
  availableRooms: number;
  pendingBookings: number;
  pendingViewings: number;
  totalTenants: number;
}

interface Person {
  name?: string;
  email?: string;
}

interface Booking {
  _id: string;

  checkIn?: string;
  checkOut?: string;
  moveInDate?: string;
  moveOutDate?: string;

  status: string;

  totalPrice?: number;
  price?: number;
  amount?: number;
  pricePerMonth?: number;
  pricePerNight?: number;
  currency?: string;
  priceUnit?: string;
  rentalType?: "long_term" | "mid_term" | "short_term";

  user?: Person;
  tenant?: Person;
  guest?: Person;

  room?: {
    name?: string;
    title?: string;
    roomNumber?: string;
  };

  unit?: {
    name?: string;
    title?: string;
    unitNumber?: string;
    label?: string;
  };

  createdAt?: string;
}

interface ViewingRequest {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  preferredDate?: string;
  preferredTime?: string;
  status?: string;
  createdAt?: string;
}

interface DashboardItem {
  _id?: string;
  id?: string;
  name?: string;
  title?: string;
  unitNumber?: string;
  roomNumber?: string;
  status?: string;
  isAvailable?: boolean;
  availability?: string;
}

type ApiResponse<T> = {
  data?: T[];
  units?: T[];
  rooms?: T[];
  bookings?: T[];
  requests?: T[];
  count?: number;
  total?: number;
};

// ─────────────────────────────────────────────────────────────────────────────
// Icons
// ─────────────────────────────────────────────────────────────────────────────

const Icon = {
  Units: () => (
    <svg width="22" height="22" fill="none" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth={1.8}>
      <path d="M4 21V7l8-4 8 4v14" />
      <path d="M9 21v-6h6v6M4 11h16" />
    </svg>
  ),

  Rooms: () => (
    <svg width="22" height="22" fill="none" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth={1.8}>
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
      <path d="M9 21V12h6v9" />
    </svg>
  ),

  Bookings: () => (
    <svg width="22" height="22" fill="none" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth={1.8}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="M8 14h.01M12 14h.01M16 14h.01" />
    </svg>
  ),

  Users: () => (
    <svg width="22" height="22" fill="none" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth={1.8}>
      <circle cx="9" cy="7" r="4" />
      <path d="M3 21v-2a4 4 0 014-4h4a4 4 0 014 4v2" />
      <path d="M16 3.13a4 4 0 010 7.75M21 21v-2a4 4 0 00-3-3.87" />
    </svg>
  ),

  Viewings: () => (
    <svg width="22" height="22" fill="none" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth={1.8}>
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),

  Arrow: () => (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth={2}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  ),

  Refresh: () => (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth={1.8}>
      <path d="M20 11a8.1 8.1 0 00-15.5-2M4 5v4h4" />
      <path d="M4 13a8.1 8.1 0 0015.5 2M20 19v-4h-4" />
    </svg>
  ),

  Calendar: () => (
    <svg width="18" height="18" fill="none" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth={1.8}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  ),
};

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const extractList = <T,>(response: ApiResponse<T> | T[] | null): T[] => {
  if (Array.isArray(response)) return response;
  if (!response) return [];

  if (Array.isArray(response.data)) return response.data;
  if (Array.isArray(response.units)) return response.units;
  if (Array.isArray(response.rooms)) return response.rooms;
  if (Array.isArray(response.bookings)) return response.bookings;
  if (Array.isArray(response.requests)) return response.requests;

  return [];
};

const formatDate = (date?: string) => {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getBookingCheckIn = (booking: Booking) =>
  booking.moveInDate || booking.checkIn;

const getBookingCheckOut = (booking: Booking) =>
  booking.moveOutDate || booking.checkOut;

const getBookingGuest = (booking: Booking) =>
  booking.user?.name ||
  booking.tenant?.name ||
  booking.guest?.name ||
  booking.user?.email ||
  booking.tenant?.email ||
  booking.guest?.email ||
  "Guest";

const getBookingUnit = (booking: Booking) =>
  booking.unit?.name ||
  booking.unit?.title ||
  booking.unit?.unitNumber ||
  booking.unit?.label ||
  booking.room?.name ||
  booking.room?.title ||
  booking.room?.roomNumber ||
  "Unit";

const getBookingPrice = (booking: Booking) => {
  // Prefer the actual saved booking total.
  if (typeof booking.totalPrice === "number") {
    return {
      amount: booking.totalPrice,
      label: "total",
    };
  }

  if (typeof booking.price === "number") {
    return {
      amount: booking.price,
      label: booking.priceUnit || "total",
    };
  }

  if (typeof booking.amount === "number") {
    return {
      amount: booking.amount,
      label: "total",
    };
  }

  // Fall back to the advertised rate if no booking total is available.
  if (typeof booking.pricePerMonth === "number") {
    return {
      amount: booking.pricePerMonth,
      label: "per month",
    };
  }

  if (typeof booking.pricePerNight === "number") {
    return {
      amount: booking.pricePerNight,
      label: "per night",
    };
  }

  return null;
};

const formatCurrency = (amount?: number, currency = "KES") => {
  if (amount == null || !Number.isFinite(amount)) return "—";

  try {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-KE")}`;
  }
};

const isAvailable = (item: DashboardItem) => {
  if (typeof item.isAvailable === "boolean") {
    return item.isAvailable;
  }

  const status = (
    item.status ||
    item.availability ||
    ""
  ).toLowerCase();

  return ["available", "vacant"].includes(status);
};

const isOccupied = (item: DashboardItem) => {
  if (item.isAvailable === false) return true;

  const status = (
    item.status ||
    item.availability ||
    ""
  ).toLowerCase();

  return ["occupied", "booked"].includes(status);
};

// ─────────────────────────────────────────────────────────────────────────────
// Overview Page
// ─────────────────────────────────────────────────────────────────────────────

export default function StaffOverviewPage() {
  const { data: session } = useSession();

  const [stats, setStats] = useState<DashboardStats>({
    totalUnits: 0,
    totalRooms: 0,
    occupiedRooms: 0,
    availableRooms: 0,
    pendingBookings: 0,
    pendingViewings: 0,
    totalTenants: 0,
  });

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [viewings, setViewings] = useState<ViewingRequest[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const sessionUser = session?.user as
    | { name?: string }
    | undefined;

  const firstName = sessionUser?.name?.split(" ")[0] || "Staff";

  // ─────────────────────────────────────────────────────────────────────────
  // Fetch Dashboard Data
  // ─────────────────────────────────────────────────────────────────────────

  const fetchDashboard = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const [
        unitsRes,
        roomsRes,
        bookingsRes,
        viewingsRes,
        usersRes,
      ] = await Promise.all([
        fetch("/api/units", { cache: "no-store" }),
        fetch("/api/rooms", { cache: "no-store" }),
        fetch("/api/bookings", { cache: "no-store" }),
        fetch("/api/viewing-request", { cache: "no-store" }),
        fetch("/api/users/count?role=tenant", { cache: "no-store" }),
      ]);

      const responses = [
        unitsRes,
        roomsRes,
        bookingsRes,
        viewingsRes,
        usersRes,
      ];

      if (responses.some((response) => !response.ok)) {
        console.error(
          "Some dashboard APIs returned an error:",
          responses.map((response) => response.status)
        );
      }

      const [
        unitsData,
        roomsData,
        bookingsData,
        viewingsData,
        usersData,
      ] = await Promise.all([
        unitsRes.json(),
        roomsRes.json(),
        bookingsRes.json(),
        viewingsRes.json(),
        usersRes.json(),
      ]);

      // Units
      const unitList = extractList<DashboardItem>(unitsData);

      // Rooms
      const roomList = extractList<DashboardItem>(roomsData);

      const availableRooms = roomList.filter(isAvailable).length;
      const occupiedRooms = roomList.filter(isOccupied).length;

      // Bookings
      const bookingList = extractList<Booking>(bookingsData);

      const pendingBookings = bookingList.filter(
        (booking) => booking.status?.toLowerCase() === "pending"
      ).length;

      // Viewing requests
      const viewingList = extractList<ViewingRequest>(viewingsData);

      const pendingViewings = viewingList.filter(
        (viewing) => viewing.status?.toLowerCase() === "pending"
      ).length;

      // Tenants
      const tenantCount =
        typeof usersData?.count === "number"
          ? usersData.count
          : typeof usersData?.data?.count === "number"
            ? usersData.data.count
            : typeof usersData?.total === "number"
              ? usersData.total
              : 0;

      setStats({
        totalUnits: unitList.length,
        totalRooms: roomList.length,
        occupiedRooms,
        availableRooms,
        pendingBookings,
        pendingViewings,
        totalTenants: tenantCount,
      });

      // Latest bookings
      setBookings(
        [...bookingList]
          .sort((a, b) => {
            const dateA = getBookingCheckIn(a);
            const dateB = getBookingCheckIn(b);

            return (
              (dateB ? new Date(dateB).getTime() : 0) -
              (dateA ? new Date(dateA).getTime() : 0)
            );
          })
          .slice(0, 5)
      );

      // Latest viewing requests
      setViewings(
        [...viewingList]
          .sort(
            (a, b) =>
              (b.createdAt ? new Date(b.createdAt).getTime() : 0) -
              (a.createdAt ? new Date(a.createdAt).getTime() : 0)
          )
          .slice(0, 5)
      );
    } catch (error) {
      console.error("Failed to load staff dashboard:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // ─────────────────────────────────────────────────────────────────────────
  // Loading
  // ─────────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <div className="h-7 w-64 rounded-lg bg-[#DCE5E1] animate-pulse" />
          <div className="h-4 w-80 rounded mt-3 bg-[#DCE5E1] animate-pulse" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-32 bg-white rounded-2xl border border-[#DCE5E1] animate-pulse"
            />
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="h-80 bg-white rounded-2xl border border-[#DCE5E1] animate-pulse" />
          <div className="h-80 bg-white rounded-2xl border border-[#DCE5E1] animate-pulse" />
        </div>
      </div>
    );
  }

  const occupancyPercentage =
    stats.totalRooms > 0
      ? Math.min(
          100,
          Math.round((stats.occupiedRooms / stats.totalRooms) * 100)
        )
      : 0;

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6 text-[#1F2D2A]">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-sm text-[#4A5A55] mb-1">
            Staff Dashboard
          </p>

          <h1 className="text-2xl lg:text-3xl font-bold text-[#1F2D2A]">
            Welcome back, {firstName} 👋
          </h1>

          <p className="text-[#4A5A55] text-sm mt-2">
            Here&apos;s what&apos;s happening with Jluv Stays today.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchDashboard(true)}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-[#DCE5E1] rounded-xl text-sm font-medium text-[#1F3A34] hover:bg-[#FAF5EC] transition disabled:opacity-50"
        >
          <span className={refreshing ? "animate-spin" : ""}>
            <Icon.Refresh />
          </span>

          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

        {/* Units */}
        <div className="bg-white border border-[#DCE5E1] rounded-2xl p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-[#4A5A55]">Total Units</p>
              <p className="text-3xl font-bold text-[#1F2D2A] mt-2">
                {stats.totalUnits}
              </p>
            </div>

            <div className="w-11 h-11 rounded-xl bg-[#1F3A34]/10 text-[#1F3A34] flex items-center justify-center">
              <Icon.Units />
            </div>
          </div>

          <Link
            href="/staff/units"
            className="flex items-center gap-1 text-xs font-medium text-[#B5532C] mt-4 hover:underline"
          >
            View units <Icon.Arrow />
          </Link>
        </div>

        {/* Rooms */}
        <div className="bg-white border border-[#DCE5E1] rounded-2xl p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-[#4A5A55]">Total Rooms</p>
              <p className="text-3xl font-bold text-[#1F2D2A] mt-2">
                {stats.totalRooms}
              </p>
            </div>

            <div className="w-11 h-11 rounded-xl bg-[#F0E6D3] text-[#1F3A34] flex items-center justify-center">
              <Icon.Rooms />
            </div>
          </div>

          <div className="flex gap-3 mt-4 text-xs">
            <span className="text-[#1F3A34] font-medium">
              {stats.availableRooms} available
            </span>

            <span className="text-[#CBBFA8]">•</span>

            <span className="text-[#4A5A55]">
              {stats.occupiedRooms} occupied
            </span>
          </div>
        </div>

        {/* Bookings */}
        <div className="bg-white border border-[#DCE5E1] rounded-2xl p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-[#4A5A55]">Pending Bookings</p>
              <p className="text-3xl font-bold text-[#1F2D2A] mt-2">
                {stats.pendingBookings}
              </p>
            </div>

            <div className="w-11 h-11 rounded-xl bg-[#F2C4A8]/30 text-[#B5532C] flex items-center justify-center">
              <Icon.Bookings />
            </div>
          </div>

          <Link
            href="/staff/bookings"
            className="flex items-center gap-1 text-xs font-medium text-[#B5532C] mt-4 hover:underline"
          >
            Manage bookings <Icon.Arrow />
          </Link>
        </div>

        {/* Viewings */}
        <div className="bg-white border border-[#DCE5E1] rounded-2xl p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-[#4A5A55]">Viewing Requests</p>
              <p className="text-3xl font-bold text-[#1F2D2A] mt-2">
                {stats.pendingViewings}
              </p>
            </div>

            <div className="w-11 h-11 rounded-xl bg-[#DCE5E1] text-[#1F3A34] flex items-center justify-center">
              <Icon.Viewings />
            </div>
          </div>

          <Link
            href="/staff/viewings"
            className="flex items-center gap-1 text-xs font-medium text-[#B5532C] mt-4 hover:underline"
          >
            View requests <Icon.Arrow />
          </Link>
        </div>
      </div>

      {/* Occupancy */}
      <div className="bg-white border border-[#DCE5E1] rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#1F2D2A]">
              Room Occupancy
            </h2>

            <p className="text-sm text-[#4A5A55] mt-1">
              Current room availability
            </p>
          </div>

          <Link
            href="/staff/rooms"
            className="text-sm font-medium text-[#B5532C] hover:underline"
          >
            Manage rooms
          </Link>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-[#4A5A55]">Occupied</span>

            <span className="font-semibold text-[#1F2D2A]">
              {occupancyPercentage}%
            </span>
          </div>

          <div className="h-3 bg-[#F0E6D3] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1F3A34] rounded-full transition-all duration-500"
              style={{ width: `${occupancyPercentage}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 mt-4">
            <div className="flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full bg-[#1F3A34]" />

              <div>
                <p className="text-xs text-[#4A5A55]">Occupied</p>
                <p className="font-semibold text-[#1F2D2A]">
                  {stats.occupiedRooms}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full bg-[#CBBFA8]" />

              <div>
                <p className="text-xs text-[#4A5A55]">Available</p>
                <p className="font-semibold text-[#1F2D2A]">
                  {stats.availableRooms}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Recent Bookings */}
        <div className="bg-white border border-[#DCE5E1] rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-[#DCE5E1] flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-[#1F2D2A]">
                Recent Bookings
              </h2>

              <p className="text-xs text-[#4A5A55] mt-1">
                Latest booking activity
              </p>
            </div>

            <Link
              href="/staff/bookings"
              className="text-xs font-medium text-[#B5532C] hover:underline"
            >
              View all
            </Link>
          </div>

          <div className="divide-y divide-[#DCE5E1]">
            {bookings.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="text-[#4A5A55] flex justify-center">
                  <Icon.Bookings />
                </div>

                <p className="text-sm font-medium text-[#1F2D2A] mt-3">
                  No bookings yet
                </p>

                <p className="text-xs text-[#4A5A55] mt-1">
                  New bookings will appear here.
                </p>
              </div>
            ) : (
              bookings.map((booking) => {
                const price = getBookingPrice(booking);

                return (
                  <div
                    key={booking._id}
                    className="px-6 py-4 flex items-center gap-4"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#F0E6D3] flex items-center justify-center text-[#1F3A34] flex-shrink-0">
                      <Icon.Calendar />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#1F2D2A] truncate">
                        {getBookingGuest(booking)}
                      </p>

                      <p className="text-xs text-[#4A5A55] mt-1">
                        {getBookingUnit(booking)}
                        {" • "}
                        {formatDate(getBookingCheckIn(booking))}
                      </p>

                      {getBookingCheckOut(booking) && (
                        <p className="text-xs text-[#4A5A55] mt-1">
                          Check-out: {formatDate(getBookingCheckOut(booking))}
                        </p>
                      )}
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span
                        className={`
                          inline-flex items-center px-2 py-1 rounded-full
                          text-[10px] font-semibold capitalize
                          ${
                            booking.status === "pending"
                              ? "bg-[#F0E6D3] text-[#8A5A17]"
                              : booking.status === "confirmed"
                                ? "bg-[#DCE5E1] text-[#1F3A34]"
                                : booking.status === "cancelled"
                                  ? "bg-red-50 text-red-700"
                                  : "bg-[#F2C4A8]/30 text-[#B5532C]"
                          }
                        `}
                      >
                        {booking.status}
                      </span>

                      {price && (
                        <p className="text-xs font-medium text-[#1F2D2A] mt-1">
                          {formatCurrency(
                            price.amount,
                            booking.currency || "KES"
                          )}

                          {price.label !== "total" && (
                            <span className="text-[#4A5A55] font-normal">
                              {" "}
                              / {price.label.replace(/^per /, "")}
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Viewing Requests */}
        <div className="bg-white border border-[#DCE5E1] rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-[#DCE5E1] flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-[#1F2D2A]">
                Viewing Requests
              </h2>

              <p className="text-xs text-[#4A5A55] mt-1">
                Latest property viewing requests
              </p>
            </div>

            <Link
              href="/staff/viewings"
              className="text-xs font-medium text-[#B5532C] hover:underline"
            >
              View all
            </Link>
          </div>

          <div className="divide-y divide-[#DCE5E1]">
            {viewings.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="text-[#4A5A55] flex justify-center">
                  <Icon.Viewings />
                </div>

                <p className="text-sm font-medium text-[#1F2D2A] mt-3">
                  No viewing requests
                </p>

                <p className="text-xs text-[#4A5A55] mt-1">
                  New requests will appear here.
                </p>
              </div>
            ) : (
              viewings.map((viewing) => (
                <div
                  key={viewing._id}
                  className="px-6 py-4 flex items-center gap-4"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#DCE5E1] text-[#1F3A34] flex items-center justify-center flex-shrink-0">
                    <Icon.Viewings />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#1F2D2A] truncate">
                      {viewing.name || viewing.email || "Visitor"}
                    </p>

                    <p className="text-xs text-[#4A5A55] mt-1">
                      {viewing.preferredDate
                        ? formatDate(viewing.preferredDate)
                        : "Date not specified"}

                      {viewing.preferredTime &&
                        ` • ${viewing.preferredTime}`}
                    </p>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <span
                      className={`
                        inline-flex items-center px-2 py-1 rounded-full
                        text-[10px] font-semibold capitalize
                        ${
                          viewing.status === "pending"
                            ? "bg-[#F0E6D3] text-[#8A5A17]"
                            : viewing.status === "approved"
                              ? "bg-[#DCE5E1] text-[#1F3A34]"
                              : viewing.status === "rejected"
                                ? "bg-red-50 text-red-700"
                                : "bg-[#F2C4A8]/30 text-[#B5532C]"
                        }
                      `}
                    >
                      {viewing.status || "pending"}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-base font-semibold text-[#1F2D2A] mb-4">
          Quick Actions
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

          <Link
            href="/staff/bookings"
            className="group bg-white border border-[#DCE5E1] rounded-2xl p-5 hover:border-[#B5532C]/40 hover:shadow-md transition"
          >
            <div className="text-[#1F3A34]">
              <Icon.Bookings />
            </div>

            <p className="font-semibold text-[#1F2D2A] mt-4">
              Manage Bookings
            </p>

            <p className="text-xs text-[#4A5A55] mt-1">
              Review and manage reservations.
            </p>

            <div className="mt-4 text-[#B5532C] group-hover:translate-x-1 transition">
              <Icon.Arrow />
            </div>
          </Link>

          <Link
            href="/staff/viewings"
            className="group bg-white border border-[#DCE5E1] rounded-2xl p-5 hover:border-[#B5532C]/40 hover:shadow-md transition"
          >
            <div className="text-[#1F3A34]">
              <Icon.Viewings />
            </div>

            <p className="font-semibold text-[#1F2D2A] mt-4">
              Viewing Requests
            </p>

            <p className="text-xs text-[#4A5A55] mt-1">
              Handle property viewing requests.
            </p>

            <div className="mt-4 text-[#B5532C] group-hover:translate-x-1 transition">
              <Icon.Arrow />
            </div>
          </Link>

          <Link
            href="/staff/rooms"
            className="group bg-white border border-[#DCE5E1] rounded-2xl p-5 hover:border-[#B5532C]/40 hover:shadow-md transition"
          >
            <div className="text-[#1F3A34]">
              <Icon.Rooms />
            </div>

            <p className="font-semibold text-[#1F2D2A] mt-4">
              Manage Rooms
            </p>

            <p className="text-xs text-[#4A5A55] mt-1">
              Check room availability and status.
            </p>

            <div className="mt-4 text-[#B5532C] group-hover:translate-x-1 transition">
              <Icon.Arrow />
            </div>
          </Link>

          <Link
            href="/staff/users"
            className="group bg-white border border-[#DCE5E1] rounded-2xl p-5 hover:border-[#B5532C]/40 hover:shadow-md transition"
          >
            <div className="text-[#1F3A34]">
              <Icon.Users />
            </div>

            <p className="font-semibold text-[#1F2D2A] mt-4">
              Manage Users
            </p>

            <p className="text-xs text-[#4A5A55] mt-1">
              View tenants and user accounts.
            </p>

            <div className="mt-4 text-[#B5532C] group-hover:translate-x-1 transition">
              <Icon.Arrow />
            </div>
          </Link>

        </div>
      </div>
    </div>
  );
}
