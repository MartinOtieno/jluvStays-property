// room-booking/app/(pages)/admin/layout.tsx

"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { STAFF_POSITIONS, type StaffPosition } from "@/lib/roles";

// ─── Types ───────────────────────────────────────────────────────────────────

type StaffRole = "admin" | StaffPosition;

// ─── SVG Icons ───────────────────────────────────────────────────────────────

function SvgIcon({
  size = 18,
  strokeWidth = 1.8,
  children,
}: {
  size?: number;
  strokeWidth?: number;
  children: React.ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const Icon = {
  Overview: () => (
    <SvgIcon>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </SvgIcon>
  ),

  Units: () => (
    <SvgIcon>
      <path d="M4 21V7l8-4 8 4v14" />
      <path d="M9 21v-6h6v6M4 11h16" />
    </SvgIcon>
  ),

  Rooms: () => (
    <SvgIcon>
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
      <path d="M9 21V12h6v9" />
    </SvgIcon>
  ),

  Bookings: () => (
    <SvgIcon>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
    </SvgIcon>
  ),

  CheckInOut: () => (
    <SvgIcon>
      <path d="M9 5H5a2 2 0 00-2 2v10a2 2 0 002 2h4" />
      <path d="M13 8l4 4-4 4" />
      <path d="M17 12H9" />
      <path d="M19 3h2a2 2 0 012 2v14a2 2 0 01-2 2h-2" />
    </SvgIcon>
  ),

  Viewings: () => (
    <SvgIcon>
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
    </SvgIcon>
  ),

  Users: () => (
    <SvgIcon>
      <circle cx="9" cy="7" r="4" />
      <path d="M3 21v-2a4 4 0 014-4h4a4 4 0 014 4v2" />
      <path d="M16 3.13a4 4 0 010 7.75M21 21v-2a4 4 0 00-3-3.87" />
    </SvgIcon>
  ),

  Staff: () => (
    <SvgIcon>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20v-1a6 6 0 016-6h4a6 6 0 016 6v1" />
      <path d="M9 12l2 2 4-4" />
    </SvgIcon>
  ),

  Reports: () => (
    <SvgIcon>
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
    </SvgIcon>
  ),

  // The old path had a stray "/" ("00/9 19.4"), which broke part of the cog.
  Settings: () => (
    <SvgIcon>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" />
    </SvgIcon>
  ),

  Notifications: () => (
    <SvgIcon>
      <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" />
    </SvgIcon>
  ),

  Contacts: () => (
    <SvgIcon>
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
    </SvgIcon>
  ),

  Profile: () => (
    <SvgIcon>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20v-1a8 8 0 0116 0v1" />
    </SvgIcon>
  ),

  SignOut: () => (
    <SvgIcon size={16}>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
    </SvgIcon>
  ),

  Menu: () => (
    <SvgIcon size={22} strokeWidth={2}>
      <path d="M3 12h18M3 6h18M3 18h18" />
    </SvgIcon>
  ),

  Close: () => (
    <SvgIcon size={22} strokeWidth={2}>
      <path d="M18 6L6 18M6 6l12 12" />
    </SvgIcon>
  ),
};

// ─── Navigation configuration ────────────────────────────────────────────────

const NAV_SECTIONS = [
  {
    title: "Main",
    items: [
      {
        label: "Overview",
        href: "/admin",
        icon: <Icon.Overview />,
        allowedRoles: ["admin", ...STAFF_POSITIONS] as StaffRole[],
      },
    ],
  },

  {
    title: "Management",
    items: [
      {
        label: "Units",
        href: "/admin/units",
        icon: <Icon.Units />,
        allowedRoles: ["admin", "property_manager", "caretaker"] as StaffRole[],
      },
      {
        label: "Rooms",
        href: "/admin/rooms",
        icon: <Icon.Rooms />,
        allowedRoles: ["admin", "property_manager", "caretaker"] as StaffRole[],
      },
      {
        label: "Bookings",
        href: "/admin/bookings",
        icon: <Icon.Bookings />,
        allowedRoles: [
          "admin",
          "property_manager",
          "receptionist",
          "accountant",
        ] as StaffRole[],
      },
      {
        label: "Check-in / Check-out",
        href: "/admin/check-in-out",
        icon: <Icon.CheckInOut />,
        allowedRoles: ["admin", "property_manager", "receptionist"] as StaffRole[],
      },
      {
        label: "Viewing Requests",
        href: "/admin/viewing-requests",
        icon: <Icon.Viewings />,
        allowedRoles: ["admin", "property_manager", "receptionist"] as StaffRole[],
      },
      {
        label: "Users",
        href: "/admin/users",
        icon: <Icon.Users />,
        allowedRoles: ["admin", "property_manager"] as StaffRole[],
      },
      {
        label: "Staff",
        href: "/admin/staff",
        icon: <Icon.Staff />,
        allowedRoles: ["admin"] as StaffRole[],
      },
    ],
  },

  {
    title: "System",
    items: [
      {
        label: "Reports",
        href: "/admin/reports",
        icon: <Icon.Reports />,
        allowedRoles: ["admin", "property_manager", "accountant"] as StaffRole[],
      },
      {
        label: "Property Settings",
        href: "/admin/settings",
        icon: <Icon.Settings />,
        allowedRoles: ["admin"] as StaffRole[],
      },
      {
        label: "Contacts",
        href: "/admin/contacts",
        icon: <Icon.Contacts />,
        allowedRoles: ["admin", "property_manager", "receptionist"] as StaffRole[],
      },
      {
        label: "Notifications",
        href: "/admin/notifications",
        icon: <Icon.Notifications />,
        allowedRoles: ["admin", "property_manager", "receptionist"] as StaffRole[],
      },
      {
        label: "My Profile",
        href: "/admin/profile",
        icon: <Icon.Profile />,
        allowedRoles: ["admin", ...STAFF_POSITIONS] as StaffRole[],
      },
    ],
  },
];

// ─── Role labels ─────────────────────────────────────────────────────────────

const ROLE_LABELS: Record<StaffRole, string> = {
  admin: "Administrator",
  property_manager: "Property Manager",
  receptionist: "Receptionist",
  caretaker: "Caretaker",
  accountant: "Accountant",
  security: "Security",
  maintenance: "Maintenance",
};

// ─── Layout ──────────────────────────────────────────────────────────────────

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();

  const router = useRouter();
  const pathname = usePathname();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [pendingCounts, setPendingCounts] = useState({
    bookings: 0,
    viewings: 0,
    notifications: 0,
    contacts: 0,
  });

  // ─── Mounted ──────────────────────────────────────────────────────────────

  useEffect(() => {
    setMounted(true);
  }, []);

  // ─── Current user ─────────────────────────────────────────────────────────

  const userRole =
    (session?.user as { role?: StaffRole })?.role ?? "receptionist";
  const userId = (session?.user as { id?: string })?.id ?? "";
  const userPhoto = (session?.user as { photo?: string })?.photo ?? "";
  const userName = session?.user?.name ?? "";

  const isStaffRole = Object.keys(ROLE_LABELS).includes(userRole);
  const roleLabel = ROLE_LABELS[userRole] ?? ROLE_LABELS.receptionist;

  // ─── Authentication guard ─────────────────────────────────────────────────

  useEffect(() => {
    if (!mounted) return;

    if (status === "unauthenticated") {
      router.push("/login");
      return;
    }

    if (status === "authenticated" && !isStaffRole) {
      router.push("/");
    }
  }, [mounted, status, router, isStaffRole]);

  // ─── Fetch badge counts ───────────────────────────────────────────────────

  useEffect(() => {
    if (status !== "authenticated" || !userId) return;

    const fetchCounts = async () => {
      try {
        const [bookingsRes, viewingsRes, notifRes, contactsRes] =
          await Promise.all([
            fetch("/api/bookings"),
            fetch("/api/viewing-request"),
            fetch(`/api/notifications?userId=${userId}&unreadOnly=true`),
            fetch("/api/contact?status=unread"),
          ]);

        const bookings = await bookingsRes.json();
        const viewings = await viewingsRes.json();
        const notifs = await notifRes.json();
        const contacts = await contactsRes.json();

        setPendingCounts({
          bookings: bookings.success
            ? bookings.data.filter(
                (b: { status: string }) => b.status === "pending"
              ).length
            : 0,

          viewings: viewings.success
            ? viewings.data.filter(
                (v: { status: string }) => v.status === "pending"
              ).length
            : 0,

          notifications: notifs.success ? notifs.unreadCount : 0,

          contacts: contacts.success ? contacts.messages.length : 0,
        });
      } catch {
        // Keep previous counts if request fails.
      }
    };

    fetchCounts();

    const interval = setInterval(fetchCounts, 60_000);
    return () => clearInterval(interval);
  }, [status, userId]);

  // ─── Badge map ────────────────────────────────────────────────────────────

  const badges: Record<string, number> = {
    "/admin/bookings": pendingCounts.bookings,
    "/admin/viewing-requests": pendingCounts.viewings,
    "/admin/notifications": pendingCounts.notifications,
    "/admin/contacts": pendingCounts.contacts,
  };

  const totalPending =
    pendingCounts.bookings +
    pendingCounts.viewings +
    pendingCounts.notifications +
    pendingCounts.contacts;

  // ─── Loading screen ───────────────────────────────────────────────────────

  if (!mounted || status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1F3A34]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-[#D4BF9B] border-t-transparent rounded-full animate-spin" />
          <p className="text-[#FAF5EC]/70 text-sm">Loading dashboard…</p>
        </div>
      </div>
    );
  }

  if (!isStaffRole) return null;

  // ─── Sidebar ──────────────────────────────────────────────────────────────
  // A plain JSX value, not a component defined inside the component. The old
  // `const SidebarContent = () => ...` was a new component on every render,
  // so React rebuilt the whole sidebar (and reset its scroll position) each
  // time the badge counts refreshed.

  const sidebar = (
    <div className="flex flex-col h-full">

      {/* Logo */}
      <div className="px-6 py-5 border-b border-white/10">
        <p className="font-serif text-2xl leading-none tracking-[-0.01em] text-[#FAF5EC]">
          Jluv Stays
        </p>
        <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#D4BF9B]">
          Dashboard
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
        {NAV_SECTIONS.map(section => {
          const visibleItems = section.items.filter(item =>
            item.allowedRoles.includes(userRole as StaffRole)
          );

          if (visibleItems.length === 0) return null;

          return (
            <div key={section.title}>
              <p className="text-[#D4BF9B]/60 text-[10px] font-semibold uppercase tracking-widest px-3 mb-1.5">
                {section.title}
              </p>

              <div className="space-y-0.5">
                {visibleItems.map(item => {
                  const isActive =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname.startsWith(item.href);

                  const badge = badges[item.href];

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      aria-current={isActive ? "page" : undefined}
                      className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                        isActive
                          ? "bg-[#B5532C] text-white shadow-lg shadow-black/20"
                          : "text-[#FAF5EC]/70 hover:bg-white/10 hover:text-[#FAF5EC]"
                      }`}
                    >
                      <span
                        className={`flex-shrink-0 ${
                          isActive
                            ? "text-white"
                            : "text-[#FAF5EC]/50 group-hover:text-[#FAF5EC]"
                        }`}
                      >
                        {item.icon}
                      </span>

                      <span className="flex-1 truncate">{item.label}</span>

                      {badge != null && badge > 0 && (
                        <span
                          className={`flex-shrink-0 min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-semibold flex items-center justify-center ${
                            isActive
                              ? "bg-white/25 text-white"
                              : "bg-[#B5532C] text-white"
                          }`}
                        >
                          {badge > 99 ? "99+" : badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* User footer */}
      <div className="px-3 py-4 border-t border-white/10">
        <Link
          href="/admin/profile"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/10 transition mb-1"
        >
          {userPhoto ? (
            <Image
              src={userPhoto}
              alt={userName || "Profile"}
              width={32}
              height={32}
              className="w-8 h-8 rounded-full object-cover flex-shrink-0"
            />
          ) : (
            <div className="w-8 h-8 bg-[#D4BF9B] text-[#1F3A34] rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0">
              {userName.charAt(0).toUpperCase() || "?"}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <p className="text-[#FAF5EC] text-sm font-medium truncate">
              {userName}
            </p>
            <p className="text-[#D4BF9B]/70 text-[11px]">{roleLabel}</p>
          </div>
        </Link>

        <button
          onClick={() => signOut({ callbackUrl: "/" })}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#FAF5EC]/60 hover:text-red-300 hover:bg-white/10 transition text-sm"
        >
          <Icon.SignOut />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  // ─── Page ─────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#FAF5EC] flex">

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-[#1F3A34] flex-col fixed top-0 left-0 bottom-0 z-40">
        {sidebar}
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />

          <aside className="relative w-72 bg-[#1F3A34] flex flex-col h-full z-50 shadow-2xl">
            <button
              onClick={() => setSidebarOpen(false)}
              aria-label="Close menu"
              className="absolute top-4 right-4 text-[#FAF5EC]/70 hover:text-white"
            >
              <Icon.Close />
            </button>

            {sidebar}
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 min-w-0 lg:ml-64 flex flex-col min-h-screen">

        {/* Mobile top bar */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#FAF5EC]/95 backdrop-blur border-b border-[#1F3A34]/10 px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="text-[#1F3A34] hover:text-[#B5532C] transition"
          >
            <Icon.Menu />
          </button>

          <span className="font-serif text-xl tracking-[-0.01em] text-[#1F3A34]">
            Jluv Stays
          </span>

          {totalPending > 0 && (
            <span className="ml-auto bg-[#B5532C] text-white text-[10px] font-semibold rounded-full min-w-5 h-5 px-1 flex items-center justify-center">
              {totalPending > 99 ? "99+" : totalPending}
            </span>
          )}
        </header>

        {/* Main content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}