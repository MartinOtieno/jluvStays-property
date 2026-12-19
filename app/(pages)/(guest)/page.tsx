
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";

// ─── Types ────────────────────────────────────────────────────────────────────

interface RoomImage {
  url: string;
  label?: string;
}

interface Room {
  _id: string;
  name: string;
  description?: string;
  type: string;
  pricePerMonth?: number;
  pricePerNight?: number;
  price?: number;
  currency?: string;
  capacity: number;
  amenities: string[];
  images: RoomImage[];
  isAvailable: boolean;
}

// ─── Brand Colors ─────────────────────────────────────────────────────────────
//
// Forest Green: #1F3A34
// Cream:        #FAF5EC
// Terracotta:   #B5532C
// Sand:         #F0E6D3
// Ink:          #1F2D2A
// Slate:        #3C4A46
// Deep Green:   #14241F
//
// ─────────────────────────────────────────────────────────────────────────────

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5532C] focus-visible:ring-offset-2";

const FOCUS_ON_DARK =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1F3A34]";

// ─── Placeholder Images ───────────────────────────────────────────────────────

const PLACEHOLDER_IMAGES: Record<string, string> = {
  single:
    "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1000",
  double:
    "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=1000",
  suite:
    "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1000",
  family:
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1000",
  default:
    "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=1000",
};

function getRoomImage(room: Room): string {
  const firstImage = room.images?.[0];

  if (typeof firstImage === "string" && firstImage) {
    return firstImage;
  }

  if (
    firstImage &&
    typeof firstImage === "object" &&
    firstImage.url
  ) {
    return firstImage.url;
  }

  return (
    PLACEHOLDER_IMAGES[room.type?.toLowerCase()] ??
    PLACEHOLDER_IMAGES.default
  );
}

// ─── Price Helper ─────────────────────────────────────────────────────────────

function getRoomPrice(room: Room): number {
  return Number(
    room.pricePerMonth ?? room.price ?? room.pricePerNight ?? 0
  );
}

function formatPrice(room: Room): string {
  const price = getRoomPrice(room);

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: room.currency || "USD",
    maximumFractionDigits: 0,
  }).format(price);
}

// ─── Room Types ───────────────────────────────────────────────────────────────

const ROOM_TYPES = ["All", "single", "double", "suite", "family"];

// ─── How It Works ─────────────────────────────────────────────────────────────

const STEPS = [
  {
    number: "01",
    title: "Explore Our Rooms",
    description:
      "Discover comfortable accommodation and find a room that suits your needs.",
    icon: (
      <svg
        className="w-7 h-7"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"
        />
      </svg>
    ),
  },
  {
    number: "02",
    title: "Request a Viewing",
    description:
      "Arrange a viewing and experience the room before making your decision.",
    icon: (
      <svg
        className="w-7 h-7"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
        />
      </svg>
    ),
  },
  {
    number: "03",
    title: "Book Your Stay",
    description:
      "Complete your booking and get ready to settle into your new space.",
    icon: (
      <svg
        className="w-7 h-7"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
  },
];

// ─── Why Choose Us ────────────────────────────────────────────────────────────

const PERKS = [
  {
    emoji: "🔒",
    title: "Secure Booking",
    desc: "A straightforward booking process designed with your security in mind.",
  },
  {
    emoji: "💳",
    title: "Transparent Pricing",
    desc: "Clear monthly pricing so you know what to expect.",
  },
  {
    emoji: "🏡",
    title: "Comfortable Rooms",
    desc: "Explore welcoming spaces designed for comfortable living.",
  },
  {
    emoji: "💬",
    title: "Helpful Support",
    desc: "Our team is available to assist you throughout your stay.",
  },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function GuestHomePage() {
  const { data: session } = useSession();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeType, setActiveType] = useState("All");

  useEffect(() => {
    let mounted = true;

    async function fetchRooms() {
      try {
        const response = await fetch("/api/rooms");

        if (!response.ok) {
          throw new Error("Unable to load rooms.");
        }

        const data = await response.json();

        if (mounted) {
          setRooms(Array.isArray(data.data) ? data.data : []);
        }
      } catch {
        if (mounted) {
          setRooms([]);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    fetchRooms();

    return () => {
      mounted = false;
    };
  }, []);

  const availableRooms = rooms.filter((room) => room.isAvailable);

  const featured = availableRooms
    .filter(
      (room) =>
        activeType === "All" ||
        room.type?.toLowerCase() === activeType
    )
    .slice(0, 6);

  const firstName = session?.user?.name?.split(" ")[0];

  const totalTypes = new Set(
    availableRooms.map((room) => room.type?.toLowerCase())
  ).size;

  return (
    <div className="min-h-screen bg-[#FAF5EC] text-[#1F2D2A]">
      <Navbar />

      {/* ── Hero ───────────────────────────────────────────────────────────── */}

      <section className="relative overflow-hidden bg-[#1F3A34]">
        <div aria-hidden="true" className="absolute inset-0">
          <div className="absolute -top-32 -right-32 h-[28rem] w-[28rem] rounded-full border border-white/10" />
          <div className="absolute -top-16 -right-16 h-[20rem] w-[20rem] rounded-full border border-white/10" />
          <div className="absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-[#B5532C]/20" />
          <div className="absolute right-1/4 bottom-0 h-48 w-48 rounded-full bg-white/[0.03] blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-20 lg:py-28">
          <div className="max-w-3xl">
            {session && (
              <p className="mb-5 text-sm font-medium text-[#F2C4A8]">
                Welcome back, {firstName} 👋
              </p>
            )}

            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.25em] text-[#F2C4A8]">
              Welcome to JluvStays
            </p>

            <h1 className="mb-6 font-serif text-4xl font-normal leading-[1.12] text-white sm:text-5xl lg:text-7xl">
              Find a place that feels like{" "}
              <span className="text-[#F2C4A8]">home.</span>
            </h1>

            <p className="mb-9 max-w-2xl text-base leading-relaxed text-[#DCE5E1] sm:text-lg">
              Discover comfortable rooms, transparent monthly pricing,
              and a simpler way to find your next place to stay.
            </p>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/rooms"
                className={`inline-flex h-12 items-center justify-center rounded-full bg-[#FAF5EC] px-7 text-sm font-semibold text-[#1F3A34] shadow-md transition hover:bg-white ${FOCUS_ON_DARK}`}
              >
                Explore Rooms
                <span className="ml-2">→</span>
              </Link>

              {session ? (
                <Link
                  href="/trips"
                  className={`inline-flex h-12 items-center justify-center rounded-full border border-white/40 px-7 text-sm font-semibold text-white transition hover:bg-white/10 ${FOCUS_ON_DARK}`}
                >
                  My Bookings
                </Link>
              ) : (
                <Link
                  href="/register"
                  className={`inline-flex h-12 items-center justify-center rounded-full border border-white/40 px-7 text-sm font-semibold text-white transition hover:bg-white/10 ${FOCUS_ON_DARK}`}
                >
                  Create Account
                </Link>
              )}
            </div>

            {/* Statistics */}

            <dl className="mt-14 flex flex-wrap gap-x-12 gap-y-6 border-t border-white/15 pt-8">
              <div>
                <dd className="font-serif text-3xl text-white">
                  {loading ? "—" : rooms.length}
                  <span className="text-[#F2C4A8]">+</span>
                </dd>
                <dt className="mt-1 text-xs font-medium uppercase tracking-wider text-[#DCE5E1]">
                  Rooms Listed
                </dt>
              </div>

              <div>
                <dd className="font-serif text-3xl text-white">
                  {loading ? "—" : availableRooms.length}
                </dd>
                <dt className="mt-1 text-xs font-medium uppercase tracking-wider text-[#DCE5E1]">
                  Available Rooms
                </dt>
              </div>

              <div>
                <dd className="font-serif text-3xl text-white">
                  {loading ? "—" : totalTypes}
                </dd>
                <dt className="mt-1 text-xs font-medium uppercase tracking-wider text-[#DCE5E1]">
                  Room Types
                </dt>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* ── Featured Rooms ─────────────────────────────────────────────────── */}

      <section className="mx-auto max-w-7xl px-4 py-16 lg:py-20">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]">
              Find your space
            </p>

            <h2 className="font-serif text-3xl font-normal text-[#1F2D2A] sm:text-4xl">
              Explore Available Rooms
            </h2>

            <p className="mt-2 text-sm text-[#4A5A55]" aria-live="polite">
              {loading
                ? "Finding available rooms..."
                : `${featured.length} room${featured.length !== 1 ? "s" : ""} to explore`}
            </p>
          </div>

          <Link
            href="/rooms"
            className={`inline-flex items-center text-sm font-semibold text-[#1F3A34] transition hover:text-[#B5532C] ${FOCUS}`}
          >
            View all rooms
            <span className="ml-2">→</span>
          </Link>
        </div>

        {/* Room filters */}

        <div
          className="mb-9 flex flex-wrap gap-2"
          role="group"
          aria-label="Filter rooms by type"
        >
          {ROOM_TYPES.map((type) => {
            const selected = activeType === type;

            return (
              <button
                key={type}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveType(type)}
                className={`rounded-full border px-5 py-2.5 text-sm font-medium capitalize transition ${FOCUS} ${
                  selected
                    ? "border-[#1F3A34] bg-[#1F3A34] text-white"
                    : "border-[#DCE5E1] bg-white text-[#3C4A46] hover:border-[#B5532C] hover:text-[#B5532C]"
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>

        {/* Loading */}

        {loading && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="animate-pulse overflow-hidden rounded-2xl border border-[#DCE5E1] bg-white"
              >
                <div className="h-64 bg-[#DCE5E1]" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-3/4 rounded bg-[#DCE5E1]" />
                  <div className="h-3 w-1/2 rounded bg-[#DCE5E1]" />
                  <div className="h-8 w-2/3 rounded bg-[#DCE5E1]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty */}

        {!loading && featured.length === 0 && (
          <div className="rounded-2xl border border-[#DCE5E1] bg-white px-6 py-16 text-center">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#F0E6D3] text-2xl">
              🏡
            </div>

            <h3 className="mb-2 font-serif text-2xl text-[#1F2D2A]">
              No rooms found
            </h3>

            <p className="text-sm text-[#4A5A55]">
              There are currently no available rooms for this category.
              Try selecting another room type.
            </p>

            <button
              type="button"
              onClick={() => setActiveType("All")}
              className={`mt-6 inline-flex h-11 items-center rounded-full bg-[#1F3A34] px-6 text-sm font-semibold text-white transition hover:bg-[#14241F] ${FOCUS}`}
            >
              Show all rooms
            </button>
          </div>
        )}

        {/* Room cards */}

        {!loading && featured.length > 0 && (
          <div className="grid grid-cols-1 gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((room) => (
              <Link
                key={room._id}
                href={`/rooms/${room._id}`}
                className={`group flex flex-col ${FOCUS}`}
              >
                {/* Room image */}

                <div className="relative mb-4 h-64 overflow-hidden rounded-2xl bg-[#F0E6D3]">
                  <Image
                    src={getRoomImage(room)}
                    alt={room.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />

                  <div className="absolute left-3 top-3 rounded-full bg-[#FAF5EC] px-3 py-1.5 text-xs font-semibold capitalize text-[#1F3A34] shadow-sm">
                    {room.type}
                  </div>

                  <div className="absolute right-3 top-3 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#1F3A34] shadow-sm">
                    <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#3C8D65]" />
                    Available
                  </div>
                </div>

                {/* Room details */}

                <div className="flex flex-1 flex-col">
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <h3 className="font-serif text-xl text-[#1F2D2A] transition group-hover:text-[#B5532C]">
                      {room.name}
                    </h3>

                    <span className="shrink-0 text-xs text-[#4A5A55]">
                      <span aria-hidden="true">👤</span>{" "}
                      {room.capacity}{" "}
                      {room.capacity === 1 ? "person" : "people"}
                    </span>
                  </div>

                  <p className="mb-3 line-clamp-2 text-sm leading-relaxed text-[#4A5A55]">
                    {room.description || "A comfortable space waiting for you."}
                  </p>

                  {/* Amenities */}

                  {room.amenities?.length > 0 && (
                    <div className="mb-4 flex flex-wrap gap-2">
                      {room.amenities.slice(0, 3).map((amenity) => (
                        <span
                          key={amenity}
                          className="rounded-full bg-[#F0E6D3] px-3 py-1 text-xs text-[#3C4A46]"
                        >
                          {amenity}
                        </span>
                      ))}

                      {room.amenities.length > 3 && (
                        <span className="rounded-full bg-[#DCE5E1] px-3 py-1 text-xs text-[#3C4A46]">
                          +{room.amenities.length - 3} more
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between border-t border-[#DCE5E1] pt-4">
                    <div>
                      <p className="text-lg font-semibold text-[#1F3A34]">
                        {formatPrice(room)}
                        <span className="ml-1 text-xs font-normal text-[#4A5A55]">
                          / month
                        </span>
                      </p>
                    </div>

                    <span className="text-sm font-semibold text-[#B5532C] transition group-hover:translate-x-1">
                      View details →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* View all */}

        {!loading && availableRooms.length > 6 && (
          <div className="mt-12 text-center">
            <Link
              href="/rooms"
              className={`inline-flex h-12 items-center justify-center rounded-full border border-[#1F3A34] px-8 text-sm font-semibold text-[#1F3A34] transition hover:bg-[#1F3A34] hover:text-white ${FOCUS}`}
            >
              Explore all {availableRooms.length} rooms
            </Link>
          </div>
        )}
      </section>

      {/* ── How It Works ───────────────────────────────────────────────────── */}

      <section className="border-y border-[#DCE5E1] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mb-14 text-center">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]">
              Your next stay starts here
            </p>

            <h2 className="mb-3 font-serif text-3xl font-normal text-[#1F2D2A] sm:text-4xl">
              How It Works
            </h2>

            <p className="text-sm text-[#4A5A55]">
              Three simple steps to finding your next room.
            </p>
          </div>

          <ol className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
            {STEPS.map((step, index) => (
              <li key={step.number} className="relative text-center">
                {index < STEPS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="absolute left-[60%] top-10 hidden w-[80%] border-t border-dashed border-[#CBBFA8] md:block"
                  />
                )}

                <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full border border-[#DCE5E1] bg-[#FAF5EC] text-[#1F3A34]">
                  {step.icon}
                </div>

                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]">
                  Step {step.number}
                </p>

                <h3 className="mb-2 font-serif text-xl text-[#1F2D2A]">
                  {step.title}
                </h3>

                <p className="mx-auto max-w-xs text-sm leading-relaxed text-[#4A5A55]">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Why Choose JluvStays ───────────────────────────────────────────── */}

      <section className="mx-auto max-w-7xl px-4 py-16 lg:py-20">
        <div className="mb-12 text-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]">
            The JluvStays difference
          </p>

          <h2 className="mb-3 font-serif text-3xl font-normal text-[#1F2D2A] sm:text-4xl">
            Why Choose JluvStays?
          </h2>

          <p className="text-sm text-[#4A5A55]">
            A better way to discover and book your next room.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PERKS.map((perk) => (
            <div
              key={perk.title}
              className="rounded-2xl border border-[#DCE5E1] bg-white p-6 text-center shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#F0E6D3] text-2xl">
                {perk.emoji}
              </div>

              <h3 className="mb-2 font-serif text-xl text-[#1F2D2A]">
                {perk.title}
              </h3>

              <p className="text-sm leading-relaxed text-[#4A5A55]">
                {perk.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA Banner ─────────────────────────────────────────────────────── */}

      <section className="relative overflow-hidden bg-[#1F3A34] py-16 lg:py-20">
        <div aria-hidden="true" className="absolute inset-0">
          <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-[#B5532C]/20" />
        </div>

        <div className="relative mx-auto max-w-3xl px-4 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#F2C4A8]">
            Your next chapter begins here
          </p>

          <h2 className="mb-4 font-serif text-3xl font-normal text-white sm:text-4xl">
            {session
              ? "Ready to find your next room?"
              : "Find a place to call home."}
          </h2>

          <p className="mb-9 text-sm leading-relaxed text-[#DCE5E1] sm:text-base">
            {session
              ? "Explore our available rooms and find a space that suits your lifestyle."
              : "Create an account and discover comfortable rooms with clear monthly pricing."}
          </p>

          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/rooms"
              className={`inline-flex h-12 items-center justify-center rounded-full bg-[#FAF5EC] px-8 text-sm font-semibold text-[#1F3A34] shadow-md transition hover:bg-white ${FOCUS_ON_DARK}`}
            >
              Browse Rooms
            </Link>

            {session ? (
              <Link
                href="/trips"
                className={`inline-flex h-12 items-center justify-center rounded-full border border-white/40 px-8 text-sm font-semibold text-white transition hover:bg-white/10 ${FOCUS_ON_DARK}`}
              >
                My Bookings
              </Link>
            ) : (
              <Link
                href="/register"
                className={`inline-flex h-12 items-center justify-center rounded-full border border-white/40 px-8 text-sm font-semibold text-white transition hover:bg-white/10 ${FOCUS_ON_DARK}`}
              >
                Create Account
              </Link>
            )}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
