// room-booking/app/(pages)/units/[id]/page.tsx

"use client";

import { useEffect, useMemo, useState, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";

type RentalType = "long_term" | "mid_term";

interface UnitImage {
  url: string;
  label?: string;
}

interface Unit {
  _id: string;
  title?: string;
  Space_name?: string;
  Space_id?: string;
  description?: string;
  rentalType: RentalType;
  bedrooms?: number;
  Minimum_Stay_Days?: number;
  pricePerMonth?: number;
  currency?: string;
  furnished?: boolean;
  // string[] or UnitImage[]: both are handled.
  images?: string[] | UnitImage[];
  amenities?: string[];
  status: "active" | "inactive" | "archived";
}

interface Photo {
  url: string;
  label: string;
}

const RENTAL_TYPE_LABEL: Record<RentalType, string> = {
  long_term: "Long-term stay",
  mid_term: "Mid-term stay",
};

const PLACEHOLDER_IMAGES: Record<RentalType, string> = {
  long_term: "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1000",
  mid_term: "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=1000",
};

const INPUT_CLASS =
  "block w-full min-w-0 px-3 py-2.5 border border-[#1F3A34]/20 rounded-lg bg-white text-[#1F3A34] text-sm placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C]";

const LABEL_CLASS = "block text-sm font-medium text-[#1F3A34] mb-1";

const CARD_CLASS =
  "bg-white rounded-2xl border border-[#1F3A34]/10 shadow-sm p-5";

const PAGE_CONTAINER = "max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-24";

const EYEBROW_CLASS =
  "text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]";

const CHIP_CLASS = "px-3 py-1 rounded-full text-xs font-medium";

// Round white buttons (photo arrows and the close button)
const CIRCLE_BTN =
  "z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#1F3A34] shadow-md transition hover:bg-white hover:scale-105";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getLocalDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function wholeMonthsUp(start: Date, end: Date) {
  const millisecondsPerMonth = 1000 * 60 * 60 * 24 * 30;

  return Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / millisecondsPerMonth)
  );
}

function formatMoney(amount: number, currency: string) {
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

// Accepts plain URL strings or { url, label } objects. A path without a
// leading slash gets one, because next/image rejects it otherwise.
function normalizeImages(raw: unknown): Photo[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .map((item): Photo | null => {
      if (typeof item === "string") return { url: item, label: "" };

      if (item && typeof item === "object") {
        const o = item as { url?: unknown; label?: unknown };
        if (typeof o.url === "string") {
          return { url: o.url, label: typeof o.label === "string" ? o.label : "" };
        }
      }

      return null;
    })
    .filter((photo): photo is Photo => photo !== null)
    .map(photo => ({ ...photo, url: photo.url.trim() }))
    .filter(photo => photo.url !== "")
    .map(photo => ({
      ...photo,
      url: /^(https?:\/\/|\/|data:)/.test(photo.url) ? photo.url : `/${photo.url}`,
    }));
}

function ChevronLeft() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

// ─── Page content ────────────────────────────────────────────────────────────

function UnitDetailContent() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session } = useSession();

  const [unit, setUnit] = useState<Unit | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [buildingAddress, setBuildingAddress] = useState("");
  const [whatsapp, setWhatsapp] = useState("");

  const [activeImage, setActiveImage] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [shareNote, setShareNote] = useState("");

  const [moveIn, setMoveIn] = useState(searchParams.get("moveIn") ?? "");
  const [moveOut, setMoveOut] = useState(searchParams.get("moveOut") ?? "");

  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState("");

  const [showViewingForm, setShowViewingForm] = useState(false);
  const [viewingDate, setViewingDate] = useState("");
  const [viewingMessage, setViewingMessage] = useState("");
  const [viewingSubmitting, setViewingSubmitting] = useState(false);
  const [viewingError, setViewingError] = useState("");
  const [viewingSuccess, setViewingSuccess] = useState("");

  const today = getLocalDate();

  // Load unit
  useEffect(() => {
    const loadUnit = async () => {
      setLoading(true);
      setNotFound(false);

      try {
        const res = await fetch(`/api/units/${id}`);
        const data = await res.json().catch(() => ({}));

        if (!res.ok || !data?.success || !data?.data) {
          setNotFound(true);
          return;
        }

        setUnit(data.data);
        setActiveImage(0);
      } catch (error) {
        console.error("Failed to load unit:", error);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };

    if (id) loadUnit();
  }, [id]);

  // Load property address and WhatsApp number
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch("/api/property-settings");

        if (!res.ok) return;

        const data = await res.json().catch(() => ({}));
        const address = data?.data?.address ?? data?.address;

        if (typeof address === "string") {
          setBuildingAddress(address);
        } else if (address && typeof address === "object") {
          setBuildingAddress(
            [address.street, address.estate, address.city, address.country]
              .filter(Boolean)
              .join(", ")
          );
        }

        const number = data?.data?.whatsapp;
        if (typeof number === "string") {
          setWhatsapp(number.replace(/\D/g, ""));
        }
      } catch {
        // Address and WhatsApp are optional.
      }
    };

    loadSettings();
  }, []);

  // Photos, with a placeholder when the unit has none
  const displayImages: Photo[] = useMemo(() => {
    const photos = normalizeImages(unit?.images);
    if (photos.length > 0) return photos;

    return [
      { url: PLACEHOLDER_IMAGES[unit?.rentalType ?? "long_term"], label: "" },
    ];
  }, [unit]);

  const imageCount = displayImages.length;
  const hasMultiple = imageCount > 1;

  // Previous / next photo, wrapping around at both ends
  const step = (delta: number) =>
    setActiveImage(previous => (previous + delta + imageCount) % imageCount);

  // Keyboard navigation for the photo viewer
  useEffect(() => {
    if (!viewerOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setViewerOpen(false);

      if (event.key === "ArrowRight") {
        setActiveImage(previous => (previous + 1) % imageCount);
      }

      if (event.key === "ArrowLeft") {
        setActiveImage(previous => (previous - 1 + imageCount) % imageCount);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [viewerOpen, imageCount]);

  const unitName =
    unit?.title || unit?.Space_name || unit?.Space_id || "Rental unit";

  const amenities = unit?.amenities ?? [];
  const pricePerMonth = Number(unit?.pricePerMonth ?? 0);
  const currency = unit?.currency || "USD";

  const formattedPrice =
    pricePerMonth > 0 ? formatMoney(pricePerMonth, currency) : "Price on request";

  const months =
    moveIn && moveOut && new Date(moveOut) > new Date(moveIn)
      ? wholeMonthsUp(new Date(moveIn), new Date(moveOut))
      : 0;

  const estimatedTotal = months * pricePerMonth;

  const viewingMode =
    unit?.rentalType === "long_term"
      ? "in_person"
      : unit?.rentalType === "mid_term"
        ? "virtual"
        : null;

  const handleBook = async () => {
    setBookingError("");
    setBookingSuccess("");

    if (!session?.user) {
      router.push(`/login?callbackUrl=/units/${id}`);
      return;
    }

    if (!moveIn || !moveOut) {
      setBookingError("Please select your move-in and move-out dates.");
      return;
    }

    if (moveIn < today) {
      setBookingError("Move-in date cannot be in the past.");
      return;
    }

    if (new Date(moveOut) <= new Date(moveIn)) {
      setBookingError("Move-out date must be after move-in date.");
      return;
    }

    if (!unit) return;

    if (unit.status !== "active") {
      setBookingError("This property is currently unavailable.");
      return;
    }

    setSubmitting(true);

    try {
      const userId = (session.user as { id?: string }).id;

      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          rentalType: unit.rentalType,
          unitId: id,
          moveInDate: moveIn,
          moveOutDate: moveOut,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        setBookingError(data.message || "Unable to submit your booking request.");
        return;
      }

      setBookingSuccess(data.message || "Your booking request has been sent!");
    } catch (error) {
      console.error("Booking error:", error);
      setBookingError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestViewing = async () => {
    setViewingError("");
    setViewingSuccess("");

    if (!session?.user) {
      router.push(`/login?callbackUrl=/units/${id}`);
      return;
    }

    if (!viewingDate) {
      setViewingError("Please select your preferred date.");
      return;
    }

    if (viewingDate < today) {
      setViewingError("Please choose a future date.");
      return;
    }

    setViewingSubmitting(true);

    try {
      const userId = (session.user as { id?: string }).id;

      const res = await fetch("/api/viewing-request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          unitId: id,
          preferredDate: viewingDate,
          message: viewingMessage,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        setViewingError(data.message || "Unable to request a viewing.");
        return;
      }

      setViewingSuccess(data.message || "Your viewing request has been sent!");

      setShowViewingForm(false);
      setViewingDate("");
      setViewingMessage("");
    } catch (error) {
      console.error("Viewing request error:", error);
      setViewingError("Something went wrong. Please try again.");
    } finally {
      setViewingSubmitting(false);
    }
  };

  const shareListing = async () => {
    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({ title: unitName, url });
      } else {
        await navigator.clipboard.writeText(url);
        setShareNote("Link copied");
        setTimeout(() => setShareNote(""), 2500);
      }
    } catch {
      // Sharing may be cancelled by the user.
    }
  };

  // Loading screen
  // (overflow-x-clip, not -hidden: -hidden stops sticky elements from sticking)
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0E6D3] overflow-x-clip">
        <Navbar />

        <div className={`${PAGE_CONTAINER} py-10 px-10 animate-pulse`}>
          <div className="mb-6 h-4 w-1/3 rounded bg-[#1F3A34]/10" />

          <div className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-2 lg:row-start-1 h-72 rounded-2xl bg-[#1F3A34]/10" />
            <div className="lg:col-span-3 lg:col-start-3 lg:row-start-1 space-y-4">
              <div className="h-64 sm:h-80 rounded-2xl bg-[#1F3A34]/10" />
              <div className="h-48 rounded-2xl bg-[#1F3A34]/10" />
            </div>
          </div>
        </div>

        <Footer />
      </div>
    );
  }

  // Not found screen
  if (notFound || !unit) {
    return (
      <div className="min-h-screen bg-[#F0E6D3] overflow-x-clip">
        <Navbar />

        <div className={`${PAGE_CONTAINER} py-16 sm:py-24 text-center`}>
          <h1 className="font-serif font-normal text-2xl md:text-3xl text-[#1F3A34] mb-2">
            Unit not found
          </h1>

          <p className="text-[#1F3A34]/70 mb-6">
            This listing may have been removed or is no longer available.
          </p>

          <Link
            href="/listings"
            className="inline-block px-6 py-2.5 bg-[#B5532C] text-white text-sm font-medium rounded-full hover:opacity-90 transition"
          >
            Explore available units
          </Link>
        </div>

        <Footer />
      </div>
    );
  }

  const isListed = unit.status === "active";
  const currentImage = displayImages[activeImage] ?? displayImages[0];

  const altFor = (photo: Photo, index: number) =>
    photo.label || `${unitName} – photo ${index + 1}`;

  const mapsUrl = buildingAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(buildingAddress)}`
    : "";

  return (
    <div className="min-h-screen bg-[#F0E6D3] overflow-x-clip">
      <Navbar />

      {/* Photo viewer: a compact popup, not a full-screen takeover */}
      {viewerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setViewerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Property photos"
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F0E6D3]">
              <Image
                src={currentImage.url}
                alt={altFor(currentImage, activeImage)}
                fill
                sizes="(max-width: 768px) 100vw, 672px"
                className="object-contain"
              />

              <button
                type="button"
                onClick={() => setViewerOpen(false)}
                aria-label="Close photos"
                className={`${CIRCLE_BTN} absolute top-3 right-3`}
              >
                <CloseIcon />
              </button>

              {hasMultiple && (
                <>
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Previous photo"
                    className={`${CIRCLE_BTN} absolute left-3 top-1/2 -translate-y-1/2`}
                  >
                    <ChevronLeft />
                  </button>

                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Next photo"
                    className={`${CIRCLE_BTN} absolute right-3 top-1/2 -translate-y-1/2`}
                  >
                    <ChevronRight />
                  </button>
                </>
              )}

              <span className="absolute bottom-3 right-3 rounded-full bg-black/50 px-3 py-1 text-xs text-white backdrop-blur-sm">
                {activeImage + 1} / {imageCount}
              </span>
            </div>

            {currentImage.label && (
              <p className="px-1 pt-3 text-sm text-[#3C4A46]">{currentImage.label}</p>
            )}
          </div>
        </div>
      )}

      <div className={`${PAGE_CONTAINER} pt-8 pb-12 sm:pt-10 sm:pb-16`}>
        {/* Breadcrumb + share */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-sm text-[#3C4A46]"
          >
            <Link href="/" className="hover:text-[#B5532C] transition">
              Home
            </Link>

            <span aria-hidden="true">›</span>

            <Link href="/listings" className="hover:text-[#B5532C] transition">
              Listings
            </Link>

            <span aria-hidden="true">›</span>

            <span
              aria-current="page"
              className="text-[#1F3A34] font-medium break-words min-w-0"
            >
              {unitName}
            </span>
          </nav>

          <div className="flex items-center gap-3">
            {shareNote && (
              <span role="status" className="text-xs text-[#3C4A46]">
                {shareNote}
              </span>
            )}

            <button
              type="button"
              onClick={shareListing}
              className="text-sm font-medium text-[#B5532C] underline-offset-4 hover:underline"
            >
              Share
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 lg:items-start">
          <div className="contents lg:col-span-3 lg:col-start-3 lg:row-start-1 lg:block">

            {/* ── Photos ── */}
            <section aria-label="Photos" className="order-1 min-w-0 lg:mb-6">
              <div className="relative h-64 w-full overflow-hidden rounded-2xl shadow-sm sm:h-80">
                <Image
                  src={currentImage.url}
                  alt={altFor(currentImage, activeImage)}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 660px"
                  className="object-cover"
                />

                <button
                  type="button"
                  onClick={() => setViewerOpen(true)}
                  aria-label="Enlarge photo"
                  className="absolute inset-0 cursor-zoom-in"
                />

                {/* Only shown when the unit can't be booked */}
                {!isListed && (
                  <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-[#B5532C] px-3 py-1 text-xs font-medium text-white">
                    Unavailable
                  </span>
                )}

                {currentImage.label && (
                  <span className="pointer-events-none absolute bottom-3 left-3 max-w-[60%] truncate rounded-full bg-black/50 px-3 py-1.5 text-xs text-white backdrop-blur-sm sm:text-sm">
                    {currentImage.label}
                  </span>
                )}

                <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/50 px-3 py-1.5 text-xs text-white backdrop-blur-sm sm:text-sm">
                  {activeImage + 1} / {imageCount}
                </span>

                {hasMultiple && (
                  <>
                    <button
                      type="button"
                      onClick={() => step(-1)}
                      aria-label="Previous photo"
                      className={`${CIRCLE_BTN} absolute left-3 top-1/2 -translate-y-1/2`}
                    >
                      <ChevronLeft />
                    </button>

                    <button
                      type="button"
                      onClick={() => step(1)}
                      aria-label="Next photo"
                      className={`${CIRCLE_BTN} absolute right-3 top-1/2 -translate-y-1/2`}
                    >
                      <ChevronRight />
                    </button>
                  </>
                )}
              </div>

              {/* Thumbnails */}
              {hasMultiple && (
                <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6">
                  {displayImages.map((photo, index) => (
                    <button
                      key={`${photo.url}-${index}`}
                      type="button"
                      onClick={() => setActiveImage(index)}
                      aria-label={`Show photo ${index + 1}`}
                      aria-current={activeImage === index}
                      className={`relative h-14 sm:h-16 rounded-xl overflow-hidden border-2 transition ${
                        activeImage === index
                          ? "border-[#B5532C]"
                          : "border-transparent opacity-80 hover:opacity-100"
                      }`}
                    >
                      <Image
                        src={photo.url}
                        alt={altFor(photo, index)}
                        fill
                        sizes="(max-width: 768px) 20vw, 110px"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* ── Property details ── */}
            <div className={`${CARD_CLASS} order-3 min-w-0`}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className={`${EYEBROW_CLASS} mb-2`}>
                    {RENTAL_TYPE_LABEL[unit.rentalType]}
                  </p>

                  <h1 className="font-serif font-normal text-2xl md:text-3xl leading-tight tracking-[-0.01em] text-[#1F3A34] break-words">
                    {unitName}
                  </h1>

                  {buildingAddress && (
                    <p className="mt-1.5 text-sm text-[#3C4A46]">
                      {buildingAddress}
                      {mapsUrl && (
                        <>
                          {" · "}
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-[#B5532C] hover:underline underline-offset-4"
                          >
                            View on map
                          </a>
                        </>
                      )}
                    </p>
                  )}
                </div>

                <p className="whitespace-nowrap pt-1 text-xl font-semibold text-[#B5532C]">
                  {formattedPrice}
                  {pricePerMonth > 0 && (
                    <span className="text-sm font-normal text-[#1F3A34]/50">
                      /month
                    </span>
                  )}
                </p>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {unit.bedrooms !== undefined && (
                  <span className={`${CHIP_CLASS} bg-[#F0E6D3] text-[#1F3A34]`}>
                    {unit.bedrooms} {unit.bedrooms === 1 ? "bedroom" : "bedrooms"}
                  </span>
                )}

                {unit.Minimum_Stay_Days ? (
                  <span className={`${CHIP_CLASS} bg-[#F0E6D3] text-[#1F3A34]`}>
                    Minimum stay {unit.Minimum_Stay_Days} days
                  </span>
                ) : null}

                {typeof unit.furnished === "boolean" && (
                  <span className={`${CHIP_CLASS} bg-[#F0E6D3] text-[#1F3A34]`}>
                    {unit.furnished ? "Furnished" : "Unfurnished"}
                  </span>
                )}

                {!isListed && (
                  <span className={`${CHIP_CLASS} bg-[#B5532C] text-white`}>
                    Unavailable
                  </span>
                )}
              </div>

              <hr className="my-4 border-[#1F3A34]/10" />

              <div>
                <h2 className="font-serif font-normal text-lg tracking-[-0.01em] text-[#1F3A34] mb-1.5">
                  About this property
                </h2>

                <p className="whitespace-pre-line text-sm leading-relaxed text-[#4A5A55]">
                  {unit.description ||
                    "More information about this property will be available soon. Contact our team to learn more about the space."}
                </p>
              </div>

              {amenities.length > 0 && (
                <div className="mt-5">
                  <h2 className="font-serif font-normal text-lg tracking-[-0.01em] text-[#1F3A34] mb-2">
                    What this property offers
                  </h2>

                  <div className="flex flex-wrap gap-1.5">
                    {amenities.map((amenity, index) => (
                      <span
                        key={`${amenity}-${index}`}
                        className="rounded-full bg-[#F0E6D3] px-2.5 py-1 text-xs text-[#1F3A34]"
                      >
                        {amenity}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Booking form (top left) ── */}
          <aside
            aria-labelledby="booking-heading"
            className="order-2 min-w-0 space-y-5 lg:col-span-2 lg:col-start-1 lg:row-start-1 lg:sticky lg:top-24"
          >
            <div>
              <h2
                id="booking-heading"
                className="font-serif font-normal text-2xl md:text-3xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-2"
              >
                Reserve your home
              </h2>

              <p className="text-sm md:text-base leading-relaxed text-[#1F2D2A]">
                Choose your dates and request a booking. You won&apos;t be charged
                when you submit it, because our team reviews every request first.
              </p>
            </div>

            <form
              noValidate
              aria-labelledby="booking-heading"
              onSubmit={event => {
                event.preventDefault();
                handleBook();
              }}
              className={CARD_CLASS}
            >
              {/* Rate */}
              <div className="mb-4 flex items-baseline justify-between gap-3 rounded-xl bg-[#FAF5EC] px-4 py-3">
                <span className="text-xs text-[#3C4A46]">
                  {pricePerMonth > 0
                    ? "Rental payments are charged monthly."
                    : "Contact us for pricing."}
                </span>

                <span className="whitespace-nowrap font-semibold text-[#B5532C]">
                  {formattedPrice}
                  {pricePerMonth > 0 && (
                    <span className="text-xs font-normal text-[#1F3A34]/50">
                      /month
                    </span>
                  )}
                </span>
              </div>

              {bookingSuccess && (
                <p
                  role="status"
                  className="mb-4 rounded-lg border border-[#1F3A34]/20 bg-[#1F3A34]/10 px-4 py-3 text-sm text-[#1F3A34]"
                >
                  {bookingSuccess}
                </p>
              )}

              {bookingError && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {bookingError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label htmlFor="move-in" className={LABEL_CLASS}>
                    Move-in
                  </label>

                  <input
                    id="move-in"
                    type="date"
                    min={today}
                    value={moveIn}
                    onChange={event => {
                      setMoveIn(event.target.value);
                      setBookingError("");

                      if (
                        moveOut &&
                        event.target.value &&
                        moveOut <= event.target.value
                      ) {
                        setMoveOut("");
                      }
                    }}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="move-out" className={LABEL_CLASS}>
                    Move-out
                  </label>

                  <input
                    id="move-out"
                    type="date"
                    min={moveIn || today}
                    value={moveOut}
                    onChange={event => {
                      setMoveOut(event.target.value);
                      setBookingError("");
                    }}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Estimated price */}
              {months > 0 && pricePerMonth > 0 && (
                <div className="mt-4 rounded-xl bg-[#FAF5EC] p-3 text-sm">
                  <div className="flex justify-between gap-3 text-[#3C4A46]">
                    <span>
                      {formatMoney(pricePerMonth, currency)} × {months}{" "}
                      {months === 1 ? "month" : "months"}
                    </span>
                  </div>

                  <div className="mt-2 flex justify-between border-t border-[#1F3A34]/10 pt-2 font-semibold text-[#1F3A34]">
                    <span>Estimated total</span>
                    <span>{formatMoney(estimatedTotal, currency)}</span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[#3C4A46]">
                    Final charges and availability are confirmed when your
                    request is reviewed.
                  </p>
                </div>
              )}

              {isListed ? (
                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-4 w-full px-6 py-3 bg-[#B5532C] hover:opacity-90 text-white text-sm font-medium rounded-full transition shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {submitting
                    ? "Sending request..."
                    : session
                      ? "Request to Book"
                      : "Sign in to Book"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="mt-4 w-full px-6 py-3 bg-[#1F3A34]/10 text-[#1F3A34]/50 text-sm font-medium rounded-full cursor-not-allowed"
                >
                  Unit Not Available
                </button>
              )}

              <p className="mt-3 text-center text-xs leading-relaxed text-[#3C4A46]">
                Your request will be reviewed by the property management team.
              </p>
            </form>

            {/* Viewing request: in person for long stays, virtual for mid stays */}
            {viewingMode && (
              <section aria-labelledby="viewing-heading" className={CARD_CLASS}>
                <h2
                  id="viewing-heading"
                  className="font-serif font-normal text-lg tracking-[-0.01em] text-[#1F3A34] mb-1.5"
                >
                  Want to see it first?
                </h2>

                <p className="text-sm leading-relaxed text-[#3C4A46]">
                  Request a viewing before you book.{" "}
                  {viewingMode === "in_person"
                    ? "An in-person viewing is available."
                    : "A virtual viewing is available."}
                </p>

                {viewingSuccess && (
                  <p
                    role="status"
                    className="mt-4 rounded-lg border border-[#1F3A34]/20 bg-[#1F3A34]/10 px-4 py-3 text-sm text-[#1F3A34]"
                  >
                    {viewingSuccess}
                  </p>
                )}

                {!showViewingForm ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!session?.user) {
                        router.push(`/login?callbackUrl=/units/${id}`);
                        return;
                      }

                      setViewingSuccess("");
                      setShowViewingForm(true);
                    }}
                    className="mt-4 w-full px-6 py-2.5 border-2 border-[#B5532C] text-[#B5532C] hover:bg-[#B5532C]/5 text-sm font-medium rounded-full transition"
                  >
                    Request {viewingMode === "in_person" ? "in-person" : "virtual"}{" "}
                    viewing
                  </button>
                ) : (
                  <form
                    noValidate
                    onSubmit={event => {
                      event.preventDefault();
                      handleRequestViewing();
                    }}
                    className="mt-4 space-y-3"
                  >
                    <div>
                      <label htmlFor="viewing-date" className={LABEL_CLASS}>
                        Preferred date
                      </label>

                      <input
                        id="viewing-date"
                        type="date"
                        min={today}
                        value={viewingDate}
                        onChange={event => setViewingDate(event.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="viewing-message" className={LABEL_CLASS}>
                        Message{" "}
                        <span className="font-normal text-[#1F3A34]/50">
                          (optional)
                        </span>
                      </label>

                      <textarea
                        id="viewing-message"
                        rows={3}
                        value={viewingMessage}
                        onChange={event => setViewingMessage(event.target.value)}
                        placeholder="Tell us anything we should know..."
                        className={`${INPUT_CLASS} resize-none`}
                      />
                    </div>

                    {viewingError && (
                      <p
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                      >
                        {viewingError}
                      </p>
                    )}

                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setShowViewingForm(false);
                          setViewingError("");
                        }}
                        className="px-5 py-2.5 border border-[#1F3A34]/20 text-[#1F3A34] hover:bg-[#F0E6D3]/60 text-sm font-medium rounded-full transition"
                      >
                        Cancel
                      </button>

                      <button
                        type="submit"
                        disabled={viewingSubmitting}
                        className="flex-1 px-5 py-2.5 bg-[#B5532C] hover:opacity-90 text-white text-sm font-medium rounded-full transition disabled:opacity-60"
                      >
                        {viewingSubmitting ? "Sending..." : "Send request"}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}
          </aside>
        </div>
      </div>

      {/* ── Help / CTA (same as the listings page) ── */}
      <section className="bg-[#1F3A34] py-12 md:py-16 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="font-serif font-normal text-3xl md:text-4xl leading-tight tracking-[-0.01em] text-[#FAF5EC] mb-4">
            Not sure which stay fits?
          </h2>

          <p className="text-base md:text-lg leading-relaxed text-[#FAF5EC]/80 max-w-2xl mx-auto mb-8">
            Tell us your dates and what you need. We will match you, and for mid
            and long stays set up a visit before you commit.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/contact"
              className="px-6 py-3 bg-[#B5532C] hover:opacity-90 text-white text-sm font-semibold rounded-full transition duration-200 shadow-lg whitespace-nowrap"
            >
              Request a Viewing
            </Link>

            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="px-6 py-3 border-2 border-white text-white text-sm font-semibold rounded-full hover:bg-white/10 transition duration-200 whitespace-nowrap"
              >
                Chat on WhatsApp
              </a>
            )}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default function UnitDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F0E6D3]" />}>
      <UnitDetailContent />
    </Suspense>
  );
}