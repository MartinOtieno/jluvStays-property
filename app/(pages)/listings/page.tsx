// app/(pages)/listings/page.tsx

"use client";

import { use, useEffect, useState, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import { DURATION_RULES, validateDuration } from "@/lib/durationRules";

type RentalType = "long_term" | "mid_term" | "short_term";

interface UnitApiShape {
  _id: string;
  title: string;
  description: string;
  rentalType: RentalType;
  pricePerMonth?: number;
  furnished?: boolean;
  images: string[];
  amenities: string[];
  bedrooms: number;
  status: "active" | "inactive" | "archived";
}

interface RoomApiShape {
  _id: string;
  label: string;
  description: string;
  pricePerNight: number;
  furnished: boolean;
  images: string[];
  currentTenant: string | null;
  status: "active" | "inactive";
}

// Normalized shape used by the listings grid.
interface Listing {
  _id: string;
  name: string;
  description: string;
  rentalType: RentalType;
  price: number;
  priceUnit: "month" | "night";
  furnished: boolean;
  images: string[];
  amenities: string[];
  isAvailable: boolean;
  href: string;
}

interface ListingsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

// -----------------------------------------------
// Rental type tabs
//
// IMPORTANT:
// "Short Term" represents ROOMS.
// Short-term Units are NOT displayed publicly.
// -----------------------------------------------

const RENTAL_TYPE_TABS: { value: RentalType | "all"; label: string }[] = [
  { value: "all", label: "All Stays" },
  { value: "long_term", label: "Long Term" },
  { value: "mid_term", label: "Mid Term" },
  { value: "short_term", label: "Short Term" },
];

const RENTAL_TYPE_LABEL: Record<RentalType, string> = {
  long_term: "Long Term",
  mid_term: "Mid Term",
  short_term: "Short Term",
};

const PLACEHOLDER_IMAGES: Record<RentalType, string> = {
  long_term: "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800",
  mid_term: "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=800",
  short_term: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800",
};

// min-w-0 stops native date inputs from overflowing their column on small screens
const INPUT_CLASS =
  "block w-full min-w-0 px-3 py-2.5 border border-[#1F3A34]/20 rounded-lg bg-white text-[#1F3A34] text-sm focus:outline-none focus:ring-2 focus:ring-[#B5532C]";
const LABEL_CLASS = "block text-sm font-medium text-[#1F3A34] mb-1";

// Round white arrow buttons on the photo carousel
const ARROW_CLASS =
  "absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1F3A34] shadow-md transition hover:bg-white hover:scale-105";

// -----------------------------------------------
// Convert Unit -> Listing
// -----------------------------------------------

function unitToListing(p: UnitApiShape): Listing {
  return {
    _id: p._id,
    name: p.title || "Untitled unit",
    description: p.description,
    rentalType: p.rentalType,
    price: p.pricePerMonth ?? 0,
    priceUnit: "month",
    furnished: Boolean(p.furnished),
    images: p.images ?? [],
    amenities: p.amenities ?? [],
    isAvailable: p.status === "active",
    href: `/units/${p._id}`,
  };
}

// -----------------------------------------------
// Convert Room -> Listing
// Rooms are always treated as short-term listings.
// -----------------------------------------------

function roomToListing(r: RoomApiShape): Listing {
  return {
    _id: r._id,
    name: r.label || "Untitled room",
    description: r.description,
    rentalType: "short_term",
    price: r.pricePerNight ?? 0,
    priceUnit: "night",
    furnished: r.furnished,
    images: r.images ?? [],
    amenities: [],
    isAvailable: r.currentTenant === null && r.status === "active",
    href: `/rooms/${r._id}`,
  };
}

// ───────────────────────────────────────────────
// Listing card with a photo carousel
//
// The whole card is still clickable: the title link is
// stretched over the card with an ::after overlay. The
// arrows and dots sit above that overlay (z-10), so
// clicking them changes the photo instead of opening
// the listing.
// ───────────────────────────────────────────────

function ListingCard({ listing }: { listing: Listing }) {
  const photos = listing.images.filter(Boolean);
  const slides =
    photos.length > 0 ? photos : [PLACEHOLDER_IMAGES[listing.rentalType]];
  const last = slides.length - 1;
  const hasMultiple = slides.length > 1;

  const [index, setIndex] = useState(0);

  return (
    <div className="group relative bg-white rounded-2xl overflow-hidden flex flex-col min-w-0 shadow-sm hover:shadow-xl hover:-translate-y-1 transition duration-300">
      {/* Image carousel */}
      <div className="relative w-full h-56 sm:h-64 md:h-72 lg:h-80 overflow-hidden">
        <div
          className="flex h-full transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {slides.map((src, i) => (
            <div
              key={`${src}-${i}`}
              className="relative h-full w-full shrink-0 overflow-hidden"
            >
              {/* Only the current photo and its neighbours are loaded */}
              {Math.abs(i - index) <= 1 && (
                <Image
                  src={src}
                  alt={`${listing.name || "Listing"} – photo ${i + 1}`}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              )}
            </div>
          ))}
        </div>

        {/* Rental type */}
        <span className="absolute top-3 left-3 px-3 py-1 bg-[#1F3A34]/90 text-[#FAF5EC] text-xs font-medium rounded-full">
          {RENTAL_TYPE_LABEL[listing.rentalType]}
        </span>

        {hasMultiple && (
          <>
            {/* Previous */}
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex(index - 1)}
                aria-label="Previous photo"
                className={`${ARROW_CLASS} left-3`}
              >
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
              </button>
            )}

            {/* Next */}
            {index < last && (
              <button
                type="button"
                onClick={() => setIndex(index + 1)}
                aria-label="Next photo"
                className={`${ARROW_CLASS} right-3`}
              >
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
              </button>
            )}

            {/* Dots */}
            <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/30 px-2 py-1.5">
              {slides.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-current={i === index}
                  className={
                    "h-1.5 rounded-full transition-all " +
                    (i === index
                      ? "w-4 bg-white"
                      : "w-1.5 bg-white/60 hover:bg-white")
                  }
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Info */}
      <div className="p-4 sm:p-6 flex flex-col flex-1">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4 mb-2">
          <h3 className="font-sans font-bold text-xl sm:text-2xl tracking-[-0.01em] text-[#1F2D2A] break-words min-w-0">
            {/* Stretched link: makes the whole card clickable */}
            <Link
              href={listing.href}
              className="after:absolute after:inset-0"
            >
              {listing.name}
            </Link>
          </h3>

          <p className="text-[#B5532C] font-semibold text-lg whitespace-nowrap sm:pt-1">
            ${listing.price.toLocaleString()}
            <span className="text-[#1F3A34]/50 text-sm font-normal">
              /{listing.priceUnit}
            </span>
          </p>
        </div>

        <p className="text-[#4A5A55] font-normal text-sm mb-4 line-clamp-2">
          {listing.description || "No description available."}
        </p>

        {/* Amenities */}
        {listing.amenities.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {listing.amenities.slice(0, 3).map(amenity => (
              <span
                key={amenity}
                className="px-2.5 py-1 bg-[#F0E6D3] text-[#1F3A34] text-xs rounded-full"
              >
                {amenity}
              </span>
            ))}

            {listing.amenities.length > 3 && (
              <span className="px-2.5 py-1 bg-[#F0E6D3] text-[#1F3A34]/60 text-xs rounded-full">
                +{listing.amenities.length - 3} more
              </span>
            )}
          </div>
        )}

        {/* View details */}
        <div className="mt-auto">
          <div className="py-2.5 group-hover:opacity-90 text-[#B5532C] font-sans font-bold text-sm transition">
            View details →
          </div>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────────────────────────────
// Listings page
// ───────────────────────────────────────────────

export default function ListingsPage({ searchParams }: ListingsPageProps) {
  const router = useRouter();
  const query = use(searchParams);

  const initialType = typeof query.type === "string" ? query.type : "";

  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [whatsapp, setWhatsapp] = useState("");

  const [rentalType, setRentalType] = useState<RentalType | "all">(
    initialType === "long_term" ||
      initialType === "mid_term" ||
      initialType === "short_term"
      ? initialType
      : "all"
  );

  const [moveIn, setMoveIn] = useState(
    typeof query.moveIn === "string" ? query.moveIn : ""
  );
  const [moveOut, setMoveOut] = useState(
    typeof query.moveOut === "string" ? query.moveOut : ""
  );
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const availableCount = listings.filter(l => l.isAvailable).length;

  const fetchListings = useCallback(
    async (
      type = rentalType,
      min = minPrice,
      max = maxPrice,
      moveInVal = moveIn,
      moveOutVal = moveOut
    ) => {
      setLoading(true);
      setError("");

      const dateParams = new URLSearchParams();
      if (moveInVal) dateParams.set("moveIn", moveInVal);
      if (moveOutVal) dateParams.set("moveOut", moveOutVal);
      if (min) dateParams.set("minPrice", min);
      if (max) dateParams.set("maxPrice", max);

      try {
        // Determine what should be displayed
        const wantLongTermUnits = type === "all" || type === "long_term";
        const wantMidTermUnits = type === "all" || type === "mid_term";
        const wantRooms = type === "all" || type === "short_term";

        // There is NO request for rentalType=short_term when fetching units.
        const longTermParams = new URLSearchParams(dateParams);
        longTermParams.set("rentalType", "long_term");

        const midTermParams = new URLSearchParams(dateParams);
        midTermParams.set("rentalType", "mid_term");

        // Fetch data
        const [longTermRes, midTermRes, roomsRes] = await Promise.all([
          wantLongTermUnits
            ? fetch(`/api/units?${longTermParams.toString()}`).catch(() => null)
            : Promise.resolve(null),

          wantMidTermUnits
            ? fetch(`/api/units?${midTermParams.toString()}`).catch(() => null)
            : Promise.resolve(null),

          wantRooms
            ? fetch(`/api/rooms?${dateParams.toString()}`).catch(() => null)
            : Promise.resolve(null),
        ]);

        // Parse responses
        const longTermData = longTermRes?.ok
          ? await longTermRes.json()
          : { success: false };

        const midTermData = midTermRes?.ok
          ? await midTermRes.json()
          : { success: false };

        const roomsData = roomsRes?.ok
          ? await roomsRes.json()
          : { success: false };

        // Long-term units
        // Extra filtering ensures that even if the API accidentally returns
        // another type, it cannot appear publicly.
        const longTermUnits: Listing[] = longTermData.success
          ? longTermData.data
              .filter(
                (p: UnitApiShape) =>
                  p.status === "active" && p.rentalType === "long_term"
              )
              .map(unitToListing)
          : [];

        // Mid-term units
        const midTermUnits: Listing[] = midTermData.success
          ? midTermData.data
              .filter(
                (p: UnitApiShape) =>
                  p.status === "active" && p.rentalType === "mid_term"
              )
              .map(unitToListing)
          : [];

        // Rooms are the public short-term listings.
        const rooms: Listing[] = roomsData.success
          ? roomsData.data
              .filter((r: RoomApiShape) => r.status === "active")
              .map(roomToListing)
          : [];

        // Combine listings (short-term Units are NOT included)
        setListings([...longTermUnits, ...midTermUnits, ...rooms]);

        // Error handling
        if (!longTermData.success && wantLongTermUnits) {
          setError(
            prev => prev || "Long-term listings aren't available right now."
          );
        }

        if (!midTermData.success && wantMidTermUnits) {
          setError(
            prev => prev || "Mid-term listings aren't available right now."
          );
        }

        if (!roomsData.success && wantRooms) {
          setError(prev => prev || "Rooms aren't available right now.");
        }
      } catch (err) {
        console.error("Failed to fetch listings:", err);
        setError("Something went wrong. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [rentalType, minPrice, maxPrice, moveIn, moveOut]
  );

  // ─────────────────────────────────────────────
  // Initial fetch
  // ─────────────────────────────────────────────

  useEffect(() => {
    fetchListings();
    // Only run on mount.
    // Subsequent fetches are triggered explicitly by Search/Clear.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─────────────────────────────────────────────
  // WhatsApp number (from property settings)
  // ─────────────────────────────────────────────

  useEffect(() => {
    fetch("/api/property-settings")
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          setWhatsapp(data.data?.whatsapp?.replace(/\D/g, "") ?? "");
        }
      })
      .catch(() => {});
  }, []);

  // ─────────────────────────────────────────────
  // Search
  // ─────────────────────────────────────────────

  const handleSearch = () => {
    // Only enforce duration when a specific rental type is selected
    // and both dates have been supplied.
    if (rentalType !== "all" && moveIn && moveOut) {
      const validationError = validateDuration(rentalType, moveIn, moveOut);

      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setError("");

    const params = new URLSearchParams();
    if (rentalType !== "all") params.set("type", rentalType);
    if (moveIn) params.set("moveIn", moveIn);
    if (moveOut) params.set("moveOut", moveOut);

    const queryString = params.toString();

    router.replace(queryString ? `/listings?${queryString}` : "/listings");

    fetchListings();
  };

  // ─────────────────────────────────────────────
  // Clear filters
  // ─────────────────────────────────────────────

  const handleClear = () => {
    setRentalType("all");
    setMoveIn("");
    setMoveOut("");
    setMinPrice("");
    setMaxPrice("");
    setError("");

    router.replace("/listings");

    fetchListings("all", "", "", "", "");
  };

  // ─────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#F0E6D3] overflow-x-hidden">
      <Navbar />

      {/* One container controls the left/right padding for the header and the content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-24">

        {/* ── Page Header ── */}
        <section className="pt-10 pb-6 sm:pt-14 sm:pb-8 md:pt-20 md:pb-10">
          <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-[#B5532C] mb-3 sm:mb-4">
            6142 S Rhodes Ave, Chicago
          </p>
          <h1 className="font-serif font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-3">
            Find a home that hosts you
          </h1>
          <p className="font-sans text-base md:text-lg leading-relaxed text-[#3C4A46] text-pretty max-w-2xl">
            Every unit is fully furnished and move-in ready, five minutes from
            the University of Chicago.
          </p>
        </section>

        <div className="pb-12 sm:pb-16">
          {/* ── Filters Bar ── */}
          <div className="mb-8">
            {/* Rental type tabs */}
            <div className="flex flex-wrap items-center gap-2 mb-6">
              {RENTAL_TYPE_TABS.map(tab => (
                <button
                  key={tab.value}
                  onClick={() => setRentalType(tab.value)}
                  className={
                    "px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-sm font-medium border transition " +
                    (rentalType === tab.value
                      ? "bg-[#1F3A34] border-[#1F3A34] text-[#FFFFFF]"
                      : "border-[#3C4A46] border-2 text-[#1F2D2A] font-bold hover:border-[#1F3A34] hover:text-[#1F2D2A]")
                  }
                >
                  {tab.label}
                </button>
              ))}

              {(loading || listings.length > 0) && (
                <p className="w-full sm:w-auto text-sm sm:text-base md:text-lg py-1 sm:py-2 sm:px-4 text-[#B5532C] font-sans">
                  {loading
                    ? "Loading listings..."
                    : `${availableCount} ${availableCount === 1 ? "home" : "homes"} available`}
                </p>
              )}
            </div>

            {rentalType !== "all" && (
              <p className="text-xs text-[#1F3A34]/60 mb-4">
                {DURATION_RULES[rentalType].helperText}
              </p>
            )}

            {/* Filters: 2-column grid on phones, one row on large screens */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:flex lg:flex-wrap lg:items-end">
              <div className="min-w-0 lg:flex-1 lg:min-w-[140px]">
                <label className={LABEL_CLASS}>Move-in</label>
                <input
                  type="date"
                  value={moveIn}
                  onChange={e => setMoveIn(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="min-w-0 lg:flex-1 lg:min-w-[140px]">
                <label className={LABEL_CLASS}>Move-out</label>
                <input
                  type="date"
                  value={moveOut}
                  onChange={e => setMoveOut(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="min-w-0 lg:flex-1 lg:min-w-[120px]">
                <label className={LABEL_CLASS}>Min Price ($)</label>
                <input
                  type="number"
                  value={minPrice}
                  onChange={e => setMinPrice(e.target.value)}
                  placeholder="e.g. 50"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="min-w-0 lg:flex-1 lg:min-w-[120px]">
                <label className={LABEL_CLASS}>Max Price ($)</label>
                <input
                  type="number"
                  value={maxPrice}
                  onChange={e => setMaxPrice(e.target.value)}
                  placeholder="e.g. 2000"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="col-span-2 flex gap-2 lg:col-span-1">
                <button
                  onClick={handleSearch}
                  className="flex-1 lg:flex-none px-6 py-2.5 bg-[#B5532C] hover:opacity-90 text-white text-sm font-medium rounded-full transition"
                >
                  Search
                </button>

                <button
                  onClick={handleClear}
                  className="flex-1 lg:flex-none px-6 py-2.5 border border-[#1F3A34]/20 hover:bg-[#F0E6D3]/60 text-[#1F3A34] text-sm font-medium rounded-full transition"
                >
                  Clear
                </button>
              </div>
            </div>

            {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
          </div>

          {/* ── Loading Skeleton ── */}
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
              {[1, 2, 3, 4].map(i => (
                <div
                  key={i}
                  className="bg-white rounded-2xl overflow-hidden border border-[#1F3A34]/10 shadow-sm animate-pulse"
                >
                  <div className="h-56 sm:h-64 md:h-72 lg:h-80 bg-[#1F3A34]/10" />
                  <div className="p-4 sm:p-6 space-y-3">
                    <div className="h-4 bg-[#1F3A34]/10 rounded w-3/4" />
                    <div className="h-4 bg-[#1F3A34]/10 rounded w-1/2" />
                    <div className="h-4 bg-[#1F3A34]/10 rounded w-2/3" />
                    <div className="h-10 bg-[#1F3A34]/10 rounded-full mt-4" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Error State ── */}
          {!loading && error && listings.length === 0 && (
            <div className="text-center py-16 sm:py-20">
              <p className="text-red-600 text-lg mb-4">{error}</p>

              <button
                onClick={() => fetchListings()}
                className="px-6 py-2.5 bg-[#B5532C] text-white text-sm font-medium rounded-full hover:opacity-90 transition"
              >
                Try Again
              </button>
            </div>
          )}

          {/* ── Empty State ── */}
          {!loading && !error && listings.length === 0 && (
            <div className="text-center py-16 sm:py-20">
              <h3 className="font-serif font-normal text-2xl text-[#1F3A34] mb-2">
                No listings found
              </h3>

              <p className="text-[#1F3A34]/70 mb-6">
                Try adjusting your filters to see more results.
              </p>

              <button
                onClick={handleClear}
                className="px-6 py-2.5 bg-[#B5532C] text-white text-sm font-medium rounded-full hover:opacity-90 transition"
              >
                Clear Filters
              </button>
            </div>
          )}

          {/* ── Listings Grid (1 column on phones, 2 from md up) ── */}
          {!loading && listings.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
              {listings.map(listing => (
                <ListingCard key={listing._id} listing={listing} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Help / CTA ── */}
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
              className="px-6 py-3 bg-[#B5532C] hover:opacity-90 text-white text-sm font-bold rounded-full transition duration-200 shadow-lg whitespace-nowrap"
            >
              Request a Viewing
            </Link>

            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="px-6 py-3 border-2 border-white text-white text-sm font-bold rounded-full hover:bg-white/10 transition duration-200 whitespace-nowrap"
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