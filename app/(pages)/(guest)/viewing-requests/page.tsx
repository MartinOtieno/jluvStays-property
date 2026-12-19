
"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import toast, { Toaster } from "react-hot-toast";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ListingImage {
  url: string;
  label?: string;
  caption?: string;
}

interface Listing {
  _id: string;
  name?: string;
  title?: string;
  type?: string;
  rentalType?: string;
  pricePerMonth?: number;
  pricePerNight?: number;
  price?: number;
  currency?: string;
  images?: ListingImage[] | string[];
}

interface ViewingRequest {
  _id: string;
  room?: Listing;
  unit?: Listing;
  property?: Listing;
  listing?: Listing;
  preferredDate: string;
  message: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

type FilterTab = "all" | "pending" | "approved" | "rejected";

// ─── Brand colors ─────────────────────────────────────────────────────────────

const BRAND = {
  green: "#1F3A34",
  deepGreen: "#14241F",
  cream: "#FAF5EC",
  terracotta: "#B5532C",
  sand: "#F0E6D3",
  white: "#FFFFFF",
  ink: "#1F2D2A",
  slate: "#3C4A46",
  muted: "#6B7771",
  mist: "#DCE5E1",
  peach: "#F2C4A8",
};

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5532C] focus-visible:ring-offset-2";

const PLACEHOLDER_IMAGE =
  "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1200";

const OUTLINE_BTN =
  `inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-[#DCE5E1] bg-white text-sm font-medium text-[#1F3A34] hover:border-[#1F3A34] hover:bg-[#FAF5EC] transition ${FOCUS}`;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getListing(request: ViewingRequest): Listing | null {
  return (
    request.listing ||
    request.property ||
    request.unit ||
    request.room ||
    null
  );
}

function getListingName(listing: Listing | null) {
  if (!listing) return "JluvStays Accommodation";

  return listing.name || listing.title || "JluvStays Accommodation";
}

function getListingImage(listing: Listing | null): string {
  if (!listing?.images || listing.images.length === 0) {
    return PLACEHOLDER_IMAGE;
  }

  const firstImage = listing.images[0];

  if (typeof firstImage === "string") {
    return firstImage;
  }

  return firstImage?.url || PLACEHOLDER_IMAGE;
}

function getListingType(listing: Listing | null) {
  if (!listing) return "Accommodation";

  if (listing.rentalType) {
    switch (listing.rentalType) {
      case "short_term":
        return "Short-term stay";
      case "mid_term":
        return "Mid-term rental";
      case "long_term":
        return "Long-term rental";
      default:
        return listing.rentalType.replace(/_/g, " ");
    }
  }

  return listing.type?.replace(/_/g, " ") || "Accommodation";
}

function getListingPrice(listing: Listing | null) {
  if (!listing) return null;

  // JluvStays currently uses monthly pricing.
  const amount =
    listing.pricePerMonth ??
    listing.price ??
    null;

  if (amount === null || !Number.isFinite(Number(amount))) {
    return null;
  }

  return {
    amount: Number(amount),
    currency: listing.currency || "USD",
    suffix: "/month",
  };
}

function formatPrice(amount: number, currency: string) {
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

function fmt(date: string) {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "—";
  }

  return parsedDate.toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function timeAgo(date: string) {
  const timestamp = new Date(date).getTime();

  if (Number.isNaN(timestamp)) {
    return "Unknown";
  }

  const diff = Math.max(0, Date.now() - timestamp);

  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor(diff / 3_600_000);
  const mins = Math.floor(diff / 60_000);

  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (mins > 0) return `${mins}m ago`;

  return "Just now";
}

// ─── Status configuration ─────────────────────────────────────────────────────

const STATUS_CONFIG = {
  pending: {
    label: "Awaiting response",
    shortLabel: "Pending",
    bg: "bg-[#FBF1DC]",
    text: "text-[#855D16]",
    border: "border-[#EBD6A4]",
    dot: "bg-[#D4A24C]",
  },
  approved: {
    label: "Viewing approved",
    shortLabel: "Approved",
    bg: "bg-[#E5F0E9]",
    text: "text-[#25633D]",
    border: "border-[#C6DDCE]",
    dot: "bg-[#398357]",
  },
  rejected: {
    label: "Request declined",
    shortLabel: "Declined",
    bg: "bg-[#FCEBE7]",
    text: "text-[#A33B29]",
    border: "border-[#F0C9C0]",
    dot: "bg-[#C65B48]",
  },
};

function StatusBadge({
  status,
}: {
  status: ViewingRequest["status"];
}) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${config.bg} ${config.text} ${config.border}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.shortLabel}
    </span>
  );
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function CalendarIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function ChevronIcon({ rotated = false }: { rotated?: boolean }) {
  return (
    <svg
      className={`h-4 w-4 transition-transform ${rotated ? "rotate-180" : ""}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function GuestViewingRequestsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [requests, setRequests] = useState<ViewingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const userId = (session?.user as { id?: string })?.id;

  // ─── Authentication ────────────────────────────────────────────────────────

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  // ─── Fetch viewing requests ────────────────────────────────────────────────

  useEffect(() => {
    if (status !== "authenticated" || !userId) {
      return;
    }

    let cancelled = false;

    const loadRequests = async () => {
      setLoading(true);

      try {
        const response = await fetch(
          `/api/viewing-request?userId=${encodeURIComponent(userId)}`,
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Failed to load viewing requests."
          );
        }

        if (!cancelled) {
          setRequests(Array.isArray(data.data) ? data.data : []);
        }
      } catch (error) {
        console.error("Viewing request loading error:", error);

        if (!cancelled) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Failed to load viewing requests."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadRequests();

    return () => {
      cancelled = true;
    };
  }, [status, userId]);

  // ─── Cancel viewing request ────────────────────────────────────────────────

  const handleCancel = async (id: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this viewing request?"
    );

    if (!confirmed) return;

    setCancelling(id);

    try {
      const response = await fetch(`/api/viewing-request/${id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to cancel viewing request."
        );
      }

      setRequests((previous) =>
        previous.filter((request) => request._id !== id)
      );

      toast.success("Viewing request cancelled.");
    } catch (error) {
      console.error("Cancel viewing request error:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to cancel request."
      );
    } finally {
      setCancelling(null);
    }
  };

  // ─── Counts and filters ────────────────────────────────────────────────────

  const counts = {
    all: requests.length,
    pending: requests.filter((r) => r.status === "pending").length,
    approved: requests.filter((r) => r.status === "approved").length,
    rejected: requests.filter((r) => r.status === "rejected").length,
  };

  const filtered =
    activeTab === "all"
      ? requests
      : requests.filter((request) => request.status === activeTab);

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "all", label: "All requests" },
    { key: "pending", label: "Pending" },
    { key: "approved", label: "Approved" },
    { key: "rejected", label: "Declined" },
  ];

  // ─── Authentication loading ───────────────────────────────────────────────

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-[#FAF5EC]">
        <Navbar />

        <div className="flex min-h-[60vh] flex-col items-center justify-center">
          <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-[#DCE5E1] border-t-[#1F3A34]" />
          <p className="mt-4 text-sm text-[#6B7771]">
            Loading your viewing requests...
          </p>
        </div>

        <Footer />
      </div>
    );
  }

  // ─── Main page ─────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#FAF5EC] text-[#1F2D2A]">
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            borderRadius: "10px",
            background: "#1F3A34",
            color: "#FFFFFF",
            fontSize: "13px",
          },
          success: {
            iconTheme: {
              primary: "#F2C4A8",
              secondary: "#1F3A34",
            },
          },
        }}
      />

      <Navbar />

      {/* Page heading */}
      <section className="border-b border-[#E6DED0] bg-[#FAF5EC]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#B5532C]">
                <span className="h-px w-7 bg-[#B5532C]" />
                JluvStays
              </div>

              <h1 className="text-3xl font-semibold tracking-tight text-[#1F3A34] sm:text-4xl">
                Your viewing requests
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-[#6B7771] sm:text-base">
                Keep track of the places you would love to call home.
                Check your viewing status and stay updated on every request.
              </p>
            </div>

            <Link
              href="/listings"
              className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#1F3A34] px-5 text-sm font-semibold text-white transition hover:bg-[#14241F] ${FOCUS}`}
            >
              Explore stays
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 py-9 sm:px-6 lg:px-8 lg:py-12">
        {/* Overview */}
        <section className="mb-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#1F3A34]">
              Request overview
            </h2>

            <span className="text-xs text-[#6B7771]">
              {counts.all} total {counts.all === 1 ? "request" : "requests"}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-5">
            <div className="rounded-xl border border-[#E6DED0] bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#6B7771]">
                <span className="h-2 w-2 rounded-full bg-[#D4A24C]" />
                Pending
              </div>
              <p className="mt-3 text-2xl font-semibold text-[#855D16] sm:text-3xl">
                {counts.pending}
              </p>
              <p className="mt-1 hidden text-xs text-[#8B938E] sm:block">
                Awaiting a response
              </p>
            </div>

            <div className="rounded-xl border border-[#E6DED0] bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#6B7771]">
                <span className="h-2 w-2 rounded-full bg-[#398357]" />
                Approved
              </div>
              <p className="mt-3 text-2xl font-semibold text-[#25633D] sm:text-3xl">
                {counts.approved}
              </p>
              <p className="mt-1 hidden text-xs text-[#8B938E] sm:block">
                Ready for confirmation
              </p>
            </div>

            <div className="rounded-xl border border-[#E6DED0] bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#6B7771]">
                <span className="h-2 w-2 rounded-full bg-[#C65B48]" />
                Declined
              </div>
              <p className="mt-3 text-2xl font-semibold text-[#A33B29] sm:text-3xl">
                {counts.rejected}
              </p>
              <p className="mt-1 hidden text-xs text-[#8B938E] sm:block">
                Requests not approved
              </p>
            </div>
          </div>
        </section>

        {/* Filters */}
        <section className="mb-7 border-b border-[#E6DED0]">
          <div
            className="flex gap-6 overflow-x-auto"
            role="group"
            aria-label="Filter viewing requests by status"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.key;
              const count = counts[tab.key];

              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative shrink-0 pb-4 text-sm font-medium transition ${
                    selected
                      ? "text-[#1F3A34]"
                      : "text-[#7B8580] hover:text-[#1F3A34]"
                  } ${FOCUS}`}
                >
                  {tab.label}
                  <span className="ml-1.5 text-xs text-[#8B938E]">
                    {count}
                  </span>

                  {selected && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#1F3A34]" />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Loading skeleton */}
        {loading && (
          <div className="space-y-6">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="flex animate-pulse flex-col overflow-hidden rounded-xl border border-[#E6DED0] bg-white sm:flex-row"
              >
                <div className="h-56 bg-[#E8E9E3] sm:h-52 sm:w-72" />
                <div className="flex-1 space-y-4 p-6">
                  <div className="h-4 w-1/3 rounded bg-[#E8E9E3]" />
                  <div className="h-6 w-2/3 rounded bg-[#E8E9E3]" />
                  <div className="h-4 w-1/2 rounded bg-[#E8E9E3]" />
                  <div className="h-10 w-1/3 rounded bg-[#E8E9E3]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && filtered.length === 0 && (
          <div className="rounded-2xl border border-[#E6DED0] bg-white px-6 py-16 text-center sm:py-20">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F0E6D3] text-[#1F3A34]">
              <EyeIcon />
            </div>

            <h3 className="mt-6 text-xl font-semibold text-[#1F3A34]">
              {activeTab === "all"
                ? "No viewing requests yet"
                : `No ${activeTab} requests`}
            </h3>

            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#6B7771]">
              {activeTab === "all"
                ? "You haven't requested a property viewing yet. Explore our available stays and find a place that feels like home."
                : `You don't currently have any ${activeTab} viewing requests.`}
            </p>

            {activeTab === "all" && (
              <Link
                href="/listings"
                className={`mt-7 inline-flex h-11 items-center justify-center rounded-lg bg-[#1F3A34] px-6 text-sm font-semibold text-white transition hover:bg-[#14241F] ${FOCUS}`}
              >
                Discover available stays
              </Link>
            )}

            {activeTab !== "all" && (
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className={`mt-7 text-sm font-semibold text-[#B5532C] underline underline-offset-4 ${FOCUS}`}
              >
                View all requests
              </button>
            )}
          </div>
        )}

        {/* Viewing request cards */}
        {!loading && filtered.length > 0 && (
          <div className="space-y-6">
            {filtered.map((request) => {
              const listing = getListing(request);
              const listingName = getListingName(listing);
              const listingImage = getListingImage(listing);
              const listingType = getListingType(listing);
              const price = getListingPrice(listing);

              const isExpanded = expanded === request._id;
              const isPending = request.status === "pending";

              const isFuture =
                new Date(request.preferredDate).getTime() > Date.now();

              return (
                <article
                  key={request._id}
                  className="group overflow-hidden rounded-xl border border-[#E6DED0] bg-white transition duration-200 hover:border-[#CBBFA8] hover:shadow-[0_8px_30px_rgba(31,58,52,0.07)]"
                >
                  <div className="flex flex-col md:flex-row">
                    {/* Property image */}
                    <div className="relative h-60 w-full shrink-0 overflow-hidden bg-[#E8E9E3] md:h-auto md:min-h-[265px] md:w-[290px]">
                      <Image
                        src={listingImage}
                        alt={listingName}
                        fill
                        sizes="(max-width: 768px) 100vw, 290px"
                        className="object-cover transition duration-500 group-hover:scale-[1.03]"
                      />

                      <div className="absolute left-4 top-4">
                        <span className="rounded-md bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#1F3A34] shadow-sm">
                          {listingType}
                        </span>
                      </div>
                    </div>

                    {/* Property information */}
                    <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-6 lg:p-7">
                      {/* Heading */}
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B5532C]">
                            Your viewing request
                          </p>

                          <h3 className="mt-2 text-xl font-semibold leading-snug text-[#1F3A34] sm:text-2xl">
                            {listingName}
                          </h3>

                          {price && (
                            <p className="mt-2 text-sm text-[#6B7771]">
                              <span className="font-semibold text-[#1F3A34]">
                                {formatPrice(price.amount, price.currency)}
                              </span>
                              <span className="ml-1">{price.suffix}</span>
                            </p>
                          )}
                        </div>

                        <div className="shrink-0">
                          <StatusBadge status={request.status} />
                        </div>
                      </div>

                      {/* Divider */}
                      <div className="my-5 border-t border-[#EEE9E0]" />

                      {/* Viewing information */}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F0E6D3] text-[#1F3A34]">
                            <CalendarIcon />
                          </div>

                          <div>
                            <p className="text-xs text-[#89918C]">
                              Preferred viewing date
                            </p>
                            <p className="mt-1 text-sm font-semibold text-[#1F3A34]">
                              {fmt(request.preferredDate)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F0E6D3] text-[#1F3A34]">
                            <ClockIcon />
                          </div>

                          <div>
                            <p className="text-xs text-[#89918C]">
                              Request submitted
                            </p>
                            <p className="mt-1 text-sm font-semibold text-[#1F3A34]">
                              {timeAgo(request.createdAt)}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Status information */}
                      <div className="mt-5">
                        {request.status === "pending" && (
                          <div className="rounded-lg border border-[#EBD6A4] bg-[#FBF7EB] px-4 py-3">
                            <p className="text-sm leading-6 text-[#855D16]">
                              Your request is being reviewed. Our team will
                              contact you once your viewing has been reviewed.
                            </p>
                          </div>
                        )}

                        {request.status === "approved" && (
                          <div className="rounded-lg border border-[#C6DDCE] bg-[#EFF6F1] px-4 py-3">
                            <p className="text-sm leading-6 text-[#25633D]">
                              Great news! Your viewing request has been
                              approved. Our team will contact you to confirm
                              the arrangements.
                            </p>
                          </div>
                        )}

                        {request.status === "rejected" && (
                          <div className="rounded-lg border border-[#F0C9C0] bg-[#FDF2EF] px-4 py-3">
                            <p className="text-sm leading-6 text-[#A33B29]">
                              Unfortunately, this viewing request was declined.
                              You can explore other available stays or submit
                              a new request.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        {listing?._id && (
                          <Link
                            href={`/listings/${listing._id}`}
                            className={`inline-flex h-10 items-center justify-center rounded-lg bg-[#1F3A34] px-4 text-sm font-semibold text-white transition hover:bg-[#14241F] ${FOCUS}`}
                          >
                            View property
                          </Link>
                        )}

                        {request.message && (
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setExpanded(isExpanded ? null : request._id)
                            }
                            className={OUTLINE_BTN}
                          >
                            {isExpanded ? "Hide message" : "View message"}
                            <ChevronIcon rotated={isExpanded} />
                          </button>
                        )}

                        {isPending && isFuture && (
                          <button
                            type="button"
                            onClick={() => handleCancel(request._id)}
                            disabled={cancelling === request._id}
                            className={`inline-flex h-10 items-center justify-center rounded-lg border border-[#F0C9C0] bg-white px-4 text-sm font-medium text-[#A33B29] transition hover:bg-[#FDF2EF] disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto ${FOCUS}`}
                          >
                            {cancelling === request._id
                              ? "Cancelling..."
                              : "Cancel request"}
                          </button>
                        )}

                        {request.status === "rejected" && (
                          <Link
                            href="/listings"
                            className={`inline-flex h-10 items-center justify-center rounded-lg border border-[#B5532C] px-4 text-sm font-semibold text-[#B5532C] transition hover:bg-[#B5532C] hover:text-white sm:ml-auto ${FOCUS}`}
                          >
                            Explore other stays
                          </Link>
                        )}
                      </div>

                      {/* Expanded message */}
                      {isExpanded && request.message && (
                        <div className="mt-5 border-t border-[#EEE9E0] pt-5">
                          <p className="text-xs font-semibold uppercase tracking-[0.13em] text-[#B5532C]">
                            Your message
                          </p>

                          <p className="mt-3 rounded-lg bg-[#FAF5EC] p-4 text-sm leading-7 text-[#3C4A46]">
                            {request.message}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Explore more */}
        {!loading && requests.length > 0 && (
          <section className="mt-12 overflow-hidden rounded-2xl bg-[#1F3A34] px-6 py-9 sm:px-10 sm:py-11">
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F2C4A8]">
                  Find your next stay
                </p>

                <h2 className="mt-2 text-2xl font-semibold text-white sm:text-3xl">
                  Still looking for the right place?
                </h2>

                <p className="mt-2 max-w-lg text-sm leading-6 text-[#DCE5E1]">
                  Explore our available accommodation and find a space that
                  suits your lifestyle.
                </p>
              </div>

              <Link
                href="/listings"
                className={`inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-[#F2C4A8] px-6 text-sm font-semibold text-[#1F3A34] transition hover:bg-white ${FOCUS}`}
              >
                Browse available stays
              </Link>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
