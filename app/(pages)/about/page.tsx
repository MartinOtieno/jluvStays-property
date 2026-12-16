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

const FOUNDER_NAME = "Anne Otieno";

const STORY_BEFORE = [
  "When Anne arrived in the United States from Kenya as an international student, she was stepping into an unfamiliar world with big dreams. Fortunately, her full scholarship at Berea College, a small liberal arts college in Kentucky, included housing. While she was navigating a new country, culture, and education system, finding a place to call home was one less thing she had to worry about.",
  "It wasn’t until Anne moved to a larger city after college that she realized just how fortunate she had been. Many international students arrive in the United States without a place to stay, faced with the daunting task of navigating an unfamiliar rental market, understanding lease agreements, and securing housing in a country where they have yet to establish roots.",
];

const TURNING_POINT = "That realization stayed with her.";

const STORY_AFTER = [
  "When Anne purchased her first investment property in Chicago, she saw an opportunity to give others the same sense of security and belonging that had shaped her own journey. And so, Jluv Stays was born.",
  "Today, Anne is committed to creating thoughtfully designed, welcoming spaces where international students, young professionals, and anyone starting a new chapter can feel at home from the moment they arrive.",
  "Her vision is simple — to give people a comfortable place to land, a sense of belonging, and the freedom to focus on the dreams that brought them there.",
];

const CLOSING_LINE = "Because at Jluv Stays, we host, not just rent.";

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

      {/* ── Founder (article) ── */}
        <section className="px-4 sm:px-6 md:px-12 lg:px-16 py-8 md:py-10">
          <article className="max-w-4xl mx-auto flow-root">

            {/* Photo: top-left, the text wraps around it from the sm breakpoint up */}
            <figure className="mb-6 w-40 sm:float-left sm:mr-6 sm:mb-3 sm:w-52 md:mr-8 md:w-72">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl shadow-xl">
                <Image
                  src="/founder.png"
                  alt={`Portrait of ${FOUNDER_NAME}, founder of Jluv Stays`}
                  fill
                  sizes="(min-width: 768px) 288px, (min-width: 640px) 208px, 160px"
                  className="object-cover object-top"
                />
              </div>
              <figcaption className="mt-2 text-xs text-[#1F3A34]/60">
                {FOUNDER_NAME}, founder of Jluv Stays
              </figcaption>
            </figure>

            {/* Article header */}
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#B5532C] mb-3 sm:mb-4">
              Meet the founder
            </p>

            <h2 className="font-serif font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-6 break-words">
              {FOUNDER_NAME}
            </h2>

            {/* Article body */}
            <div className="space-y-5 text-base md:text-lg leading-relaxed text-[#1F3A34]">
              {STORY_BEFORE.map(paragraph => (
                <p key={paragraph}>{paragraph}</p>
              ))}

              {/* The turning point of the story, set apart */}
              <p className="font-serif text-2xl md:text-3xl leading-snug tracking-[-0.01em] text-[#B5532C] py-2">
                {TURNING_POINT}
              </p>

              {STORY_AFTER.map(paragraph => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>

            {/* clear-both keeps the divider and closing line below the photo */}
            <div className="clear-both w-full max-w-10xl h-px bg-[#B5532C] mt-8 mb-6" />

            <p className="font-serif font-normal text-xl md:text-2xl leading-snug tracking-[-0.01em] text-[#1F2D2A] text-balance">
              {CLOSING_LINE}
            </p>

          </article>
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