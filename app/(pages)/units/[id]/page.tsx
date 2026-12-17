
"use client";

import { useEffect, useState, Suspense } from "react";
import Image from "next/image";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import GalleryLightbox from "@/app/components/GalleryLightbox";

type RentalType = "long_term" | "mid_term";

interface UnitImage {
  url: string;
  label?: string;
}

interface Unit {
  _id: string;
  Space_name?: string;
  Space_id?: string;
  description?: string;
  rentalType: RentalType;
  bedrooms?: number;
  Minimum_Stay_Days?: number;
  pricePerMonth?: number;
  currency?: string;
  images?: string[] | UnitImage[];
  amenities?: string[];
  status: "active" | "inactive" | "archived";
}

const RENTAL_TYPE_LABEL: Record<RentalType, string> = {
  long_term: "Long-term stay",
  mid_term: "Mid-term stay",
};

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
    Math.ceil(
      (end.getTime() - start.getTime()) / millisecondsPerMonth
    )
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

function UnitDetailContent() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session } = useSession();

  const [unit, setUnit] = useState<Unit | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [buildingAddress, setBuildingAddress] = useState("");

  const [activeImage, setActiveImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [moveIn, setMoveIn] = useState(
    searchParams.get("moveIn") ?? ""
  );
  const [moveOut, setMoveOut] = useState(
    searchParams.get("moveOut") ?? ""
  );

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
      } catch (error) {
        console.error("Failed to load unit:", error);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };

    if (id) loadUnit();
  }, [id]);

  // Load property address
  useEffect(() => {
    const loadAddress = async () => {
      try {
        const res = await fetch("/api/property-settings");

        if (!res.ok) return;

        const data = await res.json().catch(() => ({}));
        const address = data?.data?.address ?? data?.address;

        if (typeof address === "string") {
          setBuildingAddress(address);
          return;
        }

        if (address && typeof address === "object") {
          setBuildingAddress(
            [
              address.street,
              address.estate,
              address.city,
              address.country,
            ]
              .filter(Boolean)
              .join(", ")
          );
        }
      } catch {
        // Property address is optional.
      }
    };

    loadAddress();
  }, []);

  const unitName =
    unit?.Space_name || unit?.Space_id || "Rental Unit";

  const images = (unit?.images ?? [])
    .map((image) =>
      typeof image === "string" ? image : image?.url ?? ""
    )
    .filter(Boolean);

  const amenities = unit?.amenities ?? [];
  const pricePerMonth = Number(unit?.pricePerMonth ?? 0);
  const currency = unit?.currency || "USD";

  const formattedPrice =
    pricePerMonth > 0
      ? formatMoney(pricePerMonth, currency)
      : "Price on request";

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

  const galleryPhotos = images.map((url, index) => ({
    url,
    caption: `${unitName} - Photo ${index + 1}`,
  }));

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
        setBookingError(
          data.message || "Unable to submit your booking request."
        );
        return;
      }

      setBookingSuccess(
        data.message || "Your booking request has been sent!"
      );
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
        setViewingError(
          data.message || "Unable to request a viewing."
        );
        return;
      }

      setViewingSuccess(
        data.message || "Your viewing request has been sent!"
      );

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

  const openPhoto = (index: number) => {
    setActiveImage(index);
    setLightboxOpen(true);
  };

  const shareListing = async () => {
    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({
          title: unitName,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        alert("Listing link copied!");
      }
    } catch {
      // Sharing may be cancelled by the user.
    }
  };

  const inputClass =
    "w-full rounded-lg border border-stone-300 bg-white px-3 py-3 text-sm text-stone-900 outline-none transition focus:border-[#7A1B0F] focus:ring-2 focus:ring-[#7A1B0F]/10";

  const labelClass =
    "mb-2 block text-[11px] font-bold uppercase tracking-wide text-stone-700";

  // Loading screen
  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />

        <main className="mx-auto max-w-6xl animate-pulse px-5 py-10">
          <div className="mb-5 h-7 w-1/3 rounded bg-stone-200" />
          <div className="h-[420px] rounded-2xl bg-stone-200" />
          <div className="mt-8 h-8 w-1/2 rounded bg-stone-200" />
          <div className="mt-4 h-4 w-2/3 rounded bg-stone-200" />
        </main>

        <Footer />
      </div>
    );
  }

  // Not found screen
  if (notFound || !unit) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />

        <main className="mx-auto max-w-3xl px-5 py-28 text-center">
          <div className="mb-5 text-5xl">🏠</div>

          <h1 className="text-3xl font-semibold tracking-tight">
            Unit not found
          </h1>

          <p className="mt-3 text-sm text-stone-500">
            This listing may have been removed or is no longer available.
          </p>

          <button
            type="button"
            onClick={() => router.push("/units")}
            className="mt-7 rounded-lg bg-[#7A1B0F] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#5F140B]"
          >
            Explore available units
          </button>
        </main>

        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-stone-900">
      <Navbar />

      <main className="mx-auto max-w-7xl px-5 pb-32 pt-7 sm:px-8 lg:px-10">

        {/* Listing heading */}
        <section className="mb-5">
          <button
            type="button"
            onClick={() => router.back()}
            className="mb-5 text-sm text-stone-500 transition hover:text-[#7A1B0F]"
          >
            ← Back to listings
          </button>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {unitName}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-stone-600">
                <span className="font-medium text-[#7A1B0F]">
                  {RENTAL_TYPE_LABEL[unit.rentalType]}
                </span>

                {unit.bedrooms !== undefined && (
                  <>
                    <span>·</span>
                    <span>{unit.bedrooms} bedrooms</span>
                  </>
                )}

                {buildingAddress && (
                  <>
                    <span>·</span>
                    <span className="underline underline-offset-2">
                      {buildingAddress}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4 text-sm">
              <button
                type="button"
                onClick={shareListing}
                className="flex items-center gap-2 rounded-lg px-3 py-2 font-medium underline underline-offset-4 transition hover:bg-stone-100"
              >
                <span>↗</span>
                Share
              </button>
            </div>
          </div>
        </section>

        {/* Airbnb-style photo gallery */}
        <section className="relative mb-10">
          {images.length > 0 ? (
            <>
              <div className="grid h-[300px] grid-cols-1 gap-2 overflow-hidden rounded-2xl sm:h-[400px] lg:h-[450px] lg:grid-cols-4 lg:grid-rows-2">
                {/* Main image */}
                <button
                  type="button"
                  onClick={() => openPhoto(0)}
                  className={`group relative overflow-hidden bg-stone-100 ${
                    images.length > 1
                      ? "lg:col-span-2 lg:row-span-2"
                      : "lg:col-span-4 lg:row-span-2"
                  }`}
                >
                  <Image
                    src={images[0]}
                    alt={unitName}
                    fill
                    priority
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className="object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                </button>

                {/* Supporting images */}
                {images.slice(1, 5).map((url, index) => (
                  <button
                    key={`${url}-${index}`}
                    type="button"
                    onClick={() => openPhoto(index + 1)}
                    className="group relative hidden overflow-hidden bg-stone-100 lg:block"
                  >
                    <Image
                      src={url}
                      alt={`${unitName} photo ${index + 2}`}
                      fill
                      sizes="25vw"
                      className="object-cover transition duration-500 group-hover:scale-[1.04]"
                    />
                  </button>
                ))}
              </div>

              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() => openPhoto(0)}
                  className="absolute bottom-4 right-4 rounded-lg border border-stone-900 bg-white px-4 py-2 text-xs font-semibold text-stone-900 shadow-sm transition hover:bg-stone-100"
                >
                  ▦ Show all {images.length} photos
                </button>
              )}

              <GalleryLightbox
                photos={galleryPhotos}
                showGrid={false}
                open={lightboxOpen}
                startIndex={activeImage}
                onClose={() => setLightboxOpen(false)}
              />
            </>
          ) : (
            <div className="flex h-[300px] items-center justify-center rounded-2xl bg-stone-100 sm:h-[400px]">
              <div className="text-center text-stone-500">
                <div className="text-5xl">🏠</div>
                <p className="mt-3 text-sm">Photos coming soon</p>
              </div>
            </div>
          )}
        </section>

        {/* Main listing content */}
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-3">

          {/* Left column */}
          <div className="space-y-8 lg:col-span-2">

            {/* Property introduction */}
            <section className="flex items-start justify-between gap-5 border-b border-stone-200 pb-7">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">
                  About this property
                </h2>

                <p className="mt-2 text-sm text-stone-500">
                  {RENTAL_TYPE_LABEL[unit.rentalType]}
                  {unit.bedrooms !== undefined &&
                    ` · ${unit.bedrooms} bedrooms`}
                </p>
              </div>

              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#F8EFED] text-2xl">
                🏡
              </div>
            </section>

            {/* Property highlights */}
            <section className="border-b border-stone-200 pb-8">
              <h2 className="text-xl font-semibold tracking-tight">
                Property highlights
              </h2>

              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F8EFED] text-xl">
                    🛏️
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold">
                      Comfortable living
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-stone-500">
                      {unit.bedrooms ?? "Flexible"}{" "}
                      {unit.bedrooms === 1 ? "bedroom" : "bedrooms"} available
                      for your stay.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F8EFED] text-xl">
                    📅
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold">
                      Flexible stay
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-stone-500">
                      {unit.Minimum_Stay_Days
                        ? `Minimum stay of ${unit.Minimum_Stay_Days} days.`
                        : "Stay duration can be discussed."}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F8EFED] text-xl">
                    🏠
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold">
                      Rental arrangement
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-stone-500">
                      {RENTAL_TYPE_LABEL[unit.rentalType]} accommodation.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F8EFED] text-xl">
                    ✓
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold">
                      Managed property
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-stone-500">
                      Contact the property team for further information.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Description */}
            <section className="border-b border-stone-200 pb-8">
              <h2 className="text-xl font-semibold tracking-tight">
                About the space
              </h2>

              <p className="mt-5 whitespace-pre-line text-[15px] leading-7 text-stone-600">
                {unit.description ||
                  "More information about this property will be available soon. Contact our team to learn more about the space."}
              </p>
            </section>

            {/* Amenities */}
            <section className="border-b border-stone-200 pb-8">
              <h2 className="text-xl font-semibold tracking-tight">
                What this property offers
              </h2>

              {amenities.length > 0 ? (
                <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                  {amenities.map((amenity, index) => (
                    <div
                      key={`${amenity}-${index}`}
                      className="flex items-center gap-3 text-sm text-stone-700"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F8EFED] text-sm text-[#7A1B0F]">
                        ✓
                      </span>

                      <span>{amenity}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-sm text-stone-500">
                  No amenities have been listed yet.
                </p>
              )}
            </section>

            {/* Location */}
            <section className="border-b border-stone-200 pb-8">
              <h2 className="text-xl font-semibold tracking-tight">
                Where you&apos;ll be staying
              </h2>

              <p className="mt-3 text-sm leading-7 text-stone-600">
                {buildingAddress ||
                  "Contact our team for the property's location details."}
              </p>

              {buildingAddress && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(buildingAddress)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#7A1B0F] underline underline-offset-4 hover:text-[#5F140B]"
                >
                  View location on Google Maps
                  <span>↗</span>
                </a>
              )}
            </section>

            {/* Viewing request */}
            {viewingMode && (
              <section className="pb-8">
                <h2 className="text-xl font-semibold tracking-tight">
                  Want to see this property first?
                </h2>

                <p className="mt-3 text-sm leading-7 text-stone-500">
                  Request a viewing before making your booking.
                  {viewingMode === "in_person"
                    ? " An in-person viewing is available."
                    : " A virtual viewing is available."}
                </p>

                {!showViewingForm ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!session?.user) {
                        router.push(`/login?callbackUrl=/units/${id}`);
                        return;
                      }

                      setShowViewingForm(true);
                    }}
                    className="mt-5 rounded-lg border border-[#7A1B0F] px-5 py-3 text-sm font-semibold text-[#7A1B0F] transition hover:bg-[#7A1B0F]/5"
                  >
                    Request{" "}
                    {viewingMode === "in_person"
                      ? "in-person"
                      : "virtual"}{" "}
                    viewing
                  </button>
                ) : (
                  <div className="mt-5 max-w-lg space-y-4 rounded-xl border border-stone-200 p-5">
                    <h3 className="font-semibold">
                      {viewingMode === "in_person"
                        ? "In-person viewing"
                        : "Virtual viewing"}
                    </h3>

                    <div>
                      <label
                        htmlFor="viewing-date"
                        className={labelClass}
                      >
                        Preferred date
                      </label>

                      <input
                        id="viewing-date"
                        type="date"
                        min={today}
                        value={viewingDate}
                        onChange={(e) => setViewingDate(e.target.value)}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="viewing-message"
                        className={labelClass}
                      >
                        Message (optional)
                      </label>

                      <textarea
                        id="viewing-message"
                        rows={3}
                        value={viewingMessage}
                        onChange={(e) =>
                          setViewingMessage(e.target.value)
                        }
                        placeholder="Tell us anything we should know..."
                        className={inputClass}
                      />
                    </div>

                    {viewingError && (
                      <p role="alert" className="text-sm text-red-600">
                        {viewingError}
                      </p>
                    )}

                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setShowViewingForm(false)}
                        className="rounded-lg border border-stone-300 px-5 py-2.5 text-sm font-medium transition hover:bg-stone-50"
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={handleRequestViewing}
                        disabled={viewingSubmitting}
                        className="flex-1 rounded-lg bg-[#7A1B0F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5F140B] disabled:opacity-50"
                      >
                        {viewingSubmitting
                          ? "Sending..."
                          : "Send request"}
                      </button>
                    </div>
                  </div>
                )}

                {viewingError && !showViewingForm && (
                  <p role="alert" className="mt-4 text-sm text-red-600">
                    {viewingError}
                  </p>
                )}

                {viewingSuccess && (
                  <p
                    role="status"
                    className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700"
                  >
                    {viewingSuccess}
                  </p>
                )}
              </section>
            )}
          </div>

          {/* Right column - reservation card */}
          <aside id="booking" className="lg:col-span-1">
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-[0_4px_24px_rgba(0,0,0,0.07)] lg:sticky lg:top-24">

              {/* Price */}
              <div className="mb-6">
                <p className="text-2xl font-semibold tracking-tight">
                  {formattedPrice}
                </p>

                <p className="mt-1 text-sm text-stone-500">
                  {pricePerMonth > 0
                    ? "per month"
                    : "Contact us for pricing"}
                </p>
              </div>

              {/* Date selection */}
              <div className="overflow-hidden rounded-xl border border-stone-300">
                <div className="grid grid-cols-2 divide-x divide-stone-300">
                  <div className="p-3">
                    <label htmlFor="move-in" className={labelClass}>
                      Move-in
                    </label>

                    <input
                      id="move-in"
                      type="date"
                      min={today}
                      value={moveIn}
                      onChange={(e) => {
                        setMoveIn(e.target.value);

                        if (
                          moveOut &&
                          e.target.value &&
                          moveOut <= e.target.value
                        ) {
                          setMoveOut("");
                        }
                      }}
                      className="w-full text-xs outline-none"
                    />
                  </div>

                  <div className="p-3">
                    <label htmlFor="move-out" className={labelClass}>
                      Move-out
                    </label>

                    <input
                      id="move-out"
                      type="date"
                      min={moveIn || today}
                      value={moveOut}
                      onChange={(e) => setMoveOut(e.target.value)}
                      className="w-full text-xs outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Estimated price */}
              {months > 0 && pricePerMonth > 0 && (
                <div className="mt-5 space-y-3 text-sm">
                  <div className="flex justify-between gap-3 text-stone-600">
                    <span>
                      {formatMoney(pricePerMonth, currency)} × {months}{" "}
                      {months === 1 ? "month" : "months"}
                    </span>

                    <span className="font-medium">
                      {formatMoney(estimatedTotal, currency)}
                    </span>
                  </div>

                  <div className="flex justify-between border-t border-stone-200 pt-4 font-semibold">
                    <span>Estimated total</span>
                    <span>
                      {formatMoney(estimatedTotal, currency)}
                    </span>
                  </div>

                  <p className="text-xs leading-5 text-stone-500">
                    Final charges and availability will be confirmed
                    when your request is reviewed.
                  </p>
                </div>
              )}

              {/* Booking messages */}
              {bookingError && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
                >
                  {bookingError}
                </p>
              )}

              {bookingSuccess && (
                <p
                  role="status"
                  className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700"
                >
                  {bookingSuccess}
                </p>
              )}

              {/* Booking button */}
              <button
                type="button"
                onClick={handleBook}
                disabled={submitting || unit.status !== "active"}
                className="mt-6 w-full rounded-xl bg-[#7A1B0F] py-3.5 text-sm font-semibold text-white transition duration-200 hover:bg-[#5F140B] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting
                  ? "Sending request..."
                  : "Request to book"}
              </button>

              {unit.status !== "active" && (
                <p className="mt-3 text-center text-xs text-stone-500">
                  This property is currently unavailable.
                </p>
              )}

              <p className="mt-4 text-center text-xs leading-5 text-stone-500">
                You won&apos;t be charged when submitting a booking
                request.
              </p>

              {/* Reservation information */}
              <div className="mt-6 border-t border-stone-200 pt-5">
                <div className="flex items-start gap-3">
                  <span className="text-lg">🔒</span>

                  <p className="text-xs leading-5 text-stone-500">
                    Your booking request will be reviewed by the
                    property management team.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile reservation bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white px-5 py-3 shadow-[0_-4px_15px_rgba(0,0,0,0.06)] lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div>
            <p className="text-lg font-semibold text-stone-900">
              {formattedPrice}
            </p>

            <p className="text-xs text-stone-500">
              {pricePerMonth > 0 ? "per month" : "Contact for pricing"}
            </p>
          </div>

          <a
            href="#booking"
            className="rounded-xl bg-[#7A1B0F] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#5F140B]"
          >
            Choose dates
          </a>
        </div>
      </div>

      <Footer />
    </div>
  );
}

export default function UnitDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white" />
      }
    >
      <UnitDetailContent />
    </Suspense>
  );
}
