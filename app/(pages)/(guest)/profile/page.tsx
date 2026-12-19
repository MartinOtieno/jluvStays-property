
"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import toast, { Toaster } from "react-hot-toast";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ProfileData {
  name: string;
  email: string;
  phone: string;
  gender: string;
  photo: string;
  role: string;
  createdAt: string;
}

type ProfileTab = "profile" | "password";

// ─── Password helpers ─────────────────────────────────────────────────────────

function getPasswordStrength(password: string) {
  const checks = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /[0-9]/.test(password),
    /[!@#$%^&*(),.?":{}|<>]/.test(password),
  ];

  const score = checks.filter(Boolean).length;

  const labels = ["Too weak", "Too weak", "Weak", "Fair", "Good", "Strong"];

  const colors = [
    "bg-red-500",
    "bg-red-500",
    "bg-orange-500",
    "bg-yellow-500",
    "bg-emerald-500",
    "bg-[#1F3A34]",
  ];

  return {
    score,
    label: password ? labels[score] : "",
    color: colors[score],
    checks,
  };
}

const PASSWORD_RULES = [
  "At least 8 characters",
  "One uppercase letter",
  "One lowercase letter",
  "One number",
  "One special character",
];

const ROLE_LABELS: Record<string, string> = {
  guest: "Guest",
  tenant: "Tenant",
  admin: "Administrator",
  staff: "Staff",
  property_manager: "Property Manager",
  receptionist: "Receptionist",
  caretaker: "Caretaker",
  accountant: "Accountant",
  security: "Security",
  maintenance: "Maintenance",
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function GuestProfilePage() {
  const { data: session, status, update: updateSession } = useSession();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<ProfileData | null>(null);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    gender: "prefer_not_to_say",
  });

  const [photoPreview, setPhotoPreview] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [loadingData, setLoadingData] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const [activeTab, setActiveTab] = useState<ProfileTab>("profile");

  const [pwForm, setPwForm] = useState({
    current: "",
    next: "",
    confirm: "",
  });

  const [showPw, setShowPw] = useState({
    current: false,
    next: false,
    confirm: false,
  });

  // ─── Authentication ────────────────────────────────────────────────────────

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  // ─── Load profile ──────────────────────────────────────────────────────────

  useEffect(() => {
    if (!session) return;

    let cancelled = false;

    const loadProfile = async () => {
      try {
        const response = await fetch("/api/profile");
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to load profile.");
        }

        if (cancelled) return;

        setProfile(data.data);
        setForm({
          name: data.data.name ?? "",
          phone: data.data.phone ?? "",
          gender: data.data.gender ?? "prefer_not_to_say",
        });
        setPhotoPreview(data.data.photo ?? "");
      } catch (error) {
        if (!cancelled) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Failed to load profile."
          );
        }
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    };

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [session]);

  // ─── Photo preview cleanup ─────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      if (photoPreview.startsWith("blob:")) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  // ─── Handle photo selection ────────────────────────────────────────────────

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Photo must be under 5 MB.");
      event.target.value = "";
      return;
    }

    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  // ─── Upload photo to Cloudinary ────────────────────────────────────────────

  const uploadPhoto = async (file: File): Promise<string> => {
    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      throw new Error("Cloudinary upload settings are missing.");
    }

    const data = new FormData();

    data.append("file", file);
    data.append("upload_preset", uploadPreset);
    data.append("folder", "jluvstays/profiles");

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      {
        method: "POST",
        body: data,
      }
    );

    const result = await response.json();

    if (!response.ok || !result.secure_url) {
      throw new Error(result.error?.message || "Photo upload failed.");
    }

    return result.secure_url as string;
  };

  // ─── Save profile ─────────────────────────────────────────────────────────

  const handleSaveProfile = async () => {
    if (!form.name.trim()) {
      toast.error("Full name is required.");
      return;
    }

    setSaving(true);

    try {
      let photoUrl = profile?.photo ?? "";

      if (photoFile) {
        try {
          photoUrl = await uploadPhoto(photoFile);
        } catch {
          toast.error("Photo upload failed. Your other details will still be saved.");
        }
      }

      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          photo: photoUrl,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to update profile.");
      }

      setProfile((previous) =>
        previous
          ? {
              ...previous,
              ...form,
              name: form.name.trim(),
              photo: photoUrl,
            }
          : previous
      );

      setPhotoFile(null);

      await updateSession({
        name: form.name.trim(),
        photo: photoUrl,
      });

      toast.success("Your profile has been updated.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save profile."
      );
    } finally {
      setSaving(false);
    }
  };

  // ─── Change password ───────────────────────────────────────────────────────

  const handleChangePassword = async () => {
    if (!pwForm.current || !pwForm.next || !pwForm.confirm) {
      toast.error("Please complete all password fields.");
      return;
    }

    if (pwForm.next !== pwForm.confirm) {
      toast.error("Your new passwords do not match.");
      return;
    }

    const strength = getPasswordStrength(pwForm.next);

    if (strength.score < 5) {
      toast.error("Your new password does not meet all requirements.");
      return;
    }

    setSavingPw(true);

    try {
      const response = await fetch("/api/profile/password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: pwForm.current,
          newPassword: pwForm.next,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to change password.");
      }

      toast.success("Password changed successfully.");

      setPwForm({
        current: "",
        next: "",
        confirm: "",
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to change password."
      );
    } finally {
      setSavingPw(false);
    }
  };

  // ─── Shared styles ─────────────────────────────────────────────────────────

  const inputClass =
    "w-full rounded-xl border border-[#DCE5E1] bg-white px-4 py-3 text-sm text-[#1F2D2A] placeholder:text-[#89948F] outline-none transition focus:border-[#1F3A34] focus:ring-2 focus:ring-[#1F3A34]/10";

  const labelClass =
    "mb-2 block text-sm font-semibold text-[#1F2D2A]";

  const primaryButton =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1F3A34] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#14241F] disabled:cursor-not-allowed disabled:opacity-60";

  const secondaryButton =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#DCE5E1] bg-white px-5 py-3 text-sm font-semibold text-[#1F3A34] transition hover:bg-[#FAF5EC]";

  const strength = getPasswordStrength(pwForm.next);

  const memberSince = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("en-KE", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "—";

  // ─── Page ───────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#FAF5EC] text-[#1F2D2A]">
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3500,
          style: {
            borderRadius: "12px",
            background: "#1F3A34",
            color: "#FFFFFF",
            fontSize: "14px",
          },
        }}
      />

      <Navbar />

      {status === "loading" || loadingData ? (
        <main className="flex min-h-[65vh] items-center justify-center px-4">
          <div className="flex flex-col items-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#DCE5E1] border-t-[#1F3A34]" />
            <p className="mt-4 text-sm text-[#4A5A55]">
              Loading your account...
            </p>
          </div>
        </main>
      ) : (
        <main className="pb-16">
          {/* Page heading */}
          <section className="border-b border-[#DCE5E1] bg-white">
            <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 lg:px-8">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#B5532C]">
                    Your JluvStays account
                  </p>

                  <h1 className="text-3xl font-semibold tracking-tight text-[#1F3A34] sm:text-4xl">
                    Account settings
                  </h1>

                  <p className="mt-2 max-w-xl text-sm leading-6 text-[#4A5A55]">
                    Manage your personal information and keep your account
                    details up to date.
                  </p>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-[#DCE5E1] bg-[#FAF5EC] p-3">
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1F3A34] text-lg font-semibold text-white">
                    {photoPreview ? (
                      <Image
                        src={photoPreview}
                        alt={form.name || "Profile photo"}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    ) : (
                      form.name.charAt(0).toUpperCase() || "?"
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="max-w-[180px] truncate text-sm font-semibold text-[#1F2D2A]">
                      {profile?.name || "Your account"}
                    </p>
                    <p className="text-xs text-[#4A5A55]">
                      {ROLE_LABELS[profile?.role ?? ""] || profile?.role}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Main content */}
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:px-8">
            {/* Sidebar */}
            <aside className="space-y-5">
              <div className="rounded-2xl border border-[#DCE5E1] bg-white p-5 shadow-sm">
                <div className="flex flex-col items-center text-center">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    aria-label="Change profile photo"
                    className="group relative h-24 w-24 overflow-hidden rounded-full border-4 border-[#F0E6D3] bg-[#1F3A34] text-3xl font-semibold text-white"
                  >
                    {photoPreview ? (
                      <Image
                        src={photoPreview}
                        alt="Profile photo"
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    ) : (
                      form.name.charAt(0).toUpperCase() || "?"
                    )}

                    <span className="absolute inset-0 flex items-center justify-center bg-[#14241F]/65 text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">
                      Change
                    </span>
                  </button>

                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />

                  <h2 className="mt-4 text-base font-semibold text-[#1F2D2A]">
                    {profile?.name || "Your name"}
                  </h2>

                  <p className="mt-1 max-w-full break-all text-xs text-[#4A5A55]">
                    {profile?.email}
                  </p>

                  <span className="mt-3 rounded-full bg-[#F0E6D3] px-3 py-1 text-xs font-semibold text-[#1F3A34]">
                    {ROLE_LABELS[profile?.role ?? ""] || profile?.role}
                  </span>
                </div>

                <div className="mt-5 border-t border-[#DCE5E1] pt-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#4A5A55]">Member since</span>
                    <span className="font-medium text-[#1F2D2A]">
                      {memberSince}
                    </span>
                  </div>
                </div>
              </div>

              <nav
                aria-label="Account settings"
                className="rounded-2xl border border-[#DCE5E1] bg-white p-2 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setActiveTab("profile")}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${
                    activeTab === "profile"
                      ? "bg-[#1F3A34] text-white"
                      : "text-[#3C4A46] hover:bg-[#FAF5EC]"
                  }`}
                >
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.1a7.5 7.5 0 0115 0A17.9 17.9 0 0112 21.75c-2.7 0-5.25-.6-7.5-1.65z"
                    />
                  </svg>
                  Personal information
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("password")}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${
                    activeTab === "password"
                      ? "bg-[#1F3A34] text-white"
                      : "text-[#3C4A46] hover:bg-[#FAF5EC]"
                  }`}
                >
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.5 10.5V6.75a4.5 4.5 0 00-9 0v3.75m-.75 0h10.5A2.25 2.25 0 0119.5 12.75v6A2.25 2.25 0 0117.25 21H6.75a2.25 2.25 0 01-2.25-2.25v-6a2.25 2.25 0 012.25-2.25z"
                    />
                  </svg>
                  Login & security
                </button>
              </nav>

              <div className="rounded-2xl border border-[#E7D9C5] bg-[#F0E6D3] p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1F3A34] text-white">
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                    />
                  </svg>
                </div>

                <h3 className="mt-3 text-sm font-semibold text-[#1F3A34]">
                  Keep your account secure
                </h3>

                <p className="mt-1 text-xs leading-5 text-[#4A5A55]">
                  Use a strong, unique password and keep your contact
                  information up to date.
                </p>
              </div>
            </aside>

            {/* Content panel */}
            <section className="min-w-0">
              {activeTab === "profile" ? (
                <div className="overflow-hidden rounded-2xl border border-[#DCE5E1] bg-white shadow-sm">
                  <div className="border-b border-[#DCE5E1] px-5 py-5 sm:px-7">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B5532C]">
                      Personal details
                    </p>

                    <h2 className="mt-1 text-xl font-semibold text-[#1F3A34] sm:text-2xl">
                      Your information
                    </h2>

                    <p className="mt-1 text-sm text-[#4A5A55]">
                      Update the details associated with your JluvStays
                      account.
                    </p>
                  </div>

                  <div className="space-y-7 p-5 sm:p-7">
                    {/* Profile photo */}
                    <div>
                      <label className="mb-3 block text-sm font-semibold text-[#1F2D2A]">
                        Profile photo
                      </label>

                      <div className="flex flex-col gap-4 rounded-xl border border-dashed border-[#CBBFA8] bg-[#FAF5EC] p-4 sm:flex-row sm:items-center">
                        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1F3A34] text-2xl font-semibold text-white">
                          {photoPreview ? (
                            <Image
                              src={photoPreview}
                              alt="Profile preview"
                              fill
                              sizes="64px"
                              className="object-cover"
                            />
                          ) : (
                            form.name.charAt(0).toUpperCase() || "?"
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#1F2D2A]">
                            {photoFile
                              ? photoFile.name
                              : "Choose a profile photo"}
                          </p>

                          <p className="mt-1 text-xs text-[#4A5A55]">
                            JPG, PNG or WEBP. Maximum file size: 5 MB.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className={secondaryButton}
                        >
                          Browse photo
                        </button>
                      </div>
                    </div>

                    {/* Personal fields */}
                    <div>
                      <h3 className="mb-4 text-sm font-semibold text-[#1F3A34]">
                        Personal information
                      </h3>

                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label htmlFor="profile-name" className={labelClass}>
                            Full name
                          </label>

                          <input
                            id="profile-name"
                            type="text"
                            autoComplete="name"
                            value={form.name}
                            onChange={(event) =>
                              setForm((previous) => ({
                                ...previous,
                                name: event.target.value,
                              }))
                            }
                            placeholder="Enter your full name"
                            className={inputClass}
                          />
                        </div>

                        <div>
                          <label htmlFor="profile-email" className={labelClass}>
                            Email address
                          </label>

                          <input
                            id="profile-email"
                            type="email"
                            value={profile?.email ?? ""}
                            disabled
                            className={`${inputClass} cursor-not-allowed bg-[#F0E6D3] text-[#68736E]`}
                          />

                          <p className="mt-1.5 text-xs text-[#68736E]">
                            Your email address cannot be changed here.
                          </p>
                        </div>

                        <div>
                          <label htmlFor="profile-phone" className={labelClass}>
                            Phone number
                          </label>

                          <input
                            id="profile-phone"
                            type="tel"
                            autoComplete="tel"
                            value={form.phone}
                            onChange={(event) =>
                              setForm((previous) => ({
                                ...previous,
                                phone: event.target.value,
                              }))
                            }
                            placeholder="Enter your phone number"
                            className={inputClass}
                          />
                        </div>

                        <div>
                          <label htmlFor="profile-gender" className={labelClass}>
                            Gender
                          </label>

                          <select
                            id="profile-gender"
                            value={form.gender}
                            onChange={(event) =>
                              setForm((previous) => ({
                                ...previous,
                                gender: event.target.value,
                              }))
                            }
                            className={inputClass}
                          >
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                            <option value="other">Other</option>
                            <option value="prefer_not_to_say">
                              Prefer not to say
                            </option>
                          </select>
                        </div>

                        <div>
                          <label htmlFor="profile-member" className={labelClass}>
                            Member since
                          </label>

                          <input
                            id="profile-member"
                            type="text"
                            value={memberSince}
                            disabled
                            className={`${inputClass} cursor-not-allowed bg-[#F0E6D3] text-[#68736E]`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Save profile */}
                    <div className="flex flex-col-reverse gap-3 border-t border-[#DCE5E1] pt-5 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setForm({
                            name: profile?.name ?? "",
                            phone: profile?.phone ?? "",
                            gender: profile?.gender ?? "prefer_not_to_say",
                          });
                          setPhotoFile(null);
                          setPhotoPreview(profile?.photo ?? "");
                        }}
                        className={secondaryButton}
                      >
                        Discard changes
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveProfile}
                        disabled={saving}
                        className={primaryButton}
                      >
                        {saving ? (
                          <>
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                            Saving...
                          </>
                        ) : (
                          "Save changes"
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-[#DCE5E1] bg-white shadow-sm">
                  <div className="border-b border-[#DCE5E1] px-5 py-5 sm:px-7">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B5532C]">
                      Account security
                    </p>

                    <h2 className="mt-1 text-xl font-semibold text-[#1F3A34] sm:text-2xl">
                      Login & security
                    </h2>

                    <p className="mt-1 text-sm text-[#4A5A55]">
                      Change your password to help protect your account.
                    </p>
                  </div>

                  <div className="space-y-6 p-5 sm:p-7">
                    {/* Security notice */}
                    <div className="flex gap-3 rounded-xl border border-[#DCE5E1] bg-[#FAF5EC] p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1F3A34] text-white">
                        <svg
                          className="h-5 w-5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={1.8}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 15v2m-6 4h12a2 2 0 002-2v-5a2 2 0 00-2-2H6a2 2 0 00-2 2v5a2 2 0 002 2zm10-9V7a4 4 0 00-8 0v3h8z"
                          />
                        </svg>
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-[#1F3A34]">
                          Protect your account
                        </p>
                        <p className="mt-1 text-xs leading-5 text-[#4A5A55]">
                          Choose a password that is difficult to guess and
                          that you do not use on other websites.
                        </p>
                      </div>
                    </div>

                    {/* Current password */}
                    <div>
                      <label htmlFor="pw-current" className={labelClass}>
                        Current password
                      </label>

                      <div className="relative">
                        <input
                          id="pw-current"
                          type={showPw.current ? "text" : "password"}
                          autoComplete="current-password"
                          value={pwForm.current}
                          onChange={(event) =>
                            setPwForm((previous) => ({
                              ...previous,
                              current: event.target.value,
                            }))
                          }
                          placeholder="Enter your current password"
                          className={`${inputClass} pr-12`}
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setShowPw((previous) => ({
                              ...previous,
                              current: !previous.current,
                            }))
                          }
                          aria-label={
                            showPw.current
                              ? "Hide current password"
                              : "Show current password"
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#68736E] transition hover:bg-[#F0E6D3] hover:text-[#1F3A34]"
                        >
                          {showPw.current ? <EyeOpen /> : <EyeOff />}
                        </button>
                      </div>
                    </div>

                    {/* New password */}
                    <div>
                      <label htmlFor="pw-next" className={labelClass}>
                        New password
                      </label>

                      <div className="relative">
                        <input
                          id="pw-next"
                          type={showPw.next ? "text" : "password"}
                          autoComplete="new-password"
                          value={pwForm.next}
                          onChange={(event) =>
                            setPwForm((previous) => ({
                              ...previous,
                              next: event.target.value,
                            }))
                          }
                          placeholder="Create a new password"
                          className={`${inputClass} pr-12`}
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setShowPw((previous) => ({
                              ...previous,
                              next: !previous.next,
                            }))
                          }
                          aria-label={
                            showPw.next
                              ? "Hide new password"
                              : "Show new password"
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#68736E] transition hover:bg-[#F0E6D3] hover:text-[#1F3A34]"
                        >
                          {showPw.next ? <EyeOpen /> : <EyeOff />}
                        </button>
                      </div>

                      {/* Password strength */}
                      {pwForm.next && (
                        <div className="mt-4 rounded-xl border border-[#DCE5E1] bg-[#FAF5EC] p-4">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#4A5A55]">
                              Password strength
                            </p>

                            <span className="text-xs font-semibold text-[#1F3A34]">
                              {strength.label}
                            </span>
                          </div>

                          <div className="mt-3 flex gap-1.5">
                            {[1, 2, 3, 4, 5].map((item) => (
                              <div
                                key={item}
                                className={`h-1.5 flex-1 rounded-full ${
                                  item <= strength.score
                                    ? strength.color
                                    : "bg-[#DCE5E1]"
                                }`}
                              />
                            ))}
                          </div>

                          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {PASSWORD_RULES.map((rule, index) => (
                              <p
                                key={rule}
                                className={`flex items-center gap-2 text-xs ${
                                  strength.checks[index]
                                    ? "font-medium text-[#1F3A34]"
                                    : "text-[#68736E]"
                                }`}
                              >
                                <span className="font-bold">
                                  {strength.checks[index] ? "✓" : "○"}
                                </span>
                                {rule}
                              </p>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Confirm password */}
                    <div>
                      <label htmlFor="pw-confirm" className={labelClass}>
                        Confirm new password
                      </label>

                      <div className="relative">
                        <input
                          id="pw-confirm"
                          type={showPw.confirm ? "text" : "password"}
                          autoComplete="new-password"
                          value={pwForm.confirm}
                          onChange={(event) =>
                            setPwForm((previous) => ({
                              ...previous,
                              confirm: event.target.value,
                            }))
                          }
                          placeholder="Enter your new password again"
                          className={`${inputClass} pr-12 ${
                            pwForm.confirm &&
                            pwForm.confirm !== pwForm.next
                              ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                              : ""
                          }`}
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setShowPw((previous) => ({
                              ...previous,
                              confirm: !previous.confirm,
                            }))
                          }
                          aria-label={
                            showPw.confirm
                              ? "Hide confirmation password"
                              : "Show confirmation password"
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#68736E] transition hover:bg-[#F0E6D3] hover:text-[#1F3A34]"
                        >
                          {showPw.confirm ? <EyeOpen /> : <EyeOff />}
                        </button>
                      </div>

                      {pwForm.confirm &&
                        pwForm.confirm !== pwForm.next && (
                          <p className="mt-2 text-xs font-medium text-red-600">
                            Your passwords do not match.
                          </p>
                        )}

                      {pwForm.confirm &&
                        pwForm.confirm === pwForm.next && (
                          <p className="mt-2 text-xs font-medium text-[#1F3A34]">
                            ✓ Your passwords match.
                          </p>
                        )}
                    </div>

                    {/* Update password */}
                    <div className="flex justify-end border-t border-[#DCE5E1] pt-5">
                      <button
                        type="button"
                        onClick={handleChangePassword}
                        disabled={savingPw}
                        className={primaryButton}
                      >
                        {savingPw ? (
                          <>
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                            Updating...
                          </>
                        ) : (
                          "Update password"
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        </main>
      )}

      <Footer />
    </div>
  );
}

// ─── Password visibility icons ────────────────────────────────────────────────

function EyeOpen() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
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
  );
}

function EyeOff() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
      />
    </svg>
  );
}
