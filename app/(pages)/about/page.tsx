// app/(pages)/about/page.tsx

import type { Metadata } from "next";
import Image from "next/image";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About",
  description:
    "Jluv Stays offers thoughtfully designed, fully furnished homes for students, international students, visiting scholars and working professionals who need flexible mid-term housing.",
};

const FOUNDER_NAME = "Founder’s Name";

const STORY = [
  "Where you come from, and the moment you first arrived somewhere new. What did that feel like?",
  "What you wished someone had done for you, and how that became the idea for Jluv Stays.",
  "What you hope every guest feels when they open the door.",
];

const VALUES = [
  { title: "Warmth", text: "A welcome that feels personal from the first hello." },
  { title: "Purpose", text: "Homes that serve the reason each guest came." },
  { title: "Hosting", text: "We receive people. We do not just rent to them." },
  { title: "Care", text: "Attention to the details that make a stay easy." },
  { title: "Dignity", text: "Respect for every guest, on every stay." },
  { title: "Belonging", text: "A place that feels welcoming, never temporary." },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#FAF5EC] overflow-x-hidden">
      <Navbar />

      {/* ── Intro ── */}
      <section className="px-4 sm:px-6 md:px-12 lg:px-16 pt-10 pb-12 sm:pt-14 sm:pb-16 md:pt-20 md:pb-24">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#B5532C] mb-2">
            About Jluv Stays
          </p>
          <h1 className="font-serif font-normal text-3xl sm:text-4xl md:text-6xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-6">
            We host, not just rent.
          </h1>
          <p className="text-base sm:text-lg md:text-xl leading-relaxed text-[#3C4A46] max-w-2xl mx-auto text-pretty">
            Jluv Stays offers thoughtfully designed, fully furnished homes for
            students, international students, visiting scholars and working
            professionals who need flexible mid-term housing.
          </p>
        </div>
      </section>

      {/* ── Founder ── */}
      <section className="px-4 sm:px-6 md:px-12 lg:px-16 py-5 md:py-10">
        <div className="max-w-6xl mx-auto grid gap-8 md:gap-16 md:grid-cols-5 items-center">

          {/* Photo: capped width and centred on phones so it is never
              a huge full-width block; fills its column from md up */}
          <div className="md:col-span-2 relative w-full max-w-xs sm:max-w-sm mx-auto md:max-w-none">
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl shadow-xl">
              <Image
                src="/founder.png"
                alt={`Portrait of ${FOUNDER_NAME}, founder of Jluv Stays`}
                fill
                sizes="(min-width: 768px) 40vw, (min-width: 640px) 384px, 320px"
                className="object-cover object-top"
              />
            </div>
          </div>

          {/* Story */}
          <div className="md:col-span-3 min-w-0">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#B5532C] mb-3 sm:mb-4">
              Meet the founder
            </p>

            <h2 className="font-serif font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-6 sm:mb-8 break-words">
              {FOUNDER_NAME}
            </h2>

            <div className="space-y-5 sm:space-y-6">
              {STORY.map((paragraph, i) => (
                <div key={i} className="flex gap-3 sm:gap-4">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center font-bold text-3xl sm:text-4xl font-serif text-[#B5532C]">
                    {i + 1}
                  </div>
                  <p className="min-w-0 text-base md:text-lg leading-relaxed text-[#1F3A34]">
                    {paragraph}
                  </p>
                </div>
              ))}
            </div>

            {/* Divider: was a fixed 600px wide line that pushed the page
                sideways on phones; now it fits its container */}
            <div className="w-full max-w-xl h-px bg-[#B5532C] my-6" />

            <figure className="max-w-3xl">
              <blockquote className="font-serif font-normal text-xl md:text-xl leading-snug tracking-[-0.01em] text-[#1F2D2A] text-balance">
                A one-line quote from you, in your own voice.
              </blockquote>
            </figure>
          </div>
        </div>
      </section>

      {/* ── Mission & Vision ── */}
      <section className="bg-[#1F3A34] px-4 sm:px-6 md:px-12 lg:px-16 py-10 md:py-16">
        <div className="max-w-6xl mx-auto grid gap-10 md:grid-cols-2 md:gap-0">

          {/* Mission */}
          <div className="md:pr-12 lg:pr-16">
            <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-[#D4BF9B] mb-4">
              Our Mission
            </h2>
            <p className="font-serif font-normal text-lg sm:text-xl leading-snug tracking-[-0.01em] text-[#FAF5EC] text-pretty">
              To host students and professionals with care by offering move-in-ready
              rooms that remove the stress of transition, so guests can focus on
              learning, growth and purpose.
            </p>
          </div>

          {/* Vision */}
          <div className="pt-10 border-t border-[#FAF5EC]/15 md:pt-0 md:border-t-0 md:border-l md:pl-12 lg:pl-16">
            <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-[#D4BF9B] mb-4">
              Our Vision
            </h2>
            <p className="font-serif font-normal text-lg sm:text-xl leading-snug tracking-[-0.01em] text-[#FAF5EC] text-pretty">
              To become a globally recognizable hosting-first housing brand that turns
              temporary stays into meaningful living experiences.
            </p>
          </div>

        </div>
      </section>

      {/* ── Values ── */}
      <section className="bg-[#FAF5EC] px-4 sm:px-6 md:px-12 lg:px-16 py-12 md:py-16">
        <div className="max-w-6xl mx-auto">

          {/* Header */}
          <div className="max-w-2xl mb-8 md:mb-10">
            <h2 className="font-serif font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-4">
              What we stand for
            </h2>
            <p className="text-base md:text-lg text-[#1F3A34]/70">
              Six values guide every home we host.
            </p>
          </div>

          {/* Values */}
          <div className="grid gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {VALUES.map(value => (
              <div
                key={value.title}
                className="bg-white rounded-2xl border border-[#1F3A34]/10 p-6 sm:p-8 shadow-sm hover:shadow-md hover:-translate-y-1 transition duration-200"
              >
                <h3 className="font-serif font-normal text-2xl tracking-[-0.01em] text-[#1F3A34] mb-3">
                  {value.title}
                </h3>
                <p className="text-base leading-relaxed text-[#1F3A34]">
                  {value.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stewards ── */}
      <section className="bg-[#F0E6D3] px-4 sm:px-6 md:px-12 lg:px-16 py-10 md:py-16">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="font-serif font-normal text-2xl sm:text-3xl leading-tight tracking-[-0.01em] text-[#1F3A34] text-balance mb-4">
            Stewards of space and community
          </h2>

          <p className="text-base sm:text-lg md:text-xl leading-relaxed text-[#1F2D2A] text-pretty max-w-3xl mx-auto">
            We see ourselves as stewards, not just property owners. Every stay is a
            chance to support someone at a pivotal moment in their journey, and we
            want to host dream chasers near every school and hospital in Chicago.
          </p>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="bg-[#B5532C] py-10 md:py-16 px-4 sm:px-6">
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
    </div>
  );
}