
"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import { DURATION_RULES, validateDuration } from "@/lib/durationRules";

type RentalType = "long_term" | "mid_term" | "short_term";
type TabValue = RentalType | "all";
type Currency = "all" | "USD" | "KES" | "EUR" | "GBP";

interface UnitApiShape {
  _id: string;
  Space_name?: string;
  description?: string;
  rentalType: RentalType;
  pricePerMonth?: number;
  currency?: string;
  images?: unknown;
  amenities?: string[];
  status: "active" | "inactive" | "archived";
}

interface RoomApiShape {
  _id: string;
  label?: string;
  description?: string;
  pricePerMonth?: number;
  currency?: string;
  images?: unknown;
  status?: "active" | "inactive";
  unit?: {
    description?: string;
    amenities?: string[];
  } | string | null;
}

interface Listing {
  _id: string;
  name: string;
  description: string;
  rentalType: RentalType;
  price: number;
  currency: string;
  images: string[];
  amenities: string[];
  isAvailable: boolean;
  href: string;
}

interface Filters {
  type: TabValue;
  min: string;
  max: string;
  currency: Currency;
  moveIn: string;
  moveOut: string;
}

interface ListingsPageProps {
  searchParams: Promise<{
    [key: string]: string | string[] | undefined;
  }>;
}

const RENTAL_TYPE_TABS: { value: TabValue; label: string }[] = [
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
  long_term:
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800",
  mid_term:
    "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=800",
  short_term:
    "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800",
};

const INPUT_CLASS =
  "block w-full min-w-0 px-3 py-2.5 border border-[#1F3A34]/20 rounded-lg bg-white text-[#1F3A34] text-sm focus:outline-none focus:ring-2 focus:ring-[#B5532C]";

const LABEL_CLASS =
  "block text-sm font-medium text-[#1F3A34] mb-1";

const CURRENCIES: Currency[] = ["all", "USD", "KES", "EUR", "GBP"];

const EMPTY_FILTERS: Filters = {
  type: "all",
  min: "",
  max: "",
  currency: "all",
  moveIn: "",
  moveOut: "",
};

function getImages(images: unknown): string[] {
  const list = Array.isArray(images) ? images : images ? [images] : [];

  return list
    .map(item => {
      if (typeof item === "string") {
        return item.trim();
      }

      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;

        for (const key of ["url", "secure_url", "src"]) {
          const value = obj[key];

          if (typeof value === "string" && value.trim()) {
            return value.trim();
          }
        }
      }

      return "";
    })
    .filter(Boolean);
}

function getQueryValue(
  value: string | string[] | undefined
): string {
  return typeof value === "string" ? value : "";
}

function isCurrency(value: string): value is Currency {
  return CURRENCIES.includes(value as Currency);
}

async function getRows<T>(url: string): Promise<T[] | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });

    if (!res.ok) {
      console.error(`[listings] ${url} responded with HTTP ${res.status}`);
      return null;
    }

    const json = await res.json();

    if (!json?.success || !Array.isArray(json.data)) {
      console.error(
        `[listings] ${url} returned an unexpected response`,
        json
      );
      return null;
    }

    return json.data as T[];
  } catch (err) {
    console.error(`[listings] ${url} failed`, err);
    return null;
  }
}

function unitToListing(u: UnitApiShape): Listing {
  return {
    _id: u._id,
    name: u.Space_name?.trim() || "Untitled unit",
    description: u.description ?? "",
    rentalType: u.rentalType,
    price: Number(u.pricePerMonth ?? 0),
    currency: u.currency || "USD",
    images: getImages(u.images),
    amenities: Array.isArray(u.amenities) ? u.amenities : [],
    isAvailable: u.status === "active",
    href: `/units/${u._id}`,
  };
}

function roomToListing(r: RoomApiShape): Listing {
  const unit =
    r.unit && typeof r.unit === "object" ? r.unit : null;

  return {
    _id: r._id,
    name: r.label?.trim() || "Untitled room",
    description: r.description || unit?.description || "",
    rentalType: "short_term",
    price: Number(r.pricePerMonth ?? 0),
    currency: r.currency || "USD",
    images: getImages(r.images),
    amenities: Array.isArray(unit?.amenities) ? unit.amenities : [],
    isAvailable: r.status === "active",
    href: `/rooms/${r._id}`,
  };
}

function ListingCard({ listing }: { listing: Listing }) {
  const fallback = PLACEHOLDER_IMAGES[listing.rentalType];
  const photos = listing.images.length > 0 ? listing.images : [fallback];

  const [activeImage, setActiveImage] = useState(0);

  const hasMultipleImages = photos.length > 1;

  const showPreviousImage = () => {
    setActiveImage(current =>
      current === 0 ? photos.length - 1 : current - 1
    );
  };

  const showNextImage = () => {
    setActiveImage(current =>
      current === photos.length - 1 ? 0 : current + 1
    );
  };

  return (
    <div className="group relative bg-white rounded-2xl overflow-hidden flex flex-col min-w-0 shadow-sm hover:shadow-xl hover:-translate-y-1 transition duration-300">
      <div
        className="relative h-56 sm:h-64 md:h-72 lg:h-80 bg-[#1F3A34]/10 overflow-hidden"
        onTouchStart={e => {
          e.currentTarget.dataset.touchStart = String(
            e.touches[0].clientX
          );
        }}
        onTouchEnd={e => {
          const start = Number(e.currentTarget.dataset.touchStart);
          const end = e.changedTouches[0].clientX;
          const difference = start - end;

          if (Math.abs(difference) > 50 && hasMultipleImages) {
            if (difference > 0) {
              showNextImage();
            } else {
              showPreviousImage();
            }
          }
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={photos[activeImage]}
          src={photos[activeImage]}
          alt={`${listing.name} - Photo ${activeImage + 1}`}
          loading="lazy"
          className="w-full h-full object-cover transition-opacity duration-300"
          onError={e => {
            const img = e.currentTarget;

            if (img.src !== fallback) {
              img.src = fallback;
            }
          }}
        />

        <span className="absolute top-3 left-3 px-3 py-1 bg-[#1F3A34]/90 text-[#FAF5EC] text-xs font-medium rounded-full">
          {RENTAL_TYPE_LABEL[listing.rentalType]}
        </span>

        {hasMultipleImages && (
          <button
            type="button"
            onClick={showPreviousImage}
            aria-label="Previous photo"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-black/50 hover:bg-black/75 text-white text-2xl transition z-10"
          >
            &#8249;
          </button>
        )}

        {hasMultipleImages && (
          <button
            type="button"
            onClick={showNextImage}
            aria-label="Next photo"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-black/50 hover:bg-black/75 text-white text-2xl transition z-10"
          >
            &#8250;
          </button>
        )}

        {hasMultipleImages && (
          <span className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-black/60 text-white text-xs font-medium">
            {activeImage + 1} / {photos.length}
          </span>
        )}

        {hasMultipleImages && photos.length <= 8 && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {photos.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setActiveImage(index)}
                aria-label={`View photo ${index + 1}`}
                className={`h-2 rounded-full transition-all ${
                  activeImage === index
                    ? "w-5 bg-white"
                    : "w-2 bg-white/60 hover:bg-white"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="p-4 sm:p-6 flex flex-col flex-1">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4 mb-2">
          <h3 className="font-sans font-semibold text-xl sm:text-2xl tracking-[-0.01em] text-[#1F2D2A] break-words min-w-0">
            {listing.name}
          </h3>

          <p className="text-[#B5532C] font-semibold text-lg whitespace-nowrap sm:pt-1">
            {listing.currency} {listing.price.toLocaleString()}
            <span className="text-[#1F3A34]/50 text-sm font-normal">
              /month
            </span>
          </p>
        </div>

        <p className="text-[#4A5A55] text-sm mb-4 line-clamp-2">
          {listing.description || "No description available."}
        </p>

        {listing.amenities.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {listing.amenities.slice(0, 3).map((amenity, i) => (
              <span
                key={`${amenity}-${i}`}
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

        <div className="mt-auto">
          <Link
            href={listing.href}
            aria-label={`View details for ${listing.name}`}
            className="inline-flex items-center gap-1 py-2.5 text-sm font-semibold text-[#B5532C] underline-offset-4 hover:underline after:absolute after:inset-0"
          >
            View details <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ListingsPage({
  searchParams,
}: ListingsPageProps) {
  const router = useRouter();
  const query = use(searchParams);

  const [filters, setFilters] = useState<Filters>(() => {
    const type = getQueryValue(query.type);
    const currency = getQueryValue(query.currency);

    return {
      type:
        type === "long_term" ||
        type === "mid_term" ||
        type === "short_term"
          ? type
          : "all",
      min: getQueryValue(query.min),
      max: getQueryValue(query.max),
      currency: isCurrency(currency) ? currency : "all",
      moveIn: getQueryValue(query.moveIn),
      moveOut: getQueryValue(query.moveOut),
    };
  });

  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [whatsapp, setWhatsapp] = useState("");

  const requestId = useRef(0);

  const fetchListings = useCallback(async (f: Filters) => {
    const id = ++requestId.current;

    setLoading(true);
    setError("");

    // Dates are sent to the API so availability can be checked
    // against existing pending and confirmed bookings.
    const params = new URLSearchParams();

    if (f.moveIn) params.set("moveIn", f.moveIn);
    if (f.moveOut) params.set("moveOut", f.moveOut);

    const unitParams = new URLSearchParams(params);

    const wantUnits =
      f.type === "all" ||
      f.type === "long_term" ||
      f.type === "mid_term";

    const wantRooms =
      f.type === "all" ||
      f.type === "short_term";

    if (f.type === "all") {
      unitParams.set("rentalType", "long_term,mid_term");
    } else if (
      f.type === "long_term" ||
      f.type === "mid_term"
    ) {
      unitParams.set("rentalType", f.type);
    }

    const [unitRows, roomRows] = await Promise.all([
      wantUnits
        ? getRows<UnitApiShape>(`/api/units?${unitParams.toString()}`)
        : Promise.resolve([] as UnitApiShape[]),
      wantRooms
        ? getRows<RoomApiShape>(`/api/rooms?${params.toString()}`)
        : Promise.resolve([] as RoomApiShape[]),
    ]);

    if (id !== requestId.current) return;

    const units = (unitRows ?? [])
      .filter(
        u =>
          u.status === "active" &&
          u.rentalType !== "short_term"
      )
      .map(unitToListing);

    const rooms = (roomRows ?? [])
      .filter(r => r.status === "active")
      .map(roomToListing);

    let results = [...units, ...rooms];

    // Price filtering is done after fetching so that the selected
    // currency is respected across Units and Rooms.
    if (f.currency !== "all") {
      results = results.filter(
        listing => listing.currency.toUpperCase() === f.currency
      );

      if (f.min !== "") {
        results = results.filter(
          listing => listing.price >= Number(f.min)
        );
      }

      if (f.max !== "") {
        results = results.filter(
          listing => listing.price <= Number(f.max)
        );
      }
    }

    setListings(results);

    if (unitRows === null && roomRows === null) {
      setError("Listings aren't available right now.");
    } else if (unitRows === null) {
      setError(
        "Long and mid-term listings aren't available right now."
      );
    } else if (roomRows === null) {
      setError("Rooms aren't available right now.");
    }

    setLoading(false);
  }, []);

  // Initial fetch using filters read from the URL.
  useEffect(() => {
    fetchListings(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load WhatsApp contact information.
  useEffect(() => {
    fetch("/api/property-settings")
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          setWhatsapp(
            data.data?.whatsapp?.replace(/\D/g, "") ?? ""
          );
        }
      })
      .catch(() => {});
  }, []);

  const updateFilter = <K extends keyof Filters>(
    key: K,
    value: Filters[K]
  ) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const buildUrl = (f: Filters) => {
    const params = new URLSearchParams();

    if (f.type !== "all") params.set("type", f.type);
    if (f.min) params.set("min", f.min);
    if (f.max) params.set("max", f.max);
    if (f.currency !== "all") {
      params.set("currency", f.currency);
    }
    if (f.moveIn) params.set("moveIn", f.moveIn);
    if (f.moveOut) params.set("moveOut", f.moveOut);

    const queryString = params.toString();

    return queryString ? `/listings?${queryString}` : "/listings";
  };

  const handleSearch = () => {
    const { type, moveIn, moveOut, min, max, currency } = filters;

    if (Boolean(moveIn) !== Boolean(moveOut)) {
      setError("Please select both a move-in and a move-out date.");
      return;
    }

    if (moveIn && moveOut) {
      if (moveIn >= moveOut) {
        setError("Move-out must be after move-in.");
        return;
      }

      if (type !== "all") {
        const validationError = validateDuration(
          type,
          moveIn,
          moveOut
        );

        if (validationError) {
          setError(validationError);
          return;
        }
      }
    }

    if (
      (min !== "" && (!Number.isFinite(Number(min)) || Number(min) < 0)) ||
      (max !== "" && (!Number.isFinite(Number(max)) || Number(max) < 0))
    ) {
      setError("Please enter valid non-negative prices.");
      return;
    }

    if (min && max && Number(min) > Number(max)) {
      setError("Min price can't be higher than max price.");
      return;
    }

    if ((min || max) && currency === "all") {
      setError("Please select a currency before filtering by price.");
      return;
    }

    setError("");
    router.replace(buildUrl(filters));
    fetchListings(filters);
  };

  const handleClear = () => {
    setFilters(EMPTY_FILTERS);
    setError("");
    router.replace("/listings");
    fetchListings(EMPTY_FILTERS);
  };

  const handleTabChange = (type: TabValue) => {
    const nextFilters = { ...filters, type };

    setFilters(nextFilters);
    setError("");
    router.replace(buildUrl(nextFilters));
    fetchListings(nextFilters);
  };

  const availableCount = listings.filter(
    listing => listing.isAvailable
  ).length;

  const priceFilteringDisabled = filters.currency === "all";

  return (
    <div className="min-h-screen bg-[#F0E6D3] overflow-x-clip">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-24">
        <section className="pt-10 pb-6 sm:pt-14 sm:pb-8 md:pt-20 md:pb-10">
          <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-[#B5532C] mb-3 sm:mb-4">
            6142 S Rhodes Ave, Chicago
          </p>

          <h1 className="font-serif font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-3">
            Find a home that hosts you
          </h1>

          <p className="font-sans text-base md:text-lg leading-relaxed text-[#3C4A46] text-pretty max-w-2xl">
            Every unit is fully furnished and move-in ready, five
            minutes from the University of Chicago.
          </p>
        </section>

        <div className="pb-12 sm:pb-16">
          <div className="mb-8">
            <div className="flex flex-wrap items-center gap-2 mb-6">
              {RENTAL_TYPE_TABS.map(tab => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => handleTabChange(tab.value)}
                  aria-pressed={filters.type === tab.value}
                  className={
                    "px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-sm border transition " +
                    (filters.type === tab.value
                      ? "bg-[#1F3A34] border-[#1F3A34] text-white font-medium"
                      : "border-[#3C4A46] border-2 text-[#1F2D2A] font-semibold hover:border-[#1F3A34]")
                  }
                >
                  {tab.label}
                </button>
              ))}

              {(loading || listings.length > 0) && (
                <p className="w-full sm:w-auto text-sm sm:text-base md:text-lg py-1 sm:py-2 sm:px-4 text-[#B5532C] font-sans">
                  {loading
                    ? "Loading listings..."
                    : `${availableCount} ${
                        availableCount === 1 ? "home" : "homes"
                      } available`}
                </p>
              )}
            </div>

            {filters.type !== "all" && (
              <p className="text-xs text-[#1F3A34]/60 mb-4">
                {DURATION_RULES[filters.type].helperText}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6 lg:items-end">
              <label className="min-w-0">
                <span className={LABEL_CLASS}>Move-in</span>
                <input
                  type="date"
                  value={filters.moveIn}
                  onChange={e => updateFilter("moveIn", e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="min-w-0">
                <span className={LABEL_CLASS}>Move-out</span>
                <input
                  type="date"
                  value={filters.moveOut}
                  min={filters.moveIn || undefined}
                  onChange={e => updateFilter("moveOut", e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="min-w-0">
                <span className={LABEL_CLASS}>Currency</span>
                <select
                  value={filters.currency}
                  onChange={e => {
                    const currency = e.target.value as Currency;
                    updateFilter("currency", currency);
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="all">All currencies</option>
                  <option value="USD">USD</option>
                  <option value="KES">KES</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
              </label>

              <label className="min-w-0">
                <span className={LABEL_CLASS}>
                  Min Price{filters.currency !== "all" ? ` (${filters.currency})` : ""}
                </span>
                <input
                  type="number"
                  min={0}
                  value={filters.min}
                  disabled={priceFilteringDisabled}
                  onChange={e => updateFilter("min", e.target.value)}
                  placeholder="e.g. 50"
                  className={`${INPUT_CLASS} disabled:bg-gray-100 disabled:text-gray-400`}
                />
              </label>

              <label className="min-w-0">
                <span className={LABEL_CLASS}>
                  Max Price{filters.currency !== "all" ? ` (${filters.currency})` : ""}
                </span>
                <input
                  type="number"
                  min={0}
                  value={filters.max}
                  disabled={priceFilteringDisabled}
                  onChange={e => updateFilter("max", e.target.value)}
                  placeholder="e.g. 2000"
                  className={`${INPUT_CLASS} disabled:bg-gray-100 disabled:text-gray-400`}
                />
              </label>

              <div className="col-span-2 flex gap-2 lg:col-span-1">
                <button
                  type="button"
                  onClick={handleSearch}
                  disabled={loading}
                  className="flex-1 px-6 py-2.5 bg-[#B5532C] hover:opacity-90 disabled:opacity-50 text-white text-sm font-medium rounded-full transition"
                >
                  Search
                </button>

                <button
                  type="button"
                  onClick={handleClear}
                  className="flex-1 px-6 py-2.5 border border-[#1F3A34]/20 hover:bg-[#F0E6D3]/60 text-[#1F3A34] text-sm font-medium rounded-full transition"
                >
                  Clear
                </button>
              </div>
            </div>

            {priceFilteringDisabled && (
              <p className="text-xs text-[#1F3A34]/60 mt-2">
                Select a currency to enable minimum and maximum price filters.
              </p>
            )}

            {error && listings.length > 0 && (
              <p role="alert" className="text-sm text-red-600 mt-3">
                {error}
              </p>
            )}
          </div>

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

          {!loading && error && listings.length === 0 && (
            <div className="text-center py-16 sm:py-20">
              <p role="alert" className="text-red-600 text-lg mb-4">
                {error}
              </p>

              <button
                type="button"
                onClick={() => fetchListings(filters)}
                className="px-6 py-2.5 bg-[#B5532C] text-white text-sm font-medium rounded-full hover:opacity-90 transition"
              >
                Try Again
              </button>
            </div>
          )}

          {!loading && !error && listings.length === 0 && (
            <div className="text-center py-16 sm:py-20">
              <h3 className="font-serif font-normal text-2xl text-[#1F3A34] mb-2">
                No listings found
              </h3>

              <p className="text-[#1F3A34]/70 mb-6">
                Try adjusting your filters to see more results.
              </p>

              <button
                type="button"
                onClick={handleClear}
                className="px-6 py-2.5 bg-[#B5532C] text-white text-sm font-medium rounded-full hover:opacity-90 transition"
              >
                Clear Filters
              </button>
            </div>
          )}

          {!loading && listings.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
              {listings.map(listing => (
                <ListingCard
                  key={`${listing.rentalType}-${listing._id}`}
                  listing={listing}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <section className="bg-[#1F3A34] py-12 md:py-16 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="font-serif font-normal text-3xl md:text-4xl leading-tight tracking-[-0.01em] text-[#FAF5EC] mb-4">
            Not sure which stay fits?
          </h2>

          <p className="text-base md:text-lg leading-relaxed text-[#FAF5EC]/80 max-w-2xl mx-auto mb-8">
            Tell us your dates and what you need. We will match
            you, and for mid and long stays set up a visit before
            you commit.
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
