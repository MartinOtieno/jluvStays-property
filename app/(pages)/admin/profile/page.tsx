"use client";

import { useSession } from "next-auth/react";
import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import toast, { Toaster } from "react-hot-toast";

// ─── Icons ────────────────────────────────────────────────────────────────────

const Icons = {
  Save: () => (
    <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  ),

  Camera: () => (
    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  ),

  Eye: () => (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),

  EyeOff: () => (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 11-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ),

  Lock: () => (
    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0110 0v4" />
    </svg>
  ),

  User: () => (
    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20v-1a8 8 0 0116 0v1" />
    </svg>
  ),

  Spinner: () => (
    <svg
      className="animate-spin"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v8H4z"
      />
    </svg>
  ),
};

// ─── Style tokens (shared with the Units admin page) ──────────────────────────

const INPUT_CLASS =
  "w-full px-4 py-2.5 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";

const DISABLED_CLASS =
  "w-full px-4 py-2.5 border border-[#1F3A34]/10 rounded-xl bg-[#FAF5EC] text-sm text-[#1F3A34]/70 cursor-not-allowed";

const LABEL_CLASS = "block text-sm font-medium text-[#1F3A34] mb-1";

const HINT_CLASS = "text-xs text-[#1F3A34]/70 mt-1.5";

const SECTION_TITLE_CLASS =
  "text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5532C] focus-visible:ring-offset-2";

const PRIMARY_BTN = `inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full border border-[#B5532C] bg-[#B5532C] text-white text-sm font-medium shadow-sm transition hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed ${FOCUS}`;

// ─── Role labels ──────────────────────────────────────────────────────────────

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrator",
  property_manager: "Property Manager",
  receptionist: "Receptionist",
  caretaker: "Caretaker",
  accountant: "Accountant",
  security: "Security",
  maintenance: "Maintenance",
  tenant: "Tenant",
  guest: "Guest",
};

// ─── Role colors ──────────────────────────────────────────────────────────────

const ROLE_COLORS: Record<string, string> = {
  admin: "bg-[#1F3A34] text-white",
  property_manager: "bg-[#1F3A34]/10 text-[#1F3A34]",
  receptionist: "bg-[#B5532C]/10 text-[#B5532C]",
  caretaker: "bg-[#D4BF9B]/30 text-[#6B4E16]",
  accountant: "bg-[#F0E6D3] text-[#1F3A34]",
  security: "bg-[#B5532C]/10 text-[#B5532C]",
  maintenance: "bg-[#D4BF9B]/30 text-[#6B4E16]",
  tenant: "bg-[#F0E6D3] text-[#1F3A34]",
  guest: "bg-[#F0E6D3] text-[#1F3A34]",
};

// ─── Password strength ────────────────────────────────────────────────────────

function passwordStrength(pw: string) {
  let score = 0;

  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  const map = [
    {
      label: "",
      color: "bg-[#1F3A34]/15",
    },
    {
      label: "Weak",
      color: "bg-red-500",
    },
    {
      label: "Fair",
      color: "bg-[#D4A24C]",
    },
    {
      label: "Good",
      color: "bg-[#6E9A5B]",
    },
    {
      label: "Strong",
      color: "bg-[#1F3A34]",
    },
  ];

  return {
    score,
    ...map[score],
  };
}

// ─── Password input ───────────────────────────────────────────────────────────

function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`${INPUT_CLASS} pr-11`}
      />

      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className={`absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#1F3A34]/60 hover:text-[#B5532C] transition ${FOCUS}`}
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <Icons.EyeOff /> : <Icons.Eye />}
      </button>
    </div>
  );
}

// ─── Card header band ─────────────────────────────────────────────────────────

function CardHeader({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-center gap-4 bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">
      <div
        aria-hidden="true"
        className="w-10 h-10 rounded-full bg-[#1F3A34] text-[#D4BF9B] flex items-center justify-center flex-shrink-0"
      >
        {icon}
      </div>

      <div>
        <h2 className="font-serif font-normal text-2xl text-[#1F3A34]">
          {title}
        </h2>

        <p className="text-sm text-[#1F3A34]/70 mt-0.5">{subtitle}</p>
      </div>
    </div>
  );
}

// ─── Cloudinary upload ────────────────────────────────────────────────────────

async function uploadToCloudinary(file: File): Promise<string> {
  const formData = new FormData();

  formData.append("file", file);
  formData.append(
    "upload_preset",
    process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? ""
  );
  formData.append("folder", "jluvstays/profiles");

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!res.ok) {
    throw new Error("Photo upload failed");
  }

  return (await res.json()).secure_url as string;
}

// ─── Safe JSON fetch ──────────────────────────────────────────────────────────

async function safeFetch(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  const text = await res.text();

  if (!text) {
    throw new Error("Server returned an empty response.");
  }

  return {
    res,
    data: JSON.parse(text),
  };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const { data: session, update: updateSession } = useSession();

  const user = session?.user as
    | {
        id?: string;
        name?: string;
        email?: string;
        role?: string;
        image?: string;
        phone?: string;
      }
    | undefined;

  // ── Profile state ────────────────────────────────────────────────────────

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("prefer_not_to_say");
  const [email, setEmail] = useState("");

  const [photoPreview, setPhotoPreview] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [profileSaving, setProfileSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // ── Password state ───────────────────────────────────────────────────────

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  // ── Load profile ─────────────────────────────────────────────────────────

  useEffect(() => {
    fetch("/api/profile")
      .then(async (r) => {
        const text = await r.text();

        if (!text) {
          throw new Error("Empty response from server.");
        }

        return JSON.parse(text);
      })
      .then((d) => {
        if (d.success) {
          const p = d.data;

          setName(p.name ?? "");
          setPhone(p.phone ?? "");
          setGender(p.gender ?? "prefer_not_to_say");
          setEmail(p.email ?? "");
          setPhotoPreview(p.photo ?? "");
        } else {
          toast.error(d.message ?? "Failed to load your profile.");
        }
      })
      .catch((e) =>
        toast.error(e.message ?? "Failed to load your profile.")
      )
      .finally(() => setLoadingProfile(false));
  }, []);

  // ── Photo selection ──────────────────────────────────────────────────────

  function handleAvatarChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Profile photo must be under 5 MB.");
      return;
    }

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file.");
      return;
    }

    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  // ── Save profile ─────────────────────────────────────────────────────────

  async function saveProfile() {
    if (!name.trim()) {
      toast.error("Please enter your full name.");
      return;
    }

    setProfileSaving(true);

    let photoUrl = photoPreview;

    try {
      if (photoFile) {
        setPhotoUploading(true);

        try {
          photoUrl = await uploadToCloudinary(photoFile);
          setPhotoFile(null);
        } catch {
          toast.error(
            "Your photo could not be uploaded. Your other profile changes will still be saved."
          );
        } finally {
          setPhotoUploading(false);
        }
      }

      const { data } = await safeFetch("/api/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          gender,
          photo: photoUrl,
        }),
      });

      if (!data.success) {
        throw new Error(data.message ?? "Failed to save profile.");
      }

      setPhotoPreview(photoUrl);

      await updateSession({
        name: name.trim(),
        image: photoUrl,
      });

      toast.success("Your profile has been updated successfully.");
    } catch (e: unknown) {
      toast.error(
        e instanceof Error
          ? e.message
          : "Failed to update your profile."
      );
    } finally {
      setProfileSaving(false);
    }
  }

  // ── Change password ─────────────────────────────────────────────────────

  async function changePassword() {
    if (!currentPw) {
      toast.error("Please enter your current password.");
      return;
    }

    if (newPw.length < 8) {
      toast.error("Your new password must be at least 8 characters.");
      return;
    }

    if (newPw !== confirmPw) {
      toast.error("Your new passwords do not match.");
      return;
    }

    setPwSaving(true);

    try {
      const { data } = await safeFetch("/api/profile/password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: currentPw,
          newPassword: newPw,
        }),
      });

      if (!data.success) {
        throw new Error(
          data.message ?? "Failed to change your password."
        );
      }

      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");

      toast.success(
        "Password changed successfully. A confirmation email has been sent to " +
          email
      );
    } catch (e: unknown) {
      toast.error(
        e instanceof Error
          ? e.message
          : "Failed to change your password."
      );
    } finally {
      setPwSaving(false);
    }
  }

  // ── Derived values ───────────────────────────────────────────────────────

  const strength = passwordStrength(newPw);

  const role = user?.role ?? "guest";

  const initials =
    name
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?";

  if (loadingProfile) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-[#B5532C] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            borderRadius: "12px",
            background: "#1F3A34",
            color: "#FAF5EC",
            fontSize: "14px",
          },
          success: {
            iconTheme: {
              primary: "#D4BF9B",
              secondary: "#1F3A34",
            },
          },
          error: {
            iconTheme: {
              primary: "#ef4444",
              secondary: "#fff",
            },
          },
        }}
      />

      {/* Header */}

      <div className="mb-8">
        <h1 className="font-serif font-normal text-3xl text-[#1F3A34]">
          My Profile
        </h1>

        <p className="text-[#1F3A34]/70 text-sm mt-1">
          Manage your personal information, profile photo, password, and
          account details.
        </p>
      </div>

      {/* ── Personal Information ──────────────────────────────────────────── */}

      <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden mb-6">
        <CardHeader
          icon={<Icons.User />}
          title="Personal Information"
          subtitle="Update the information associated with your account."
        />

        <div className="p-6">
          {/* Profile photo */}

          <div className="mb-8">
            <div className="flex items-center gap-5">
              <div className="relative flex-shrink-0">
                <div
                  className={`w-24 h-24 rounded-full overflow-hidden flex items-center justify-center border-2 border-[#D4BF9B] ${
                    photoPreview ? "" : "bg-[#1F3A34]"
                  }`}
                >
                  {photoPreview ? (
                    <Image
                      src={photoPreview}
                      alt="Profile photo"
                      width={96}
                      height={96}
                      sizes="96px"
                      className="object-cover w-full h-full"
                      unoptimized={photoPreview.startsWith("blob:")}
                    />
                  ) : (
                    <span className="font-serif text-[#D4BF9B] text-3xl">
                      {initials}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className={`absolute -bottom-1 -right-1 w-9 h-9 bg-[#B5532C] hover:opacity-90 text-white rounded-full flex items-center justify-center shadow-md border-2 border-white transition ${FOCUS}`}
                  title="Change profile photo"
                  aria-label="Change profile photo"
                >
                  <Icons.Camera />
                </button>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>

              <div className="min-w-0">
                <p className="font-serif text-2xl text-[#1F3A34] break-words">
                  {name || "Your Name"}
                </p>

                <p className="text-[#1F3A34]/70 text-sm mt-0.5 break-all">
                  {email}
                </p>

                <span
                  className={`inline-block mt-2 px-3 py-1 text-xs font-semibold rounded-full ${
                    ROLE_COLORS[role] ?? ROLE_COLORS.guest
                  }`}
                >
                  {ROLE_LABELS[role] ?? role}
                </span>

                {photoFile && (
                  <p className="text-xs text-[#B5532C] font-medium mt-2">
                    New photo selected. Save your profile to upload it.
                  </p>
                )}
              </div>
            </div>

            <p className={`${HINT_CLASS} mt-4`}>
              Choose a clear profile photo. The image must be less than 5 MB.
            </p>
          </div>

          {/* Fields */}

          <p className={`${SECTION_TITLE_CLASS} mb-4`}>Your details</p>

          <div className="space-y-5">
            {/* Full name */}

            <div>
              <label htmlFor="profile-name" className={LABEL_CLASS}>
                Full Name
              </label>

              <input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                autoComplete="name"
                className={INPUT_CLASS}
              />

              <p className={HINT_CLASS}>
                Enter your name as you would like it to appear throughout the
                platform.
              </p>
            </div>

            {/* Email */}

            <div>
              <label htmlFor="profile-email" className={LABEL_CLASS}>
                Email Address
              </label>

              <input
                id="profile-email"
                value={email}
                disabled
                className={DISABLED_CLASS}
              />

              <p className={HINT_CLASS}>
                Your email identifies your account and cannot be changed here.
                Contact an administrator if you need to update it.
              </p>
            </div>

            {/* Phone */}

            <div>
              <label htmlFor="profile-phone" className={LABEL_CLASS}>
                Phone Number
              </label>

              <input
                id="profile-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+254 7XX XXX XXX"
                autoComplete="tel"
                className={INPUT_CLASS}
              />

              <p className={HINT_CLASS}>
                Add a phone number where you can be reached for important
                account or booking-related communication.
              </p>
            </div>

            {/* Gender */}

            <div>
              <label htmlFor="profile-gender" className={LABEL_CLASS}>
                Gender
              </label>

              <select
                id="profile-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">
                  Prefer not to say
                </option>
              </select>

              <p className={HINT_CLASS}>
                Select the option that best represents your preference.
              </p>
            </div>

            {/* Role */}

            <div>
              <label htmlFor="profile-role" className={LABEL_CLASS}>
                Account Role
              </label>

              <input
                id="profile-role"
                value={ROLE_LABELS[role] ?? role}
                disabled
                className={DISABLED_CLASS}
              />

              <p className={HINT_CLASS}>
                Your role determines which areas of the platform you can
                access. Only an administrator can change your role.
              </p>
            </div>

            {/* Save */}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={saveProfile}
                disabled={profileSaving || photoUploading}
                className={PRIMARY_BTN}
              >
                {profileSaving || photoUploading ? (
                  <Icons.Spinner />
                ) : (
                  <Icons.Save />
                )}

                {photoUploading
                  ? "Uploading Photo..."
                  : profileSaving
                  ? "Saving..."
                  : "Save Profile"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Change Password ───────────────────────────────────────────────── */}

      <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden mb-6">
        <CardHeader
          icon={<Icons.Lock />}
          title="Change Password"
          subtitle="Keep your account secure by regularly using a strong password."
        />

        <div className="p-6 space-y-5">
          {/* Current password */}

          <div>
            <label htmlFor="current-password" className={LABEL_CLASS}>
              Current Password
            </label>

            <PasswordInput
              id="current-password"
              value={currentPw}
              onChange={setCurrentPw}
              placeholder="Enter your current password"
              autoComplete="current-password"
            />
          </div>

          {/* New password */}

          <div>
            <label htmlFor="new-password" className={LABEL_CLASS}>
              New Password
            </label>

            <PasswordInput
              id="new-password"
              value={newPw}
              onChange={setNewPw}
              placeholder="Enter a new password"
              autoComplete="new-password"
            />

            {newPw && (
              <div className="mt-2 space-y-1">
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className={`h-1.5 flex-1 rounded-full transition-all ${
                        i <= strength.score
                          ? strength.color
                          : "bg-[#1F3A34]/15"
                      }`}
                    />
                  ))}
                </div>

                <p className="text-xs text-[#1F3A34]/70" aria-live="polite">
                  {strength.label &&
                    `Password strength: ${strength.label}`}
                </p>
              </div>
            )}
          </div>

          {/* Confirm password */}

          <div>
            <label htmlFor="confirm-password" className={LABEL_CLASS}>
              Confirm New Password
            </label>

            <PasswordInput
              id="confirm-password"
              value={confirmPw}
              onChange={setConfirmPw}
              placeholder="Enter the new password again"
              autoComplete="new-password"
            />

            {confirmPw && newPw !== confirmPw && (
              <p className="text-xs text-red-700 font-medium mt-1.5">
                The passwords do not match.
              </p>
            )}

            {confirmPw && newPw === confirmPw && newPw.length >= 8 && (
              <p className="text-xs text-[#1F3A34] font-medium mt-1.5">
                ✓ Passwords match.
              </p>
            )}
          </div>

          {/* Password requirements */}

          <div className="bg-[#FAF5EC] border border-[#1F3A34]/10 rounded-2xl px-5 py-4">
            <p className={`${SECTION_TITLE_CLASS} mb-2`}>
              Password Requirements
            </p>

            <p className="text-xs text-[#1F3A34]/70 mb-3">
              Use a strong password that includes all of the following:
            </p>

            <div className="space-y-1.5 text-xs">
              {[
                {
                  rule: "At least 8 characters",
                  met: newPw.length >= 8,
                },
                {
                  rule: "At least one uppercase letter",
                  met: /[A-Z]/.test(newPw),
                },
                {
                  rule: "At least one number",
                  met: /[0-9]/.test(newPw),
                },
                {
                  rule: "At least one special character",
                  met: /[^A-Za-z0-9]/.test(newPw),
                },
              ].map(({ rule, met }) => (
                <p
                  key={rule}
                  className={
                    met && newPw
                      ? "text-[#1F3A34] font-semibold"
                      : "text-[#1F3A34]/70"
                  }
                >
                  <span
                    aria-hidden="true"
                    className={`inline-block w-5 ${
                      met && newPw ? "text-[#B5532C]" : ""
                    }`}
                  >
                    {met && newPw ? "✓" : "○"}
                  </span>

                  {rule}
                </p>
              ))}
            </div>
          </div>

          <p className="text-xs text-[#1F3A34]/70">
            After changing your password, a confirmation email will be sent
            to{" "}
            <span className="font-semibold text-[#1F3A34] break-all">
              {email}
            </span>
            .
          </p>

          {/* Change password button */}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={changePassword}
              disabled={pwSaving}
              className={PRIMARY_BTN}
            >
              {pwSaving ? <Icons.Spinner /> : <Icons.Lock />}

              {pwSaving
                ? "Updating Password..."
                : "Change Password"}
            </button>
          </div>
        </div>
      </div>

      {/* ── Session Information ───────────────────────────────────────────── */}

      <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden mb-6">
        <div className="bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">
          <h3 className="font-serif font-normal text-2xl text-[#1F3A34]">
            Session Information
          </h3>

          <p className="text-sm text-[#1F3A34]/70 mt-0.5">
            Basic information associated with your current account session.
          </p>
        </div>

        <dl className="px-6 py-2 text-sm">
          {/* Signed in as */}

          <div className="flex items-center justify-between gap-4 py-4 border-b border-[#1F3A34]/10">
            <dt className="text-[#1F3A34]/70 font-medium">
              Signed in as
            </dt>

            <dd className="font-medium text-[#1F3A34] text-right break-all">
              {email || "—"}
            </dd>
          </div>

          {/* Role */}

          <div className="flex items-center justify-between gap-4 py-4 border-b border-[#1F3A34]/10">
            <dt className="text-[#1F3A34]/70 font-medium">
              Account Role
            </dt>

            <dd>
              <span
                className={`inline-block px-3 py-1 text-xs font-semibold rounded-full ${
                  ROLE_COLORS[role] ?? ROLE_COLORS.guest
                }`}
              >
                {ROLE_LABELS[role] ?? role}
              </span>
            </dd>
          </div>

          {/* User ID */}

          <div className="flex items-center justify-between gap-4 py-4">
            <dt className="text-[#1F3A34]/70 font-medium">
              User ID
            </dt>

            <dd className="font-mono text-xs text-[#1F3A34] break-all text-right">
              {user?.id ?? "—"}
            </dd>
          </div>
        </dl>
      </div>

      {/* ── Security note ─────────────────────────────────────────────────── */}

      <div className="rounded-2xl border border-[#B5532C]/25 bg-[#B5532C]/5 px-6 py-5">
        <p className={SECTION_TITLE_CLASS}>
          Keep your account secure
        </p>

        <p className="text-sm text-[#1F3A34] mt-2 leading-6">
          Never share your password with anyone. If you believe someone has
          accessed your account without permission, change your password
          immediately and contact an administrator.
        </p>
      </div>
    </div>
  );
}