
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────

interface ListingImage {
  url: string;
  label?: string;
  caption?: string;
}

interface Listing {
  _id: string;
  name?: string;
  title?: string;
  label?: string;
  Space_name?: string;
  Space_id?: string;
  description?: string;
  rentalType?: "short_term" | "mid_term" | "long_term" | string;
  type?: string;
  pricePerNight?: number;
  pricePerMonth?: number;
  price?: number;
  currency?: string;
  images?: ListingImage[] | string[];
  bedrooms?: number | string;
}

interface Booking {
  _id: string;

  room?: Listing | null;
  unit?: Listing | null;
  property?: Listing | null;
  listing?: Listing | null;

  rentalType?: "short_term" | "mid_term" | "long_term" | string;

  // Current booking database fields
  moveInDate?: string;
  moveOutDate?: string;
  pricePerMonth?: number;

  // Older booking fields
  checkIn?: string;
  checkOut?: string;
  totalPrice?: number;
  price?: number;
  priceUnit?: "month" | "night";

  currency?: string;

  status: "pending" | "confirmed" | "cancelled" | "completed";
  createdAt: string;
}

type BookingStatus = Booking["status"];
type Tab = "all" | BookingStatus;

// ─────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────

const STATUS_STYLES: Record<BookingStatus, string> = {
  pending: "bg-amber-50 text-amber-700 border border-amber-200",
  confirmed: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  cancelled: "bg-red-50 text-red-700 border border-red-200",
  completed: "bg-[#DCE5E1] text-[#1F3A34] border border-[#C3D2CB]",
};

const STATUS_ICONS: Record<BookingStatus, string> = {
  pending: "⏳",
  confirmed: "✓",
  cancelled: "✕",
  completed: "✓",
};

const PLACEHOLDER_IMAGE =
  "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1200";

const TABS: Tab[] = [
  "all",
  "pending",
  "confirmed",
  "completed",
  "cancelled",
];

// ─────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────

export default function TripsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("all");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const userId = (session?.user as { id?: string } | undefined)?.id;

  // ───────────────────────────────────────────
  // Authentication
  // ───────────────────────────────────────────

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  // ───────────────────────────────────────────
  // Load bookings
  // ───────────────────────────────────────────

  const loadBookings = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      setError("Unable to identify your account.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/bookings?userId=${encodeURIComponent(userId)}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to fetch bookings.");
      }

      setBookings(Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      console.error("Error loading bookings:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading your bookings."
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (status === "authenticated" && userId) {
      loadBookings();
    }
  }, [status, userId, loadBookings]);

  // ───────────────────────────────────────────
  // Booking helpers
  // ───────────────────────────────────────────

  const getListing = (booking: Booking): Listing | null => {
    return (
      booking.listing ||
      booking.property ||
      booking.unit ||
      booking.room ||
      null
    );
  };

  const getCheckIn = (booking: Booking): string => {
    return booking.moveInDate || booking.checkIn || "";
  };

  const getCheckOut = (booking: Booking): string => {
    return booking.moveOutDate || booking.checkOut || "";
  };

  const getListingName = (listing: Listing | null): string => {
    if (!listing) return "JluvStays Property";

    return (
      listing.name ||
      listing.title ||
      listing.Space_name ||
      listing.Space_id ||
      listing.label ||
      "JluvStays Property"
    );
  };

  const getListingImage = (listing: Listing | null): string => {
    if (!listing?.images || listing.images.length === 0) {
      return PLACEHOLDER_IMAGE;
    }

    const firstImage = listing.images[0];

    if (typeof firstImage === "string") {
      return firstImage;
    }

    return firstImage?.url || PLACEHOLDER_IMAGE;
  };

  const getListingType = (
    booking: Booking,
    listing: Listing | null
  ): string => {
    const rentalType = booking.rentalType || listing?.rentalType;

    if (rentalType === "short_term") return "Short-term stay";
    if (rentalType === "mid_term") return "Mid-term rental";
    if (rentalType === "long_term") return "Long-term rental";

    return listing?.type?.replace(/_/g, " ") || "Accommodation";
  };

  const isMonthlyBooking = (
    booking: Booking,
    listing: Listing | null
  ): boolean => {
    const rentalType = booking.rentalType || listing?.rentalType;

    if (rentalType) {
      return (
        rentalType === "mid_term" ||
        rentalType === "long_term"
      );
    }

    return booking.priceUnit === "month";
  };

  const formatDate = (dateStr?: string): string => {
    if (!dateStr) return "—";

    const date = new Date(dateStr);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const calculateNights = (
    checkIn: string,
    checkOut: string
  ): number => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return 0;
    }

    return Math.ceil(
      (end.getTime() - start.getTime()) /
        (1000 * 60 * 60 * 24)
    );
  };

  // Uses 30-day billing periods for monthly rentals.
  const calculateMonths = (
    checkIn: string,
    checkOut: string
  ): number => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return 0;
    }

    const days =
      (end.getTime() - start.getTime()) /
      (1000 * 60 * 60 * 24);

    return Math.max(1, Math.ceil(days / 30));
  };

  const getBookingTotal = (
    booking: Booking,
    listing: Listing | null
  ): number => {
    // First use a total already saved in the booking.
    const savedTotal = Number(
      booking.totalPrice ?? booking.price ?? 0
    );

    if (Number.isFinite(savedTotal) && savedTotal > 0) {
      return savedTotal;
    }

    // Fall back to the saved monthly rate.
    if (isMonthlyBooking(booking, listing)) {
      const monthlyRate = Number(
        booking.pricePerMonth ??
          listing?.pricePerMonth ??
          0
      );

      if (!Number.isFinite(monthlyRate) || monthlyRate <= 0) {
        return 0;
      }

      const months = calculateMonths(
        getCheckIn(booking),
        getCheckOut(booking)
      );

      return monthlyRate * months;
    }

    // Fall back to a nightly rate for short-term stays.
    const nightlyRate = Number(
      listing?.pricePerNight ?? listing?.price ?? 0
    );

    if (!Number.isFinite(nightlyRate) || nightlyRate <= 0) {
      return 0;
    }

    const nights = calculateNights(
      getCheckIn(booking),
      getCheckOut(booking)
    );

    return nightlyRate * nights;
  };

  const isBookingPast = (checkOut: string): boolean => {
    if (!checkOut) return false;

    const checkout = new Date(checkOut);

    return (
      !Number.isNaN(checkout.getTime()) &&
      checkout < new Date()
    );
  };

  const formatMoney = (
    amount: number,
    currency = "USD"
  ): string => {
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(Number(amount) || 0);
    } catch {
      return `${currency} ${Number(amount || 0).toLocaleString("en-US")}`;
    }
  };

  // ───────────────────────────────────────────
  // Cancel booking
  // ───────────────────────────────────────────

  const handleCancel = async (bookingId: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    setCancellingId(bookingId);

    try {
      const response = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "cancelled",
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to cancel booking.");
      }

      setBookings((previous) =>
        previous.map((booking) =>
          booking._id === bookingId
            ? { ...booking, status: "cancelled" }
            : booking
        )
      );
    } catch (err) {
      console.error("Cancel booking error:", err);

      alert(
        err instanceof Error
          ? err.message
          : "Failed to cancel booking. Please try again."
      );
    } finally {
      setCancellingId(null);
    }
  };

  // ───────────────────────────────────────────
  // Filters and counts
  // ───────────────────────────────────────────

  const counts = useMemo(
    () => ({
      all: bookings.length,
      pending: bookings.filter(
        (booking) => booking.status === "pending"
      ).length,
      confirmed: bookings.filter(
        (booking) => booking.status === "confirmed"
      ).length,
      completed: bookings.filter(
        (booking) => booking.status === "completed"
      ).length,
      cancelled: bookings.filter(
        (booking) => booking.status === "cancelled"
      ).length,
    }),
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    if (activeTab === "all") return bookings;

    return bookings.filter(
      (booking) => booking.status === activeTab
    );
  }, [bookings, activeTab]);

  // ───────────────────────────────────────────
  // Render
  // ───────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#FAF5EC] text-[#1F2D2A]">
      <Navbar />

      {/* Page Header */}
      <section className="relative overflow-hidden bg-[#1F3A34] px-4 py-14 sm:py-16">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border-[45px] border-white/[0.04]" />
        <div className="pointer-events-none absolute -bottom-32 right-1/4 h-72 w-72 rounded-full bg-[#B5532C]/10 blur-3xl" />

        <div className="relative mx-auto max-w-5xl">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#F2C4A8]">
            JluvStays · Your accommodation
          </p>

          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                My Trips
              </h1>

              <p className="mt-3 text-sm text-white/75 sm:text-base">
                Welcome back, {session?.user?.name?.split(" ")[0] || "Guest"}.
              </p>

              <p className="mt-1 max-w-xl text-sm text-white/60">
                Keep track of your stays, booking details and upcoming plans.
              </p>
            </div>

            <Link
              href="/rooms"
              className="inline-flex w-fit items-center justify-center gap-2 rounded-xl bg-[#FAF5EC] px-5 py-3 text-sm font-semibold text-[#1F3A34] transition hover:bg-white"
            >
              Explore stays
              <span aria-hidden="true">↗</span>
            </Link>
          </div>

          {/* Booking Summary */}
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Total bookings", value: counts.all },
              { label: "Pending", value: counts.pending },
              { label: "Confirmed", value: counts.confirmed },
              { label: "Completed", value: counts.completed },
              { label: "Cancelled", value: counts.cancelled },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-white/10 bg-white/[0.07] p-4"
              >
                <p className="text-2xl font-bold text-white">
                  {item.value}
                </p>

                <p className="mt-1 text-xs text-white/60">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-5xl px-4 py-9 sm:py-12">
        {/* Section Heading */}
        <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B5532C]">
              Your reservations
            </p>

            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#1F2D2A]">
              Booking history
            </h2>

            <p className="mt-1 text-sm text-[#4A5A55]">
              View your booking status and manage your reservations.
            </p>
          </div>

          <button
            type="button"
            onClick={loadBookings}
            disabled={loading || status !== "authenticated"}
            className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#CBBFA8] bg-white px-3 py-2 text-xs font-semibold text-[#3C4A46] transition hover:border-[#1F3A34] hover:bg-[#F0E6D3] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span aria-hidden="true">↻</span>
            Refresh bookings
          </button>
        </div>

        {/* Tabs */}
        <div className="mb-7 flex w-full gap-1.5 overflow-x-auto rounded-xl border border-[#E8DFD1] bg-white p-1.5 sm:w-fit">
          {TABS.map((tab) => {
            const active = activeTab === tab;

            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold capitalize transition sm:text-sm ${
                  active
                    ? "bg-[#1F3A34] text-white shadow-sm"
                    : "text-[#4A5A55] hover:bg-[#FAF5EC] hover:text-[#1F2D2A]"
                }`}
              >
                {tab === "all" ? "All bookings" : tab}

                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active
                      ? "bg-white/15 text-white"
                      : "bg-[#F0E6D3] text-[#4A5A55]"
                  }`}
                >
                  {counts[tab]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Authentication Loading */}
        {status === "loading" && (
          <div className="rounded-2xl border border-[#E8DFD1] bg-white px-6 py-16 text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#DCE5E1] border-t-[#1F3A34]" />

            <p className="mt-4 text-sm text-[#4A5A55]">
              Checking your account...
            </p>
          </div>
        )}

        {/* Loading Skeletons */}
        {status !== "loading" && loading && (
          <div className="space-y-4">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="flex animate-pulse flex-col overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white sm:flex-row"
              >
                <div className="h-48 w-full bg-[#E8E5DF] sm:h-44 sm:w-48 sm:shrink-0" />

                <div className="flex-1 space-y-4 p-5">
                  <div className="h-5 w-1/2 rounded bg-[#E8E5DF]" />
                  <div className="h-4 w-1/3 rounded bg-[#E8E5DF]" />

                  <div className="grid grid-cols-3 gap-3">
                    <div className="h-14 rounded-lg bg-[#F0E6D3]" />
                    <div className="h-14 rounded-lg bg-[#F0E6D3]" />
                    <div className="h-14 rounded-lg bg-[#F0E6D3]" />
                  </div>

                  <div className="h-8 w-1/4 rounded bg-[#E8E5DF]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {!loading && status !== "loading" && error && (
          <div className="rounded-2xl border border-red-200 bg-white px-6 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl text-red-600">
              !
            </div>

            <h2 className="mt-4 text-lg font-bold text-[#1F2D2A]">
              Unable to load bookings
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm text-red-600">
              {error}
            </p>

            <button
              type="button"
              onClick={loadBookings}
              className="mt-6 rounded-xl bg-[#1F3A34] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#14241F]"
            >
              Try again
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading &&
          !error &&
          status !== "loading" &&
          filteredBookings.length === 0 && (
            <div className="rounded-2xl border border-[#E8DFD1] bg-white px-6 py-14 text-center sm:px-12">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#F0E6D3] text-4xl">
                🏡
              </div>

              <h3 className="mt-5 text-xl font-bold text-[#1F2D2A]">
                {activeTab === "all"
                  ? "Your next stay starts here"
                  : `No ${activeTab} bookings`}
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#4A5A55]">
                {activeTab === "all"
                  ? "You haven't made any bookings yet. Explore our available accommodation and find a place that feels like home."
                  : `You don't currently have any ${activeTab} bookings.`}
              </p>

              {activeTab === "all" && (
                <Link
                  href="/rooms"
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#1F3A34] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#14241F]"
                >
                  Explore available stays
                  <span aria-hidden="true">↗</span>
                </Link>
              )}
            </div>
          )}

        {/* Bookings List */}
        {!loading &&
          !error &&
          filteredBookings.length > 0 && (
            <div className="space-y-5">
              {filteredBookings.map((booking) => {
                const listing = getListing(booking);
                const listingName = getListingName(listing);
                const image = getListingImage(listing);
                const listingType = getListingType(booking, listing);

                const checkIn = getCheckIn(booking);
                const checkOut = getCheckOut(booking);

                const monthly = isMonthlyBooking(booking, listing);

                const duration = monthly
                  ? calculateMonths(checkIn, checkOut)
                  : calculateNights(checkIn, checkOut);

                const totalPrice = getBookingTotal(booking, listing);

                const currency =
                  booking.currency || listing?.currency || "USD";

                const isPast = isBookingPast(checkOut);

                const isCancellable =
                  booking.status === "pending" &&
                  !!checkIn &&
                  new Date(checkIn) > new Date();

                return (
                  <article
                    key={booking._id}
                    className="group overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-sm transition duration-300 hover:border-[#CBBFA8] hover:shadow-md"
                  >
                    <div className="flex flex-col sm:flex-row">
                      {/* Property Image */}
                      <div className="relative h-56 w-full shrink-0 overflow-hidden bg-[#F0E6D3] sm:min-h-[260px] sm:w-56">
                        <Image
                          src={image}
                          alt={listingName}
                          fill
                          sizes="(max-width: 640px) 100vw, 224px"
                          className="object-cover transition duration-500 group-hover:scale-[1.03]"
                        />

                        {isPast && (
                          <div className="absolute inset-0 flex items-center justify-center bg-[#14241F]/45">
                            <span className="rounded-full bg-white/95 px-4 py-2 text-xs font-bold text-[#1F3A34]">
                              Completed stay
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Booking Details */}
                      <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-6">
                        {/* Title and Status */}
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B5532C]">
                              {listingType}
                            </p>

                            <h3 className="mt-1 truncate text-lg font-bold text-[#1F2D2A] sm:text-xl">
                              {listingName}
                            </h3>

                            <p className="mt-1 text-xs text-[#4A5A55]">
                              Booking reference:{" "}
                              <span className="font-medium text-[#3C4A46]">
                                {booking._id.slice(-8).toUpperCase()}
                              </span>
                            </p>
                          </div>

                          <span
                            className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                              STATUS_STYLES[booking.status] ||
                              "border border-[#E8DFD1] bg-[#FAF5EC] text-[#4A5A55]"
                            }`}
                          >
                            <span>{STATUS_ICONS[booking.status] || "•"}</span>
                            {booking.status}
                          </span>
                        </div>

                        <div className="my-5 border-t border-[#F0E6D3]" />

                        {/* Booking Dates */}
                        <div className="grid grid-cols-3 gap-2 sm:gap-3">
                          <div className="rounded-xl bg-[#FAF5EC] p-3">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#7B8983]">
                              Check-in
                            </p>

                            <p className="mt-1 text-xs font-bold text-[#1F2D2A] sm:text-sm">
                              {formatDate(checkIn)}
                            </p>
                          </div>

                          <div className="rounded-xl bg-[#F0E6D3]/70 p-3 text-center">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#7B8983]">
                              Duration
                            </p>

                            <p className="mt-1 text-xs font-bold text-[#B5532C] sm:text-sm">
                              {duration > 0
                                ? `${duration} ${
                                    monthly
                                      ? duration === 1
                                        ? "month"
                                        : "months"
                                      : duration === 1
                                        ? "night"
                                        : "nights"
                                  }`
                                : "—"}
                            </p>
                          </div>

                          <div className="rounded-xl bg-[#FAF5EC] p-3 text-right">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#7B8983]">
                              Check-out
                            </p>

                            <p className="mt-1 text-xs font-bold text-[#1F2D2A] sm:text-sm">
                              {formatDate(checkOut)}
                            </p>
                          </div>
                        </div>

                        {/* Price and Actions */}
                        <div className="mt-auto flex flex-col justify-between gap-4 pt-5 sm:flex-row sm:items-end">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B8983]">
                              Total booking price
                            </p>

                            <p className="mt-1 text-xl font-bold text-[#1F3A34]">
                              {totalPrice > 0
                                ? formatMoney(totalPrice, currency)
                                : "Price unavailable"}
                            </p>

                            {monthly && (
                              <p className="mt-1 text-xs text-[#7B8983]">
                                Monthly rental
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {listing?._id && (
                              <Link
                                href={`/rooms/${listing._id}`}
                                className="inline-flex items-center justify-center rounded-lg border border-[#CBBFA8] px-4 py-2.5 text-xs font-semibold text-[#3C4A46] transition hover:border-[#1F3A34] hover:bg-[#FAF5EC]"
                              >
                                View property
                              </Link>
                            )}

                            {isCancellable && (
                              <button
                                type="button"
                                onClick={() => handleCancel(booking._id)}
                                disabled={cancellingId === booking._id}
                                className="inline-flex items-center justify-center rounded-lg border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {cancellingId === booking._id
                                  ? "Cancelling..."
                                  : "Cancel booking"}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
      </main>

      <Footer />
    </div>
  );
}
