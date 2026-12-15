// room-booking/app/(pages)/(home)/page.tsx

import Image from "next/image";
import Link from "next/link";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import RoomFinderModal from "@/app/components/RoomFinderModal";

// ─── Content ──────────────────────────────────────────────────────────────────

const COMMITMENTS = [
  {
    number: "01",
    title: "Welcoming, not temporary",
    text: "A home that feels lived in and cared for, however long you stay.",
  },
  {
    number: "02",
    title: "Needs met before you ask",
    text: "We anticipate what a new arrival needs and have it ready.",
  },
  {
    number: "03",
    title: "Space for focus and rest",
    text: "Rooms designed to support study, work, rest and inspiration.",
  },
  {
    number: "04",
    title: "Present and responsive",
    text: "Hosts who are genuinely invested in your wellbeing.",
  },
];

const PHOTOS = [
  { src: "/rhodes/Bedroom.png", alt: "Furnished bedroom at 6142 S Rhodes Ave" },
  { src: "/rhodes/bathroom.png", alt: "Bathroom at 6142 S Rhodes Ave" },
  { src: "/rhodes/toilet.png", alt: "Washroom at 6142 S Rhodes Ave" },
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

// href values match the `type` query param the listings page reads.
const STAYS = [
  {
    title: "Short-term",
    lines: [
      "A few nights while you settle in or visit.",
      "Book online and go straight to move-in.",
    ],
    cta: "View short-term stays",
    href: "/listings?type=short_term",
    featured: false,
  },
  {
    title: "Mid-term",
    lines: [
      "Our heart: flexible months for semesters, residencies and projects. Schedule a visit first.",
    ],
    cta: "View mid-term stays",
    href: "/listings?type=mid_term",
    featured: true,
  },
  {
    title: "Long-term",
    lines: [
      "A settled home base for the year ahead.",
      "Schedule a visit before you commit.",
    ],
    cta: "View long-term stays",
    href: "/listings?type=long_term",
    featured: false,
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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      {/* ── Hero ── */}
      <section className="relative h-[90vh] flex items-center">
        <Image
          src="/rhodes/dining.png"
          alt="Furnished home at 6142 S Rhodes Ave, Chicago"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1F3A34]/80 via-[#1F3A34]/50 to-transparent" />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-6 md:px-12 pt-38">
          <div className="max-w-xl text-left">
            <p className="font-sans text-[#D4BF9B] font-semibold tracking-[0.08em] text-sm">
              FURNISHED STAYS IN HYDE PARK, CHICAGO
            </p>
            <h1 className="font-serif text-5xl md:text-6xl font-normal text-white mb-6 leading-tight tracking-[-0.01em]">
              We host, not just rent.
            </h1>
            <p className="font-sans text-gray-300 text-xl mb-8">
              Move-in-ready rooms for students, scholars and working
              professionals. Arrive with your suitcase and focus on why you
              came.
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 [&>*]:whitespace-nowrap [&>*]:shrink-0">
              <Link
                href="/listings"
                className="px-5 py-2.5 bg-[#B5532C] hover:opacity-90 text-white font-medium rounded-full text-sm transition duration-200 shadow-lg text-center"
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

          <p className="font-sans text-white text-sm my-8">
            Live Well, Stay Inspired.
          </p>
        </div>
      </section>

      {/* ── Our promise ── */}
      <section className="bg-[#1F3A34] py-16 md:py-20 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#D4BF9B] mb-4">
            Our Promise
          </p>

          <h2 className="font-serif text-xl md:text-4xl leading-tight tracking-[-0.01em] text-[#FAF5EC] mb-4">
            Housing is more than a transaction. It{" "}
            <br className="hidden md:block" />
            is an experience.
          </h2>

          <p className="font-sans text-base md:text-lg leading-relaxed text-white text-pretty max-w-2xl mx-auto">
            Coming to view a place should feel exciting, not overwhelming. We
            remove the stress of the transition with fully furnished homes
            designed for comfort, safety and ease from day one, so you can focus
            on learning, working and becoming who you came here to be.
          </p>
        </div>
      </section>

      {/* ── Our commitments ── */}
      <section className="bg-[#FAF5EC] py-16 md:py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="mb-12 md:mb-16">
            <h2 className="font-serif font-normal text-3xl md:text-4xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-4">
              What hosting means to us
            </h2>
            <p className="text-base md:text-lg text-[#1F3A34]">
              Four commitments we make to every guest.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {COMMITMENTS.map(item => (
              <div
                key={item.number}
                className="bg-white rounded-2xl p-6 md:p-8 shadow-sm hover:shadow-md hover:-translate-y-1 transition duration-200"
              >
                <div className="font-serif text-2xl font-semibold text-[#B5532C] mb-6">
                  {item.number}
                </div>
                <h3 className="text-lg font-semibold font-serif text-[#3C4A46] mb-2">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#4A5A55] font-sans">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Our first home ── */}
      <section className="bg-[#F0E6D3]">
        <div className="max-w-7xl mx-auto px-6 py-16 md:py-24 flex flex-col lg:flex-row items-center gap-10 lg:gap-16">

          {/* Photos */}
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

          {/* Text */}
          <div className="w-full lg:w-1/2">
            <p className="text-sm font-sans font-semibold uppercase tracking-[0.2em] text-[#B5532C] mb-4">
              Our first home
            </p>

            <h2 className="font-serif font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-5">
              6142 S Rhodes Ave
            </h2>

            <p className="text-base md:text-lg leading-relaxed text-[#1F2D2A] mb-8 max-w-xl">
              A newly renovated four-unit residence, a five-minute walk from the
              University of Chicago campus and Jewel-Osco. A peaceful place to
              return to at the end of the day.
            </p>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 mb-10">
              {FEATURES.map(feature => (
                <li
                  key={feature}
                  className="flex items-center gap-3 text-[#1F3A34]"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1F3A34]/10">
                    <svg
                      className="h-3.5 w-3.5 text-[#1F3A34]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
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

      {/* ── Stay types ── */}
      <section className="bg-[#FAF5EC] py-16 md:py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-xl mb-10 md:mb-16">
            <h2 className="font-serif font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] text-[#1F2D2A] mb-4">
              Stay as your journey needs
            </h2>
            <p className="text-base md:text-lg text-[#3C4A46]">
              Students, international students, visiting scholars and working
              professionals.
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
                <h3 className="font-serif font-normal text-2xl tracking-[-0.01em] mb-3">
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

      {/* ── Steps ── */}
      <section className="bg-white py-8 md:py-16 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mx-auto text-center mb-8 md:mb-10">
            <h2 className="font-serif font-normal text-4xl leading-tight tracking-[-0.01em] text-[#1F3A34]">
              Arriving should feel easy
            </h2>
          </div>

          <div className="grid gap-10 md:grid-cols-3 md:gap-8">
            {STEPS.map(step => (
              <div key={step.number}>
                <div className="mb-4 h-12 font-serif text-2xl font-semibold text-[#B5532C]">
                  {step.number}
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

      {/* ── Closing call to action ── */}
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
            className="inline-block px-7 py-3 bg-white hover:opacity-90 text-[#1F2D2A] text-sm md:text-base font-medium rounded-full transition duration-200 shadow-lg whitespace-nowrap"
          >
            Browse rooms and units
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}