"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import toast, { Toaster } from "react-hot-toast";
import { useState } from "react";
import Image from "next/image";

// Site palette: green #1F3A34, terracotta #B5532C, cream #FAF5EC, beige #F0E6D3, gold #D4BF9B

const SERIF = {
  fontFamily: "var(--font-fraunces), Fraunces, Georgia, serif",
  fontWeight: 400,
  letterSpacing: "-0.01em",
} as const;

function getRoleRedirect(role: string): string {
  if (role === "admin") return "/admin";
  if (role === "staff") return "/staff";
  return "/";
}

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const form     = e.currentTarget;
    const email    = (form.elements.namedItem("email")    as HTMLInputElement).value.trim();
    const password = (form.elements.namedItem("password") as HTMLInputElement).value.trim();

    if (!email || !password) {
      toast.error("Please enter both email and password.");
      return;
    }

    setLoading(true);

    try {
      const res = await signIn("credentials", {
        redirect: false,
        email,
        password,
      });

      if (!res) {
        toast.error("Auth service unavailable. Check NEXTAUTH_SECRET in .env.local.");
        return;
      }

      if (res.error) {
        const code = res.error;
        if      (code === "USER_NOT_FOUND")       toast.error("No account found with that email.");
        else if (code === "INVALID_PASSWORD")      toast.error("Incorrect password. Try again.");
        else if (code === "MISSING_CREDENTIALS")   toast.error("Email and password are required.");
        else if (code === "DB_CONNECTION_FAILED")  toast.error("Database unavailable. Try again shortly.");
        else                                       toast.error("Invalid email or password.");
        return;
      }

      toast.success("Welcome back! Loading…");

      const session = await fetch("/api/auth/session").then(r => r.json());
      const role    = session?.user?.role ?? "";

      setTimeout(() => router.push(getRoleRedirect(role)), 1200);

    } catch (err) {
      console.error("Login error:", err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const inputCls =
    "w-full px-4 py-3 bg-white border border-[#D4BF9B] text-[#1F3A34] placeholder-[#1F3A34]/40 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#B5532C]/30 focus:border-[#B5532C] hover:border-[#B5532C]/60 transition text-sm";
  const labelCls = "block text-sm font-medium text-[#1F3A34] mb-1.5";

  return (
    <>
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            borderRadius: "999px",
            background: "#1F3A34",
            color: "#FAF5EC",
            fontSize: "14px",
            padding: "12px 20px",
          },
          success: { iconTheme: { primary: "#D4BF9B", secondary: "#1F3A34" } },
          error:   { iconTheme: { primary: "#ef4444", secondary: "#fff" } },
        }}
      />

      <div className="min-h-screen bg-[#F0E6D3] flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <div className="bg-[#FAF5EC] border border-[#D4BF9B]/70 rounded-2xl p-8 shadow-xl">

      {/* LOGO */}
      <div className="flex justify-center mb-6">
        <Link href="/" className="flex items-center gap-2">
        <Image
          src="/rhodes/jluv-stays-wreath-logo.svg"
          alt="Jluv Stays"
          width={160}
          height={70}
          priority
          className="h-12 w-auto object-contain"
        />

        <p className="font-serif text-xl font-bold tracking-tight text-[#1F3A34]">
          Jluv <span className="font-normal italic">Stays</span>
        </p>
      </Link>
      </div>

            {/* HEADER */}
            <div className="text-center mb-8">
              <h1 className="text-3xl text-[#1F3A34]" style={SERIF}>Welcome back</h1>
              <p className="text-[#1F3A34] text-sm mt-2">Sign in to manage your room bookings</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>

              {/* EMAIL */}
              <div>
                <label htmlFor="email" className={labelCls}>
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  className={inputCls}
                />
              </div>

              {/* PASSWORD */}
              <div>
                <label htmlFor="password" className={labelCls}>
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className={`${inputCls} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1F3A34]/50 hover:text-[#1F3A34] transition p-1"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      // Password visible → plain eye (click to hide)
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    ) : (
                      // Password hidden → crossed-out eye (click to reveal)
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* FORGOT */}
              <div className="flex justify-end -mt-1">
                <Link href="/forgot-password" className="text-xs font-semibold text-[#B5532C] hover:text-[#9A4524] hover:underline transition">
                  Forgot password?
                </Link>
              </div>

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-[#B5532C] hover:bg-[#9A4524] text-[#FAF5EC] font-semibold rounded-full transition-all duration-150 shadow-sm hover:shadow-md disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
              >
                {loading ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Signing in…
                  </>
                ) : "Sign in"}
              </button>
            </form>

            {/* DIVIDER */}
            <div className="flex items-center gap-3 my-6">
              <div className="flex-1 h-px bg-[#D4BF9B]/60" />
              <span className="text-xs text-[#1F3A34]/50">New here?</span>
              <div className="flex-1 h-px bg-[#D4BF9B]/60" />
            </div>

            <Link
              href="/register"
              className="block w-full py-3 text-center border border-[#1F3A34]/30 hover:border-[#1F3A34]/50 hover:bg-[#F0E6D3] text-[#1F3A34] text-sm font-semibold rounded-full transition-all duration-150"
            >
              Create an account
            </Link>
          </div>

          <div className="text-center mt-6">
            <Link href="/" className="text-xs font-semibold text-[#B5532C] hover:text-[#9A4524] hover:underline transition">
              Back Home
            </Link>
          </div>

          <p className="text-center text-xs text-[#1F3A34]/50 mt-3">
            © {new Date().getFullYear()} JluvStays. All rights reserved.
          </p>
        </div>
      </div>
    </>
  );
}