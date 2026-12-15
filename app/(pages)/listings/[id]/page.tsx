// room-booking/app/(pages)/rooms/[id]/page.tsx

"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";

interface RoomImage {
  url: string;
  label: string;
}

interface Room {
  _id: string;
  name: string;
  description: string;
  pricePerNight: number;
  capacity: number;
  type: string;
  amenities: string[];
  images: RoomImage[];
  isAvailable: boolean;
}

const PLACEHOLDER_IMAGES: Record<string, string> = {
  single:
    "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800",
  double:
    "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=800",
  suite:
    "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800",
  family:
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800",
  default:
    "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800",
};

// Shared styles (same palette and field style as the listings page)
const INPUT_CLASS =
  "block w-full min-w-0 px-3 py-2.5 border border-[#1F3A34]/20 rounded-lg bg-white text-[#1F3A34] text-sm placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C]";
const LABEL_CLASS = "block text-sm font-medium text-[#1F3A34] mb-1";
const CARD_CLASS =
  "bg-white rounded-2xl border border-[#1F3A34]/10 shadow-sm p-5 sm:p-6";
const PAGE_CONTAINER = "max-w-7xl mx-auto px-4 sm:px-6 md:px-12 lg:px-24";

export default function RoomDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { data: session } = useSession();

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeImage, setActiveImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Booking state
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState("");
  const [bookingError, setBookingError] = useState("");

  // Viewing request state
  const [preferredDate, setPreferredDate] = useState("");
  const [message, setMessage] = useState("");
  const [viewingLoading, setViewingLoading] = useState(false);
  const [viewingSuccess, setViewingSuccess] = useState("");
  const [viewingError, setViewingError] = useState("");

  useEffect(() => {
    const loadRoom = async () => {
      setLoading(true);
      setError("");

      try {
        const res = await fetch(`/api/rooms/${id}`);
        const data = await res.json();

        if (data.success) {
          setRoom(data.data);
        } else {
          setError("Room not found.");
        }
      } catch {
        setError("Failed to load room details.");
      } finally {
        setLoading(false);
      }
    };

    if (id) loadRoom();
  }, [id]);

  const getRoomImages = (room: Room): RoomImage[] => {
    if (room.images && room.images.length > 0) {
      return room.images.filter((img) => img.url !== "");
    }

    return [
      {
        url: PLACEHOLDER_IMAGES[room.type] ?? PLACEHOLDER_IMAGES["default"],
        label: "Bedroom",
      },
    ];
  };

  /*
   * Keyboard navigation for the lightbox.
   *
   * Right Arrow  → Next photo
   * Left Arrow   → Previous photo
   * Escape       → Close lightbox
   */
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only respond when the lightbox is open
      if (!lightboxOpen || !room) return;

      const images = getRoomImages(room);

      // No need for keyboard navigation if there is only one image
      if (images.length <= 1) {
        if (event.key === "Escape") {
          event.preventDefault();
          setLightboxOpen(false);
        }

        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();

        setActiveImage((prev) =>
          prev === images.length - 1 ? 0 : prev + 1
        );
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();

        setActiveImage((prev) =>
          prev === 0 ? images.length - 1 : prev - 1
        );
      }

      if (event.key === "Escape") {
        event.preventDefault();
        setLightboxOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxOpen, room]);

  const calculateNights = (): number => {
    if (!checkIn || !checkOut) return 0;

    const diff =
      new Date(checkOut).getTime() - new Date(checkIn).getTime();

    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const handleBooking = async () => {
    if (!session) {
      router.push("/login");
      return;
    }

    if (!checkIn || !checkOut) {
      setBookingError("Please select check-in and check-out dates.");
      return;
    }

    if (calculateNights() <= 0) {
      setBookingError("Check-out must be after check-in.");
      return;
    }

    setBookingLoading(true);
    setBookingError("");
    setBookingSuccess("");

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: (session.user as { id?: string }).id,
          roomId: id,
          checkIn,
          checkOut,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setBookingSuccess(data.message);
        setCheckIn("");
        setCheckOut("");
      } else {
        setBookingError(data.message || "Failed to create booking.");
      }
    } catch {
      setBookingError("Something went wrong. Please try again.");
    } finally {
      setBookingLoading(false);
    }
  };

  const handleViewingRequest = async () => {
    if (!session) {
      router.push("/login");
      return;
    }

    if (!preferredDate) {
      setViewingError("Please select a preferred viewing date.");
      return;
    }

    setViewingLoading(true);
    setViewingError("");
    setViewingSuccess("");

    try {
      const res = await fetch("/api/viewing-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: (session.user as { id?: string }).id,
          roomId: id,
          preferredDate,
          message,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setViewingSuccess(
          "Viewing request submitted! We will contact you soon."
        );
        setPreferredDate("");
        setMessage("");
      } else {
        setViewingError(
          data.message || "Failed to submit viewing request."
        );
      }
    } catch {
      setViewingError("Something went wrong. Please try again.");
    } finally {
      setViewingLoading(false);
    }
  };

  const today = new Date().toISOString().split("T")[0];

  // ── Loading State ──
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F0E6D3] overflow-x-hidden">
        <Navbar />

        <div className={`${PAGE_CONTAINER} py-10 animate-pulse`}>
          <div className="h-64 sm:h-80 md:h-[450px] bg-[#1F3A34]/10 rounded-2xl mb-4" />

          <div className="grid grid-cols-4 md:grid-cols-6 gap-2 mb-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 sm:h-20 bg-[#1F3A34]/10 rounded-xl" />
            ))}
          </div>

          <div className="h-8 bg-[#1F3A34]/10 rounded w-1/2 mb-4" />
          <div className="h-4 bg-[#1F3A34]/10 rounded w-3/4 mb-2" />
          <div className="h-4 bg-[#1F3A34]/10 rounded w-2/3" />
        </div>

        <Footer />
      </div>
    );
  }

  // ── Error State ──
  if (error || !room) {
    return (
      <div className="min-h-screen bg-[#F0E6D3] overflow-x-hidden">
        <Navbar />

        <div className={`${PAGE_CONTAINER} py-16 sm:py-20 text-center`}>
          <h2 className="font-serif font-normal text-2xl md:text-3xl text-[#1F3A34] mb-2">
            Room not found
          </h2>

          <p className="text-[#1F3A34]/70 mb-6">{error}</p>

          <Link
            href="/listings"
            className="inline-block px-6 py-2.5 bg-[#B5532C] text-white text-sm font-medium rounded-full hover:opacity-90 transition"
          >
            Back to listings
          </Link>
        </div>

        <Footer />
      </div>
    );
  }

  const nights = calculateNights();
  const totalPrice = nights * room.pricePerNight;
  const roomImages = getRoomImages(room);

  return (
    <div className="min-h-screen bg-[#F0E6D3] overflow-x-hidden">
      <Navbar />

      {/* ── Lightbox ── */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Room photo gallery"
        >
          {/* Close button */}
          <button
            type="button"
            className="absolute top-3 right-4 sm:top-4 text-white text-4xl font-light hover:text-gray-300 z-10"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close gallery"
          >
            ×
          </button>

          {/* Prev button */}
          {roomImages.length > 1 && (
            <button
              type="button"
              className="absolute left-1 sm:left-4 text-white text-4xl sm:text-5xl font-light hover:text-gray-300 px-2 sm:px-4 z-10"
              onClick={(e) => {
                e.stopPropagation();

                setActiveImage((prev) =>
                  prev === 0 ? roomImages.length - 1 : prev - 1
                );
              }}
              aria-label="Previous photo"
            >
              ‹
            </button>
          )}

          {/* Main lightbox image */}
          <div
            className="relative w-full max-w-4xl h-[60vh] sm:h-[70vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={roomImages[activeImage].url}
              alt={roomImages[activeImage].label}
              fill
              sizes="100vw"
              className="object-contain"
            />

            {/* Label + counter */}
            <div className="absolute bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 sm:gap-3 max-w-full">
              <span className="text-white text-xs sm:text-sm bg-black/60 px-3 sm:px-4 py-1.5 rounded-full backdrop-blur-sm truncate">
                {roomImages[activeImage].label}
              </span>

              <span className="text-white text-xs sm:text-sm bg-black/60 px-3 sm:px-4 py-1.5 rounded-full backdrop-blur-sm whitespace-nowrap">
                {activeImage + 1} / {roomImages.length}
              </span>
            </div>
          </div>

          {/* Next button */}
          {roomImages.length > 1 && (
            <button
              type="button"
              className="absolute right-1 sm:right-4 text-white text-4xl sm:text-5xl font-light hover:text-gray-300 px-2 sm:px-4 z-10"
              onClick={(e) => {
                e.stopPropagation();

                setActiveImage((prev) =>
                  prev === roomImages.length - 1 ? 0 : prev + 1
                );
              }}
              aria-label="Next photo"
            >
              ›
            </button>
          )}

          {/* Thumbnail strip in lightbox */}
          {roomImages.length > 1 && (
            <div
              className="absolute left-1/2 -translate-x-1/2 bottom-16 sm:bottom-20 flex gap-2 overflow-x-auto w-full max-w-lg px-4 pb-2"
              onClick={(e) => e.stopPropagation()}
            >
              {roomImages.map((img, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImage(index);
                  }}
                  className={`relative shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border-2 transition ${
                    activeImage === index
                      ? "border-white"
                      : "border-transparent opacity-60 hover:opacity-100"
                  }`}
                  aria-label={`View ${img.label}`}
                >
                  <Image
                    src={img.url}
                    alt={img.label}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className={`${PAGE_CONTAINER} pt-8 pb-12 sm:pt-10 sm:pb-16`}>
        {/* ── Breadcrumb ── */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-sm text-[#3C4A46] mb-6"
        >
          <Link href="/" className="hover:text-[#B5532C] transition">
            Home
          </Link>

          <span aria-hidden="true">›</span>

          <Link href="/listings" className="hover:text-[#B5532C] transition">
            Listings
          </Link>

          <span aria-hidden="true">›</span>

          <span className="text-[#1F3A34] font-medium break-words min-w-0">
            {room.name}
          </span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* ── Left Column ── */}
          <div className="lg:col-span-2 min-w-0 space-y-6">
            {/* Main Image */}
            <div
              className="relative w-full h-64 sm:h-80 md:h-[420px] lg:h-[450px] rounded-2xl overflow-hidden cursor-zoom-in group shadow-sm"
              onClick={() => setLightboxOpen(true)}
            >
              <Image
                src={roomImages[activeImage].url}
                alt={roomImages[activeImage].label}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 66vw"
                className="object-cover transition duration-500 group-hover:scale-105"
              />

              {/* Gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />

              {/* Badges */}
              <span className="absolute top-3 left-3 sm:top-4 sm:left-4 px-3 py-1 bg-[#1F3A34]/90 text-[#FAF5EC] text-xs font-medium rounded-full capitalize">
                {room.type}
              </span>

              <span
                className={`absolute top-3 right-3 sm:top-4 sm:right-4 px-3 py-1 text-xs font-medium rounded-full ${
                  room.isAvailable
                    ? "bg-[#FAF5EC] text-[#1F3A34]"
                    : "bg-[#B5532C] text-white"
                }`}
              >
                {room.isAvailable ? "Available" : "Occupied"}
              </span>

              {/* Image label from DB */}
              <span className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 max-w-[60%] truncate px-3 py-1.5 bg-black/50 text-white text-xs sm:text-sm rounded-full backdrop-blur-sm">
                {roomImages[activeImage].label}
              </span>

              {/* Counter */}
              <span className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 px-3 py-1.5 bg-black/50 text-white text-xs sm:text-sm rounded-full backdrop-blur-sm">
                {activeImage + 1} / {roomImages.length}
              </span>

              {/* Click to expand hint (hover devices only) */}
              <div className="absolute inset-0 hidden md:flex items-center justify-center opacity-0 group-hover:opacity-100 transition duration-300">
                <span className="text-white text-sm bg-black/50 px-4 py-2 rounded-full backdrop-blur-sm">
                  Click to expand
                </span>
              </div>
            </div>

            {/* ── Thumbnail Gallery ── */}
            {roomImages.length > 1 && (
              <div>
                <p className="text-sm font-medium text-[#3C4A46] mb-3">
                  {roomImages.length} photos
                </p>

                <div className="grid grid-cols-4 md:grid-cols-6 gap-2">
                  {roomImages.map((img, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setActiveImage(index)}
                      className={`relative h-16 sm:h-20 rounded-xl overflow-hidden border-2 transition group ${
                        activeImage === index
                          ? "border-[#B5532C] shadow-md"
                          : "border-transparent hover:border-[#1F3A34]/40"
                      }`}
                      aria-label={`View ${img.label}`}
                    >
                      <Image
                        src={img.url}
                        alt={img.label}
                        fill
                        sizes="(max-width: 768px) 25vw, 80px"
                        className="object-cover group-hover:scale-105 transition duration-300"
                      />

                      {/* Label overlay on thumbnail */}
                      <div className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] text-center py-1 truncate px-1">
                        {img.label}
                      </div>

                      {/* Active indicator */}
                      {activeImage === index && (
                        <div className="absolute inset-0 bg-[#B5532C]/20" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ── Room Details Card ── */}
            <div className={CARD_CLASS}>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-4">
                <div className="min-w-0">
                  <h1 className="font-serif font-normal text-3xl md:text-4xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-3 break-words">
                    {room.name}
                  </h1>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#3C4A46]">
                    <span>
                      {room.capacity}{" "}
                      {room.capacity === 1 ? "person" : "people"}
                    </span>

                    <span className="capitalize">{room.type}</span>

                    <span
                      className={`font-medium ${
                        room.isAvailable
                          ? "text-[#1F3A34]"
                          : "text-[#B5532C]"
                      }`}
                    >
                      {room.isAvailable ? "Available" : "Occupied"}
                    </span>
                  </div>
                </div>

                <p className="text-[#B5532C] font-semibold text-2xl whitespace-nowrap sm:text-right">
                  ${room.pricePerNight.toLocaleString()}
                  <span className="text-[#1F3A34]/50 text-sm font-normal">
                    /night
                  </span>
                </p>
              </div>

              <hr className="my-5 border-[#1F3A34]/10" />

              {/* Description */}
              <div className="mb-6">
                <h2 className="font-serif font-normal text-xl md:text-2xl tracking-[-0.01em] text-[#1F3A34] mb-2">
                  About this room
                </h2>

                <p className="text-[#4A5A55] text-sm md:text-base leading-relaxed">
                  {room.description || "No description available."}
                </p>
              </div>

              {/* Amenities */}
              {room.amenities && room.amenities.length > 0 && (
                <div>
                  <h2 className="font-serif font-normal text-xl md:text-2xl tracking-[-0.01em] text-[#1F3A34] mb-3">
                    Amenities
                  </h2>

                  <div className="flex flex-wrap gap-1.5">
                    {room.amenities.map((amenity) => (
                      <span
                        key={amenity}
                        className="px-3 py-1.5 bg-[#F0E6D3] text-[#1F3A34] text-xs sm:text-sm rounded-full"
                      >
                        {amenity}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* What you'll see — image labels */}
              {roomImages.length > 1 && (
                <div className="mt-6">
                  <h2 className="font-serif font-normal text-xl md:text-2xl tracking-[-0.01em] text-[#1F3A34] mb-3">
                    What you&apos;ll see
                  </h2>

                  <div className="flex flex-wrap gap-2">
                    {roomImages.map((img, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => {
                          setActiveImage(index);
                          window.scrollTo({
                            top: 0,
                            behavior: "smooth",
                          });
                        }}
                        className={`px-3 py-1.5 text-sm rounded-full border transition ${
                          activeImage === index
                            ? "bg-[#1F3A34] text-white border-[#1F3A34]"
                            : "bg-white text-[#1F3A34] border-[#3C4A46]/40 hover:border-[#1F3A34]"
                        }`}
                      >
                        {img.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Right Column ── */}
          <div className="min-w-0 space-y-6">
            {/* ── Booking Card (sticky only on large screens) ── */}
            <div className={`${CARD_CLASS} lg:sticky lg:top-20`}>
              <h2 className="font-serif font-normal text-2xl tracking-[-0.01em] text-[#1F3A34] mb-1">
                Book this room
              </h2>

              <p className="text-[#3C4A46] text-sm mb-5">
                Select your dates to confirm availability
              </p>

              {bookingSuccess && (
                <p
                  role="status"
                  className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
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

              <div className="flex flex-col gap-4">
                <div className="block w-full">
                  <label htmlFor="checkIn" className={LABEL_CLASS}>
                    Check-in date
                  </label>

                  <input
                    id="checkIn"
                    type="date"
                    value={checkIn}
                    min={today}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="block w-full">
                  <label htmlFor="checkOut" className={LABEL_CLASS}>
                    Check-out date
                  </label>

                  <input
                    id="checkOut"
                    type="date"
                    value={checkOut}
                    min={checkIn || today}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                {/* Price Summary */}
                {nights > 0 && (
                  <div className="bg-[#F0E6D3] rounded-xl p-4 space-y-2 text-sm">
                    <div className="flex justify-between gap-3 text-[#3C4A46]">
                      <span>
                        ${room.pricePerNight.toLocaleString()} × {nights}{" "}
                        night{nights !== 1 ? "s" : ""}
                      </span>

                      <span className="whitespace-nowrap">
                        ${totalPrice.toLocaleString()}
                      </span>
                    </div>

                    <hr className="border-[#1F3A34]/15" />

                    <div className="flex justify-between gap-3 font-bold text-[#1F3A34]">
                      <span>Total</span>

                      <span className="text-[#B5532C] whitespace-nowrap">
                        ${totalPrice.toLocaleString()}
                      </span>
                    </div>
                  </div>
                )}

                {room.isAvailable ? (
                  <button
                    onClick={handleBooking}
                    disabled={bookingLoading}
                    className="w-full px-6 py-3 bg-[#B5532C] hover:opacity-90 text-white text-sm font-medium rounded-full transition shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {bookingLoading
                      ? "Processing..."
                      : session
                        ? "Confirm Booking"
                        : "Sign in to Book"}
                  </button>
                ) : (
                  <button
                    disabled
                    className="w-full px-6 py-3 bg-[#1F3A34]/10 text-[#1F3A34]/50 text-sm font-medium rounded-full cursor-not-allowed"
                  >
                    Room Not Available
                  </button>
                )}
              </div>
            </div>

            {/* ── Viewing Request Card ── */}
            <div className={CARD_CLASS}>
              <h2 className="font-serif font-normal text-2xl tracking-[-0.01em] text-[#1F3A34] mb-1">
                Request a viewing
              </h2>

              <p className="text-[#3C4A46] text-sm mb-5">
                Want to see the room first? Schedule a visit.
              </p>

              {viewingSuccess && (
                <p
                  role="status"
                  className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
                >
                  {viewingSuccess}
                </p>
              )}

              {viewingError && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {viewingError}
                </p>
              )}

              <div className="flex flex-col gap-4">
                <div className="block w-full">
                  <label htmlFor="preferredDate" className={LABEL_CLASS}>
                    Preferred date
                  </label>

                  <input
                    id="preferredDate"
                    type="date"
                    value={preferredDate}
                    min={today}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="block w-full">
                  <label htmlFor="viewingMessage" className={LABEL_CLASS}>
                    Message{" "}
                    <span className="font-normal text-[#1F3A34]/50">
                      (optional)
                    </span>
                  </label>

                  <textarea
                    id="viewingMessage"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Any specific questions or requests..."
                    rows={3}
                    className={`${INPUT_CLASS} resize-none`}
                  />
                </div>

                <button
                  onClick={handleViewingRequest}
                  disabled={viewingLoading}
                  className="w-full px-6 py-3 border-2 border-[#1F3A34] text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white text-sm font-medium rounded-full transition disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {viewingLoading
                    ? "Submitting..."
                    : session
                      ? "Request Viewing"
                      : "Sign in to Request"}
                </button>
              </div>
            </div>

            <Link
              href="/listings"
              className="block text-center text-sm font-bold text-[#B5532C] hover:opacity-80 transition"
            >
              ← Back to all listings
            </Link>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}