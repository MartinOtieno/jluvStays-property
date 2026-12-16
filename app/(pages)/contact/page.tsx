
"use client";

import { useState, useEffect } from "react";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";

interface PropertySettings {
  phone?: string;
  email?: string;
  whatsapp?: string;
  address?: {
    street?: string;
    estate?: string;
    city?: string;
    mapsUrl?: string;
  };
}

interface ContactForm {
  name: string;
  email: string;
  phone: string;
  message: string;
}

const EMPTY_FORM: ContactForm = {
  name: "",
  email: "",
  phone: "",
  message: "",
};


const INPUT_CLASS =
  "block w-full px-4 py-3 rounded-lg border border-[#CBBFA8] bg-white text-[#1F3A34] text-sm placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";

const LABEL_CLASS =
  "block text-sm text-[#1F3A34] mb-1.5";

const DETAIL_LABEL_CLASS =
  "text-xs font-medium uppercase tracking-[0.2em] text-[#B5532C] font-bold mb-2";

export default function ContactPage() {
  const [form, setForm] = useState<ContactForm>(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  // Property settings
  const [settings, setSettings] =
    useState<PropertySettings | null>(null);

  const [settingsLoading, setSettingsLoading] = useState(true);

  // Fetch property settings from MongoDB
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await fetch("/api/property-settings", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error("Failed to fetch property settings");
        }

        setSettings(data.data);
      } catch (error) {
        console.error("Failed to fetch property settings:", error);
      } finally {
        setSettingsLoading(false);
      }
    };

    fetchSettings();
  }, []);

  // Dynamic contact details
  const phone = settings?.phone;
  const email = settings?.email;
  const whatsapp = settings?.whatsapp?.replace(/\D/g, "");
  const mapsUrl = settings?.address?.mapsUrl;

  // Dynamic address from MongoDB
  const address = [
    settings?.address?.street,
    settings?.address?.estate,
    settings?.address?.city,
  ]
    .filter(Boolean)
    .join(", ");

    const directionsUrl = address
  ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`
  : "";

  // Form handlers
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error || "Something went wrong. Please try again."
        );
      }

      setSuccess(
        "Message sent! We'll get back to you within 24 hours."
      );

      setForm(EMPTY_FORM);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF5EC]">
      <Navbar />

      {/* Hero */}
      <section className="px-6 md:px-12 lg:px-26 pt-14 pb-10 md:pt-20 md:pb-12">
        <div className="max-w-6xl mx-auto">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#B5532C] mb-4">
            We are here to help
          </p>

          <h1 className="font-serif font-normal text-4xl md:text-6xl leading-tight tracking-[-0.01em] text-[#1F3A34] mb-5">
            Get in Touch
          </h1>

          <p className="text-base md:text-lg leading-relaxed text-[#3C4A46] max-w-2xl text-pretty">
            Questions about a room, a booking, or anything else — send us a
            message and we will respond within 24 hours.
          </p>
        </div>
      </section>

      {/* Body */}
      <section className="px-6 md:px-12 lg:px-22 pb-16 md:pb-28">
        <div className="max-w-6xl mx-auto grid gap-8 lg:grid-cols-5">

          {/* Left: Contact details and viewing note */}
          <div className="lg:col-span-2 flex flex-col gap-6">

            {/* Contact details */}
            <div className="rounded-2xl p-8 md:p-10">
              <h2 className="font-serif font-normal text-2xl md:text-3xl tracking-[-0.01em] text-[#3C4A46] mb-6">
                Contact details
              </h2>

              <div className="divide-y divide-[#1F3A34]/20 border-y border-[#1F3A34]/20 text-[#3C4A46]">

                {/* Visit us */}
                <div className="py-5">
                  <p className={DETAIL_LABEL_CLASS}>Visit us</p>

                  {settingsLoading ? (
                    <div className="h-4 w-2/3 rounded bg-[#DCCFB6] animate-pulse" />
                  ) : (
                    <>
                      {address && <p>{address}</p>}

                      {directionsUrl && (
                        <a
                          href={directionsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="..."
                        >
                          Get directions (Map) →
                        </a>
                        )}
                    </>
                  )}
                </div>

                {/* Loading state */}
                {settingsLoading ? (
                  <>
                    <div className="py-5 animate-pulse" aria-hidden="true">
                      <div className="h-4 w-2/3 rounded bg-[#DCCFB6]" />
                    </div>

                    <div className="py-5 animate-pulse" aria-hidden="true">
                      <div className="h-4 w-1/2 rounded bg-[#DCCFB6]" />
                    </div>
                  </>
                ) : (
                  <>
                    {/* Phone */}
                    {phone && (
                      <div className="py-5">
                        <p className={DETAIL_LABEL_CLASS}>Call</p>

                        <a
                          href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                          className="hover:text-[#B5532C] transition-colors"
                        >
                          {phone}
                        </a>
                      </div>
                    )}

                    {/* Email */}
                    {email && (
                      <div className="py-5">
                        <p className={DETAIL_LABEL_CLASS}>Email</p>

                        <a
                          href={`mailto:${email}`}
                          className="hover:text-[#B5532C] transition-colors break-all"
                        >
                          {email}
                        </a>
                      </div>
                    )}

                    {/* WhatsApp */}
                    {whatsapp && (
                      <div className="py-5">
                        <p className={DETAIL_LABEL_CLASS}>Chat</p>

                        <a
                          href={`https://wa.me/${whatsapp}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block mt-2 px-6 py-2.5 bg-[#1F3A34] hover:opacity-90 text-[#FFFFFF] text-sm font-medium rounded-full transition duration-200 shadow-lg"
                        >
                          Chat on WhatsApp
                        </a>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Viewing note */}
            <div className="bg-[#F0E6D3] rounded-2xl p-6">
              <h2 className="font-serif font-normal text-xl md:text-2xl tracking-[-0.01em] text-[#1F3A34] mb-3">
                Want to see a home first?
              </h2>

              <p className="text-sm md:text-base leading-relaxed text-[#1F3A34]/75">
                For mid and long stays, tell us in your message and we will set
                up a visit before you commit. Short stays go straight to
                booking.
              </p>
            </div>
          </div>

          {/* Right: Contact form */}
          <div className="lg:col-span-3">
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-4xl shadow-sm p-10 md:p-12"
            >
              <h2 className="font-serif font-normal text-2xl md:text-3xl tracking-[-0.01em] text-[#1F3A34] mb-2">
                Send a message
              </h2>

              <p className="text-[#1F3A34] mb-8">
                Fill in your details and we will be in touch soon.
              </p>

              <div className="flex flex-col gap-5">

                {/* Full name */}
                <div className="block w-full">
                  <label htmlFor="name" className={LABEL_CLASS}>
                    Full name
                  </label>

                  <input
                    id="name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Your full name"
                    className={INPUT_CLASS}
                  />
                </div>

                {/* Email */}
                <div className="block w-full">
                  <label htmlFor="email" className={LABEL_CLASS}>
                    Email
                  </label>

                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    className={INPUT_CLASS}
                  />
                </div>

                {/* Phone */}
                <div className="block w-full">
                  <label htmlFor="phone" className={LABEL_CLASS}>
                    Phone number{" "}
                    <span className="font-normal text-[#1F3A34]/50">
                      (optional)
                    </span>
                  </label>

                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="+1 555 000 0000"
                    className={INPUT_CLASS}
                  />
                </div>

                {/* Message */}
                <div className="block w-full">
                  <label htmlFor="message" className={LABEL_CLASS}>
                    Message
                  </label>

                  <textarea
                    id="message"
                    name="message"
                    rows={6}
                    required
                    value={form.message}
                    onChange={handleChange}
                    placeholder="Tell us your dates, the length of stay you need, and anything else that helps."
                    className={`${INPUT_CLASS} resize-y`}
                  />
                </div>

                {/* Success message */}
                {success && (
                  <p
                    role="status"
                    className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
                  >
                    {success}
                  </p>
                )}

                {/* Error message */}
                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {error}
                  </p>
                )}

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-8 py-3 bg-[#B5532C] hover:opacity-90 text-white text-sm font-medium rounded-full transition duration-200 shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? "Sending..." : "Send Message"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
