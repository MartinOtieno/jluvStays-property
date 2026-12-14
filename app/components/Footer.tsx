"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface PropertySettings {
  phone?: string;
  email?: string;
}

const FOOTER_LINKS = [
  { href: "/listings", label: "Listings" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

const ADDRESS = "6142 S Rhodes Ave, Chicago";

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const [settings, setSettings] = useState<PropertySettings | null>(null);

  useEffect(() => {
    fetch("/api/property-settings")
      .then(r => r.json())
      .then(data => { if (data.success) setSettings(data.data); })
      .catch(() => {});
  }, []);

  const phone = settings?.phone;
  const email = settings?.email;

  return (
    <footer className="bg-[#14241F] text-[#FAF5EC]/70 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-6 md:px-12 py-14 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-12">

          {/* Column 1: Brand */}
          <div>
            <h2 className="font-serif font-normal text-2xl tracking-[-0.01em] text-[#FAF5EC] mb-3">
              Jluv Stays
            </h2>
            <p className="text-sm leading-relaxed max-w-xs">
              We host, not just rent. Furnished mid-term and short-term stays in Chicago.
            </p>
          </div>

          {/* Column 2: Links */}
          <div>
            <h3 className="text-sm font-medium uppercase tracking-[0.2em] text-[#D4BF9B] mb-4">
              Explore
            </h3>
            <ul className="space-y-3 text-sm">
              {FOOTER_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="hover:text-[#D4BF9B] transition-colors"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Contact */}
          <div>
            <h3 className="text-sm font-medium uppercase tracking-[0.2em] text-[#D4BF9B] mb-4">
              Contact
            </h3>
            <ul className="space-y-3 text-sm">
              <li>{ADDRESS}</li>
              {phone && (
                <li>
                  <a
                    href={`tel:${phone.replace(/\s/g, "")}`}
                    className="hover:text-[#D4BF9B] transition-colors"
                  >
                    {phone}
                  </a>
                </li>
              )}
              {email && (
                <li>
                  <a
                    href={`mailto:${email}`}
                    className="hover:text-[#D4BF9B] transition-colors break-all"
                  >
                    {email}
                  </a>
                </li>
              )}
            </ul>
          </div>

        </div>

        {/* Bottom bar */}
        <div className="border-t border-white/10 mt-12 pt-6 text-xs text-[#FAF5EC]/50">
          <p>© {currentYear} Jluv Stays. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}