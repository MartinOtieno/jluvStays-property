// room-booking/app/(pages)/(home)/page.tsx

import Image from "next/image";
import Link from "next/link";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import RoomFinderModal from "@/app/components/RoomFinderModal";

type RentalType = "long_term" | "mid_term" | "short_term";

interface UnitApiShape {
  _id: string;
  title: string;
  rentalType: RentalType;
  pricePerMonth?: number;
  furnished?: boolean;
  images: string[];
  amenities: string[];
  status: "active" | "inactive" | "archived";
}

interface RoomApiShape {
  _id: string;
  label: string;
  pricePerNight: number;
  furnished: boolean;
  images: string[];
  currentTenant: string | null;
  status: "active" | "inactive";
}

// Normalized shape the UI actually renders — covers both a whole-unit
// Unit listing (long/mid term) and a single-Room listing (short term).
interface FeaturedListing {
  _id: string;
  name: string;
  rentalType: RentalType;
  price: number;
  priceUnit: "month" | "night";
  furnished: boolean;
  images: string[];
  amenities: string[];
  isAvailable: boolean;
  href: string;
}

interface Stats {
  availableListings: number;
  totalBookings: number;
  totalUsers: number;
}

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

const STAYS = [
  {
    title: "Short-term",
    lines: [
      "A few nights while you settle in or visit.",
      "Book online and go straight to move-in.",
    ],
    cta: "View short-term stays",
    href: "/listings?stay=short-term",
    featured: false,
  },
  {
    title: "Mid-term",
    lines: [
      "Our heart: flexible months for semesters, residencies and projects. Schedule a visit first.",
    ],
    cta: "View mid-term stays",
    href: "/listings?stay=mid-term",
    featured: true,
  },
  {
    title: "Long-term",
    lines: [
      "A settled home base for the year ahead.",
      "Schedule a visit before you commit.",
    ],
    cta: "View long-term stays",
    href: "/listings?stay=long-term",
    featured: false,
  },
];


function getListingImage(listing: FeaturedListing): string {
  if (listing.images && listing.images.length > 0 && listing.images[0]) {
    return listing.images[0];
  }
  return PLACEHOLDER_IMAGES[listing.rentalType];
}

function unitToListing(p: UnitApiShape): FeaturedListing {
  return {
    _id: p._id,
    name: p.title || "Untitled unit",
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

function roomToListing(r: RoomApiShape): FeaturedListing {
  return {
    _id: r._id,
    name: r.label || "Untitled room",
    rentalType: "short_term",
    price: r.pricePerNight,
    priceUnit: "night",
    furnished: r.furnished,
    images: r.images ?? [],
    // Rooms don't carry amenities in the schema yet — leave empty rather
    // than guessing at fields that don't exist.
    amenities: [],
    // NOTE: this is a point-in-time snapshot (no tenant currently
    // assigned), not a real date-range availability check. The quiz's
    // /listings results page is where actual date-based availability
    // (Booking.hasOverlap) should be enforced.
    isAvailable: r.currentTenant === null && r.status === "active",
    href: `/rooms/${r._id}`,
  };
}

async function getFeaturedListings(): Promise<FeaturedListing[]> {
  try {
    const base = process.env.NEXTAUTH_URL || "http://localhost:3000";
    const [unitsRes, roomsRes] = await Promise.all([
      fetch(base + "/api/units", { cache: "no-store" }),
      fetch(base + "/api/rooms", { cache: "no-store" }),
    ]);

    const unitsData = unitsRes.ok ? await unitsRes.json() : { success: false };
    const roomsData = roomsRes.ok ? await roomsRes.json() : { success: false };

    const units: FeaturedListing[] = unitsData.success
      ? unitsData.data
          .filter((p: UnitApiShape) => p.status === "active" && p.rentalType !== "short_term")
          .map(unitToListing)
      : [];

    const rooms: FeaturedListing[] = roomsData.success
      ? roomsData.data
          .filter((r: RoomApiShape) => r.status === "active")
          .map(roomToListing)
      : [];

    // Mix types together so the featured strip isn't dominated by whichever
    // collection happens to have more listings.
    return [...units, ...rooms]
      .filter((listing) => listing.isAvailable)
      .slice(0, 3);
  } catch {
    return [];
  }
}

async function getStats(): Promise<Stats> {
  try {
    const base = process.env.NEXTAUTH_URL || "http://localhost:3000";
    const [unitsRes, roomsRes, bookingsRes, tenantsRes] = await Promise.all([
      fetch(base + "/api/units", { cache: "no-store" }),
      fetch(base + "/api/rooms", { cache: "no-store" }),
      fetch(base + "/api/bookings", { cache: "no-store" }),
      fetch(base + "/api/users/count?role=tenant", { cache: "no-store" }),
    ]);

    const units = unitsRes.ok ? await unitsRes.json() : { success: false };
    const rooms = roomsRes.ok ? await roomsRes.json() : { success: false };
    const bookings = bookingsRes.ok ? await bookingsRes.json() : { success: false };
    const tenants = tenantsRes.ok ? await tenantsRes.json() : { success: false };

    const availableUnits = units.success
      ? units.data.filter((p: UnitApiShape) => p.status === "active" && p.rentalType !== "short_term").length
      : 0;
    const availableRoomsCount = rooms.success
      ? rooms.data.filter((r: RoomApiShape) => r.status === "active" && r.currentTenant === null).length
      : 0;

    return {
      availableListings: availableUnits + availableRoomsCount,
      totalBookings: bookings.success ? bookings.count ?? bookings.data?.length ?? 0 : 0,
      totalUsers: tenants.success ? tenants.count ?? 0 : 0,
    };
  } catch {
    return { availableListings: 0, totalBookings: 0, totalUsers: 0 };
  }
}

const COMMITMENTS = [
  { number: "01", title: "Welcoming, not temporary", text: "A home that feels lived in and cared for, however long you stay." },
  { number: "02", title: "Needs met before you ask", text: "We anticipate what a new arrival needs and have it nready." },
  { number: "03", title: "Space for focus and rest", text: "Rooms designed to support study, work, rest and inspiration." },
  { number: "04", title: "Present and responsive", text: "Hosts who are genuinely invested in your wellbeing." },
];

const PHOTOS = [
  { src: "/uploads/bathroom1.jpeg",  alt: "Furnished living area at 6142 S Rhodes Ave" },
  { src: "/uploads/environ3.jpeg", alt: "Kitchen with island and stainless steel appliances" },
  { src: "/uploads/kitchen1.jpeg", alt: "Sunroom at 6142 S Rhodes Ave" },
];

const FEATURES = [
  "Fully furnished",
  "Spacious living area",
  "Stainless steel appliances",
  "Keyless entry",
  "In-unit washer and dryer",
  "Kitchen island",
  "Productive sunrooms",
  "Security features",
];

async function getWhatsappNumber(): Promise<string> {
  try {
    const base = process.env.NEXTAUTH_URL || "http://localhost:3000";
    const res = await fetch(base + "/api/property-settings", { cache: "no-store" });
    const data = res.ok ? await res.json() : { success: false };
    const raw = data.success ? data.data?.whatsapp : "";
    // Strip everything but digits — wa.me links need a bare numeric string.
    const digits = (raw || "").replace(/\D/g, "");
    return digits || "13120000000"; // fallback matches the rest of the site
  } catch {
    return "13120000000";
  }
}

const steps = [
  {
    step: "01",
    title: "Tell Us What You Need",
    description:
      "Answer a couple of quick questions and we'll match you to Long, Mid, or Short Term listings.",
  },
  {
    step: "02",
    title: "Request a Viewing",
    description:
      "For Long and Mid Term units, schedule a visit before you commit. Short Term skips straight to booking.",
  },
  {
    step: "03",
    title: "Book & Move In",
    description:
      "Confirm your booking online and get ready to move into your new home.",
  },
];

const STEPS = [
  {
    number: 1,
    title: "Tell us what you need",
    lines: ["A few quick questions match you to short, mid or long-term homes."],
  },
  {
    number: 2,
    title: "Request a viewing",
    lines: [
      "Visit before you commit on mid and long stays.",
      "Short stays go straight to booking.",
    ],
  },
  {
    number: 3,
    title: "Book and move in",
    lines: ["Confirm online, then arrive to a home that is ready for you."],
  },
];

export default async function HomePage() {
  const [featuredListings, stats, whatsappNumber] = await Promise.all([
    getFeaturedListings(),
    getStats(),
    getWhatsappNumber(),
  ]);

  return (
  <div className="min-h-screen bg-white">
      <Navbar />

  {/* ── Hero ── */}
    <section className="relative h-[90vh] flex items-center">
      <Image
        src="https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1600"
        alt="Chicago Apartment Building"
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#1F3A34]/80 via-[#1F3A34]/50 to-transparent" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-6 md:px-12 pt-38">
        <div className="max-w-xl text-left">
          <h2 className="font-sans text-[#D4BF9B] font-bold tracking-[0.08em] text-sm">
            FURNISHED STAYS IN HYDE PARK, CHICAGO
          </h2>
          <h1 className="font-serif text-5xl md:text-6xl font-normal text-white mb-6 leading-tight tracking-[-0.01em]">
            We host, not just rent.
          </h1>
          <p className="font-sans text-gray-300 text-xl mb-8">
            Move-in-ready rooms for students, scholars and working professionals. Arrive with your suitcase and focus on why you came.
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 [&>*]:whitespace-nowrap [&>*]:shrink-0">
            <Link
              href="/listings"
              className="px-2 py-2.5 bg-[#B5532C] hover:opacity-90 text-white font-medium rounded-full text-sm transition duration-200 shadow-lg text-center"
            >
              Browse Rooms/Units
            </Link>

            <RoomFinderModal />

            <Link
              href="/about"
              className="px-5 py-2.5 border border-white/60 text-white font-medium rounded-full text-sm hover:bg-white/10 transition duration-200 text-center"
            >
              Our Story
            </Link>

          </div>
        </div>
        <p className="font-sans text-white text-sm my-8">Live Well, Stay Inspired.</p>
      </div>
    </section>

      {/* ── our promise ── */}
      <section className="bg-[#1F3A34] py-16 md:py-20 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#D4BF9B] mb-4">
            Our Promise
          </p>

          <h2 className="font-serif text-xl md:text-4xl leading-tight tracking-[-0.01em] text-[#FAF5EC] mb-4">
            Housing is more than a transaction. It<br/> is an experience.
          </h2>
          <p className="font-sans text-base md:text-lg leading-relaxed text-[#FFFFFF] text-pretty max-w-2xl mx-8">
            Coming to view a place should feel exciting, not overwhelming. We remove the
            stress of the transition with fully furnished homes designed for comfort,
            safety and ease from day one, so you can focus on learning, working and
            becoming who you came here to be.
          </p>
        </div>
      </section>

      {/* ── our commitments ── */}
      <section className="bg-[#FAF5EC] py-16 md:py-24 px-6">
        <div className="max-w-6xl mx-auto">

          {/* Header */}
          <div className="mb-12 md:mb-16">
            <h2 className="font-serif font-normal text-3xl md:text-4xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-4">
              What hosting means to us
            </h2>
            <p className="text-base md:text-lg text-[#1F3A34]">
              Four commitments we make to every guest.
            </p>
          </div>

          {/* Cards */}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {COMMITMENTS.map(item => (
              <div
                key={item.number}
                className="bg-white rounded-2xl  p-6 md:p-8 shadow-sm hover:shadow-md hover:-translate-y-1 transition duration-200"
              >
                <div className="w-11 h-11 rounded-full  text-[#B5532C] font-serif font-bold text-2xl flex items-center justify-center mb-6">
                  {item.number}
                </div>
                <h3 className="text-lg font-semibold font-serif  mb-2">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed font-sans">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── our first home ── */}
    <section className="bg-[#F0E6D3]">
      <div className="max-w-7xl mx-auto px-6 py-16 md:py-24 flex flex-col lg:flex-row items-center gap-10 lg:gap-16">

        <div className="w-full lg:w-1/2">
          <div className="grid grid-cols-2 grid-rows-2 gap-4 h-[420px] md:h-[560px]">
            {PHOTOS.map((photo, i) => (
              <div
                key={photo.src}
                className={`relative overflow-hidden rounded-2xl shadow-md ${
                  i === 0 ? "row-span-2" : ""
                }`}
              >
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        </div>

        <div className=" w-full lg:w-1/2">
          <p className="text-sm font-sans font-bold uppercase tracking-[0.2em] text-[#B5532C] mb-4">
            Our first home
          </p>

          <h2 className="font-serif font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-5">
            6142 S Rhodes Ave
          </h2>

          <p className="text-base md:text-lg leading-relaxed text-[#1F2D2A] mb-8 max-w-xl">
            A newly renovated four-unit residence, a five-minute walk from the
            University of Chicago campus and Jewel-Osco. A peaceful place to return
            to at the end of the day.
          </p>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 mb-10">
            {FEATURES.map(feature => (
              <li key={feature} className="flex items-center gap-3 text-[#1F3A34]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1F3A34]/10">
                  <svg
                    className="h-3.5 w-3.5 text-[#1F3A34]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </span>
                <span className="text-sm md:text-base">{feature}</span>
              </li>
            ))}
          </ul>

          <Link
            href="/listings"
            className="inline-block px-6 py-3 bg-[#1F3A34] hover:opacity-90 text-white text-sm font-medium rounded-full transition duration-200 shadow-lg whitespace-nowrap"
          >
            See Available Units
          </Link>
        </div>
      </div>
    </section>

    {/* ── stay-types ── */}
    <section className="bg-[#FAF5EC] py-16 md:py-24 px-6">
      <div className="max-w-6xl mx-auto">

        <div className="max-w-xl mb-10 md:mb-16">
          <h2 className="font-serif font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] text-[#1F2D2A] mb-4">
            Stay as your journey needs
          </h2>
          <p className="text-base md:text-lg text-[#3C4A46]">
            Students, international students, visiting scholars and working professionals.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {STAYS.map(stay => (
            <div
              key={stay.title}
              className={`flex flex-col rounded-2xl p-6 transition duration-200 hover:-translate-y-1 ${
                stay.featured
                  ? "bg-[#1F3A34] text-[#DCE5E1] shadow-xl"
                  : "border border-[#1F3A34] text-[#3C4A46]"
              }`}
            >
              <h3 className="font-serif font-normal text-2xl md:text-xl tracking-[-0.01em] mb-3">
                {stay.title}
              </h3>

              <div className="space-y-2 text-base leading-relaxed opacity-80 flex-1">
                {stay.lines.map(line => (
                  <p key={line}>{line}</p>
                ))}
              </div>

              <Link
                href={stay.href}
                className={`mt-8 inline-flex items-center gap-2 text-sm font-medium hover:gap-3 transition-all ${
                  stay.featured ? "text-[#D4BF9B]" : "text-[#B5532C]"
                }`}
              >
                {stay.cta} <span aria-hidden="true">→</span>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* steps */}
    <section className="bg-[#FFFFFF] py-8 md:py-16 px-6">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mx-auto text-center mb-8 md:mb-10">
          <h2 className="font-serif font-normal text-4xl md:text-4xl leading-tight tracking-[-0.01em] text-[#1F3A34]">
            Arriving should feel easy
          </h2>
        </div>
        <div className="grid gap-10 md:grid-cols-3 md:gap-8">
          {STEPS.map((step, i) => (
            <div key={step.number}>
              <div className="flex items-center mb-4">
                <div className="flex h-12 w-12 shrink-0  font-bold font-serif text-2xl text-[#B5532C]">
                  {step.number}
                </div>
              </div>

              <h3 className="font-serif font-normal text-2xl tracking-[-0.01em] text-[#3C4A46] mb-2">
                {step.title}
              </h3>

              <div className="space-y-1 text-base leading-relaxed text-[#4A5A55] max-w-xs">
                {step.lines.map(line => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            </div>
          ))}
        </div>

      </div>
</section>
{/*wishes*/}
<section className="bg-[#B5532C] py-8 md:py-16 px-6">
  <div className="max-w-3xl mx-auto text-center">
    <h2 className="font-serif font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] text-[#FAF5EC] mb-5">
      Live well. Stay inspired.
    </h2>

    <p className="text-base md:text-xl leading-relaxed text-[#FAF5EC]/80 max-w-xl mx-auto mb-8">
      Let us host you at a pivotal moment in your journey.
    </p>

    <Link
      href="/listings"
      className="inline-block px-7 py-3 bg-[#FFFFFF] hover:opacity-90 text-[#1F2D2A] text-sm md:text-base font-medium rounded-full transition duration-200 shadow-lg whitespace-nowrap"
    >
      Browse rooms and units
    </Link>
  </div>
</section>

      <Footer />

      {/* ── Floating WhatsApp button ── */}
      <a
        href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
          "Hi! I'm interested in a room at JluvStays."
        )}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="fixed bottom-6 right-6 z-50 group"
      >
        {/* Ping ring to draw the eye without being obnoxious */}
        <span className="absolute inset-0 rounded-full bg-[#25d366] opacity-75 animate-ping" />
        <span className="relative flex items-center justify-center w-14 h-14 rounded-full bg-[#25d366] hover:bg-[#1ebe5d] shadow-lg shadow-black/20 transition-colors">
          <svg width="28" height="28" fill="white" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
          </svg>
        </span>

        {/* Tooltip on hover (desktop) */}
        <span className="pointer-events-none absolute right-full mr-3 top-1/2 -translate-y-1/2 whitespace-nowrap bg-slate-900 text-white text-xs font-medium px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block">
          Chat with us
        </span>
      </a>
    </div>
  );
}