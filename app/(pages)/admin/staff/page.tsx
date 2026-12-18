"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface StaffUser {
  _id: string;
  name: string;
  email: string;
  photo?: string;
}

interface StaffMember {
  _id: string;
  user: StaffUser;
  employeeNumber: string;
  position: string;
  department: string;
  hireDate?: string;
  salary?: number | string;
  isActive: boolean;
  order?: number;
}

interface UserOption {
  _id: string;
  name: string;
  email: string;
}

type ModalMode = "add" | "edit" | null;

interface StaffForm {
  userId: string;
  employeeNumber: string;
  position: string;
  department: string;
  hireDate: string;
  salary: string;
  order: string;
  isActive: boolean;
}

const EMPTY_FORM: StaffForm = {
  userId: "",
  employeeNumber: "",
  position: "",
  department: "",
  hireDate: "",
  salary: "",
  order: "0",
  isActive: true,
};

const COMMON_POSITIONS = [
  "Property Manager",
  "Receptionist",
  "Caretaker",
  "Accountant",
  "Security",
  "Maintenance",
];


// ─────────────────────────────────────────────────────────────────────────────
// Style tokens (shared with the Units admin page)
// ─────────────────────────────────────────────────────────────────────────────

const INPUT_CLASS =
  "w-full px-4 py-2.5 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";

const LABEL_CLASS = "block text-sm font-medium text-[#1F3A34] mb-1";

const SECTION_TITLE_CLASS =
  "text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]";

const TH_CLASS =
  "px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[#D4BF9B] border-r border-white/15 last:border-r-0";

const TD_CLASS = "px-5 py-4 border-r border-[#1F3A34]/15 last:border-r-0";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5532C] focus-visible:ring-offset-2";

const PILL_BTN = `inline-flex items-center justify-center h-8 px-3 rounded-full border text-xs font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;

const POSITION_PALETTE = [
  "bg-[#1F3A34]/10 text-[#1F3A34]",
  "bg-[#B5532C]/10 text-[#B5532C]",
  "bg-[#D4BF9B]/30 text-[#6B4E16]",
  "bg-[#F0E6D3] text-[#1F3A34]",
  "bg-[#1F3A34]/5 text-[#1F3A34]/80",
];

function positionColor(position: string): string {
  if (!position) {
    return "bg-[#1F3A34]/5 text-[#1F3A34]/70";
  }

  const sum = position
    .split("")
    .reduce(
      (acc, character) =>
        acc + character.charCodeAt(0),
      0
    );

  return POSITION_PALETTE[
    sum % POSITION_PALETTE.length
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// Icons
// ─────────────────────────────────────────────────────────────────────────────

const Icons = {
  Plus: () => (
    <svg
      width="16"
      height="16"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2.5}
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),

  Edit: () => (
    <svg
      width="14"
      height="14"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),

  Trash: () => (
    <svg
      width="14"
      height="14"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
      <path d="M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
    </svg>
  ),

  Ban: () => (
    <svg
      width="14"
      height="14"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <circle cx="12" cy="12" r="10" />
      <line
        x1="4.93"
        y1="4.93"
        x2="19.07"
        y2="19.07"
      />
    </svg>
  ),

  Check: () => (
    <svg
      width="14"
      height="14"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2.5}
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  ),

  Close: () => (
    <svg
      width="18"
      height="18"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  ),

  Search: () => (
    <svg
      width="16"
      height="16"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <circle cx="11" cy="11" r="8" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  ),

  Staff: () => (
    <svg
      width="20"
      height="20"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20v-1a6 6 0 016-6h4a6 6 0 016 6v1" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  ),

  Key: () => (
    <svg
      width="14"
      height="14"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
    </svg>
  ),

  ChevronDown: () => (
    <svg
      width="14"
      height="14"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  ),

  Building: () => (
    <svg
      width="14"
      height="14"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path d="M3 21h18M6 21V4a1 1 0 011-1h10a1 1 0 011 1v17M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2" />
    </svg>
  ),
};

// ─────────────────────────────────────────────────────────────────────────────
// Avatar
// ─────────────────────────────────────────────────────────────────────────────

function Avatar({
  name,
  photo,
  size = 40,
}: {
  name: string;
  photo?: string;
  size?: number;
}) {
  const safeName = name?.trim() || "?";

  const initials =
    safeName === "?"
      ? "?"
      : safeName
          .split(" ")
          .filter(Boolean)
          .map((word) => word[0])
          .slice(0, 2)
          .join("")
          .toUpperCase();

  const colors = [
    "bg-[#1F3A34]",
    "bg-[#B5532C]",
    "bg-[#6B4E16]",
    "bg-[#2F5248]",
    "bg-[#8F4020]",
    "bg-[#4A3B1E]",
  ];

  const color =
    colors[
      (safeName.charCodeAt(0) || 0) %
        colors.length
    ];

  const hasPhoto =
    photo &&
    photo.trim() !== "" &&
    photo !== "/avatar.png";

  if (hasPhoto) {
    return (
      <Image
        src={photo}
        alt={safeName}
        width={size}
        height={size}
        className="rounded-full object-cover flex-shrink-0 ring-2 ring-white shadow-sm"
        style={{
          width: size,
          height: size,
        }}
        sizes={`${size}px`}
      />
    );
  }

  return (
    <div
      className={`${color} rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0 ring-2 ring-white shadow-sm`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
      }}
    >
      {initials}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Staff Modal
// ─────────────────────────────────────────────────────────────────────────────

function StaffModal({
  mode,
  member,
  users,
  onClose,
  onSave,
}: {
  mode: ModalMode;
  member: StaffMember | null;
  users: UserOption[];
  onClose: () => void;
  onSave: () => void;
}) {
  const isEdit = mode === "edit";

  const [form, setForm] =
    useState<StaffForm>(
      isEdit && member
        ? {
            userId:
              member.user?._id ?? "",
            employeeNumber:
              member.employeeNumber ?? "",
            position:
              member.position ?? "",
            department:
              member.department ?? "",
            hireDate:
              member.hireDate ?? "",
            salary:
              member.salary != null
                ? String(member.salary)
                : "",
            order:
              member.order != null
                ? String(member.order)
                : "0",
            isActive:
              member.isActive,
          }
        : EMPTY_FORM
    );

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const firstRef =
    useRef<HTMLSelectElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  function setField<K extends keyof StaffForm>(
    field: K,
    value: StaffForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  const handleChange =
    (
      field: keyof Pick<
        StaffForm,
        | "userId"
        | "employeeNumber"
        | "position"
        | "department"
        | "hireDate"
        | "salary"
        | "order"
      >
    ) =>
    (
      event: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement
      >
    ) => {
      setField(
        field,
        event.target.value as StaffForm[typeof field]
      );
    };

  async function handleSubmit() {
    if (
      !form.userId ||
      !form.employeeNumber ||
      !form.position.trim()
    ) {
      setError(
        "User, employee number and position are required."
      );
      return;
    }

    setSaving(true);
    setError("");

    try {
      const url = isEdit
        ? `/api/staff/${member!._id}`
        : "/api/staff";

      const method = isEdit
        ? "PUT"
        : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type":
            "application/json",
        },
        body: JSON.stringify({
          ...form,
          position:
            form.position.trim(),
          salary: form.salary
            ? Number(form.salary)
            : undefined,
          order: Number(form.order),
        }),
      });

      if (!response.ok) {
        const data =
          await response.json();

        throw new Error(
          data.message ??
            "Something went wrong"
        );
      }

      onSave();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Failed to save"
      );
    } finally {
      setSaving(false);
    }
  }

  const Label = ({
    children,
    htmlFor,
    required,
  }: {
    children: React.ReactNode;
    htmlFor: string;
    required?: boolean;
  }) => (
    <label htmlFor={htmlFor} className={LABEL_CLASS}>
      {children}
      {required && <span className="text-red-600"> *</span>}
    </label>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F3A34]/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden border border-[#1F3A34]/10">
        <div className="flex items-start justify-between gap-4 bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">
          <div>
            <h2
              id="staff-modal-title"
              className="font-serif font-normal text-2xl text-[#1F3A34]"
            >
              {isEdit ? "Edit Staff Member" : "Add a Staff Member"}
            </h2>

            <p className="text-[#1F3A34]/70 text-sm mt-1">
              {isEdit
                ? "Update the staff member's details."
                : "Add a new member to your team."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`w-9 h-9 rounded-full hover:bg-[#1F3A34]/10 flex items-center justify-center transition text-[#1F3A34] ${FOCUS}`}
          >
            <Icons.Close />
          </button>
        </div>

        <div className="px-6 py-6 space-y-8 overflow-y-auto">
          {error && (
            <p
              role="alert"
              className="text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl"
            >
              {error}
            </p>
          )}

          <section>
            <h3 className={`${SECTION_TITLE_CLASS} mb-4`}>Account</h3>

            <Label htmlFor="staff-user" required>
              Assign to user
            </Label>

            <div className="relative">
              <select
                id="staff-user"
                ref={firstRef}
                value={form.userId}
                onChange={handleChange("userId")}
                disabled={isEdit}
                className={`${INPUT_CLASS} appearance-none pr-10 disabled:bg-[#F0E6D3]/50`}
              >
                <option value="">Select a user…</option>

                {users.map((user) => (
                  <option key={user._id} value={user._id}>
                    {user.name} — {user.email}
                  </option>
                ))}
              </select>

              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#1F3A34]/60 pointer-events-none">
                <Icons.ChevronDown />
              </span>
            </div>

            {isEdit && (
              <p className="text-xs text-[#1F3A34]/70 mt-1">
                User cannot be changed when editing.
              </p>
            )}
          </section>

          <section>
            <h3 className={`${SECTION_TITLE_CLASS} mb-4`}>Job details</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <Label htmlFor="staff-number" required>
                  Employee number
                </Label>
                <input
                  id="staff-number"
                  value={form.employeeNumber}
                  onChange={handleChange("employeeNumber")}
                  placeholder="EMP-001"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <Label htmlFor="staff-position" required>
                  Position / job title
                </Label>
                <input
                  id="staff-position"
                  value={form.position}
                  onChange={handleChange("position")}
                  placeholder="e.g. Property Manager"
                  list="position-suggestions"
                  className={INPUT_CLASS}
                />

                <datalist id="position-suggestions">
                  {COMMON_POSITIONS.map((position) => (
                    <option key={position} value={position} />
                  ))}
                </datalist>
              </div>

              <div>
                <Label htmlFor="staff-department">Department</Label>
                <input
                  id="staff-department"
                  value={form.department}
                  onChange={handleChange("department")}
                  placeholder="e.g. Operations"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <Label htmlFor="staff-hire">Hire date</Label>
                <input
                  id="staff-hire"
                  type="date"
                  value={form.hireDate}
                  onChange={handleChange("hireDate")}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <Label htmlFor="staff-salary">Monthly salary (Ksh)</Label>
                <input
                  id="staff-salary"
                  type="number"
                  value={form.salary}
                  onChange={handleChange("salary")}
                  placeholder="e.g. 45000"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <Label htmlFor="staff-order">Display order</Label>
                <input
                  id="staff-order"
                  type="number"
                  value={form.order}
                  onChange={handleChange("order")}
                  placeholder="0"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </section>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#1F3A34]/10 bg-white">
          <button
            type="button"
            onClick={onClose}
            className={`px-6 py-2.5 border border-[#1F3A34]/20 text-[#1F3A34] hover:bg-[#F0E6D3]/60 text-sm font-medium rounded-full transition ${FOCUS}`}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className={`px-6 py-2.5 bg-[#B5532C] hover:opacity-90 disabled:opacity-50 text-white text-sm font-medium rounded-full transition flex items-center gap-2 ${FOCUS}`}
          >
            {saving ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Saving...
              </>
            ) : isEdit ? (
              "Save Changes"
            ) : (
              "Add Staff Member"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Reset Password Modal
// ─────────────────────────────────────────────────────────────────────────────

function ResetPasswordModal({
  member,
  onClose,
  onSave,
}: {
  member: StaffMember;
  onClose: () => void;
  onSave: () => void;
}) {
  const [password, setPassword] =
    useState("");

  const [confirm, setConfirm] =
    useState("");

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  async function handleReset() {
    if (!password) {
      setError(
        "Enter a new password."
      );
      return;
    }

    if (password.length < 6) {
      setError(
        "Password must be at least 6 characters."
      );
      return;
    }

    if (password !== confirm) {
      setError(
        "Passwords do not match."
      );
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/staff/${member._id}/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            password,
          }),
        }
      );

      if (!response.ok) {
        const data =
          await response
            .json()
            .catch(() => ({}));

        throw new Error(
          (
            data as {
              message?: string;
            }
          ).message ??
            "Reset failed"
        );
      }

      onSave();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Failed to reset password"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F3A34]/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-[#1F3A34]/10">
        <div className="flex items-start justify-between gap-4 bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">
          <div>
            <h2
              id="reset-title"
              className="font-serif font-normal text-2xl text-[#1F3A34]"
            >
              Reset Password
            </h2>
            <p className="text-[#1F3A34]/70 text-sm mt-1">
              Set a new password for this account.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`w-9 h-9 rounded-full hover:bg-[#1F3A34]/10 flex items-center justify-center transition text-[#1F3A34] ${FOCUS}`}
          >
            <Icons.Close />
          </button>
        </div>

        <div className="px-6 py-6 space-y-5">
          <div className="flex items-center gap-3 p-3 bg-[#FAF5EC] border border-[#1F3A34]/10 rounded-2xl">
            <Avatar
              name={member.user.name}
              photo={member.user.photo}
              size={40}
            />

            <div className="min-w-0">
              <p className="text-sm font-medium text-[#1F3A34] truncate">
                {member.user.name}
              </p>

              <p className="text-xs text-[#1F3A34]/70 truncate">
                {member.user.email}
              </p>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-xl"
            >
              {error}
            </p>
          )}

          <div>
            <label htmlFor="reset-password" className={LABEL_CLASS}>
              New password
            </label>

            <input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Min. 6 characters"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="reset-confirm" className={LABEL_CLASS}>
              Confirm password
            </label>

            <input
              id="reset-confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="Re-enter password"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="flex gap-3 px-6 py-4 border-t border-[#1F3A34]/10">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 px-4 py-2.5 border border-[#1F3A34]/20 text-[#1F3A34] hover:bg-[#F0E6D3]/60 text-sm font-medium rounded-full transition ${FOCUS}`}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className={`flex-1 px-4 py-2.5 bg-[#B5532C] hover:opacity-90 disabled:opacity-50 text-white text-sm font-medium rounded-full transition ${FOCUS}`}
          >
            {saving ? "Resetting..." : "Reset Password"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Delete Confirmation
// ─────────────────────────────────────────────────────────────────────────────

function DeleteConfirm({
  member,
  onClose,
  onConfirm,
}: {
  member: StaffMember;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [deleting, setDeleting] =
    useState(false);

  async function handleDelete() {
    setDeleting(true);
    await onConfirm();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="remove-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F3A34]/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center border border-[#1F3A34]/10">
        <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600">
          <Icons.Trash />
        </div>

        <h3
          id="remove-title"
          className="font-serif text-xl text-[#1F3A34] mb-1"
        >
          Remove staff member?
        </h3>

        <p className="text-[#1F3A34]/70 text-sm mb-6">
          <span className="font-semibold text-[#1F3A34]">
            {member.user.name}
          </span>{" "}
          will be removed from staff. Their user account will not be deleted.
        </p>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 px-4 py-2.5 text-sm font-medium border border-[#1F3A34]/20 rounded-full text-[#1F3A34] hover:bg-[#F0E6D3]/60 transition ${FOCUS}`}
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className={`flex-1 px-4 py-2.5 text-sm font-medium bg-red-600 text-white rounded-full hover:bg-red-700 transition disabled:opacity-50 ${FOCUS}`}
          >
            {deleting ? "Removing..." : "Remove"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function StaffPage() {
  const [staff, setStaff] =
    useState<StaffMember[]>([]);

  const [users, setUsers] =
    useState<UserOption[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [search, setSearch] =
    useState("");

  const [posFilter, setPosFilter] =
    useState("all");

  const [statusFilter, setStatusFilter] =
    useState("all");

  const [modalMode, setModalMode] =
    useState<ModalMode>(null);

  const [selectedMember, setSelectedMember] =
    useState<StaffMember | null>(null);

  const [deleteTarget, setDeleteTarget] =
    useState<StaffMember | null>(null);

  const [resetTarget, setResetTarget] =
    useState<StaffMember | null>(null);

  const [toast, setToast] =
    useState("");

  const showToast = (message: string) => {
    setToast(message);

    setTimeout(() => {
      setToast("");
    }, 3000);
  };

  const loadAll = useCallback(
    async () => {
      setLoading(true);

      try {
        const [staffResponse, usersResponse] =
          await Promise.all([
            fetch("/api/staff"),
            fetch("/api/users"),
          ]);

        if (
          !staffResponse.ok ||
          !usersResponse.ok
        ) {
          throw new Error(
            "Failed to fetch data"
          );
        }

        const staffData =
          await staffResponse.json();

        const usersData =
          await usersResponse.json();

        setStaff(
          staffData.data ?? []
        );

        setUsers(
          usersData.data ?? []
        );
      } catch (error) {
        console.error(
          "Failed to load staff data:",
          error
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function toggleActive(
    member: StaffMember
  ) {
    try {
      const response = await fetch(
        `/api/staff/${member._id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            isActive:
              !member.isActive,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          "Toggle failed"
        );
      }

      showToast(
        `${member.user.name} ${
          !member.isActive
            ? "activated"
            : "deactivated"
        }.`
      );

      loadAll();
    } catch (error) {
      console.error(
        "toggleActive error:",
        error
      );

      showToast(
        "Failed to update status."
      );
    }
  }

  async function deleteMember(
    id: string
  ) {
    try {
      const response = await fetch(
        `/api/staff/${id}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error(
          "Delete failed"
        );
      }

      setDeleteTarget(null);

      showToast(
        "Staff member removed."
      );

      loadAll();
    } catch (error) {
      console.error(
        "deleteMember error:",
        error
      );

      setDeleteTarget(null);

      showToast(
        "Failed to remove staff member."
      );
    }
  }

  const positionOptions =
    Array.from(
      new Set(
        staff
          .map(
            (member) =>
              member.position
          )
          .filter(Boolean)
      )
    ).sort((a, b) =>
      a.localeCompare(b)
    );

  const filtered = staff.filter(
    (member) => {
      if (!member.user) {
        return false;
      }

      const query =
        search.toLowerCase();

      const matchSearch =
        !query ||
        member.user.name
          ?.toLowerCase()
          .includes(query) ||
        member.user.email
          ?.toLowerCase()
          .includes(query) ||
        member.employeeNumber
          ?.toLowerCase()
          .includes(query) ||
        member.department
          ?.toLowerCase()
          .includes(query) ||
        member.position
          ?.toLowerCase()
          .includes(query);

      const matchPosition =
        posFilter === "all" ||
        member.position ===
          posFilter;

      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "active"
          ? member.isActive
          : !member.isActive);

      return (
        matchSearch &&
        matchPosition &&
        matchStatus
      );
    }
  );

  const stats = {
    total: staff.length,

    active: staff.filter(
      (member) =>
        member.isActive
    ).length,

    inactive: staff.filter(
      (member) =>
        !member.isActive
    ).length,
  };

  function formatSalary(
    salary?: number | string
  ) {
    if (
      salary === undefined ||
      salary === null ||
      salary === ""
    ) {
      return "—";
    }

    return `Ksh ${Number(
      salary
    ).toLocaleString("en-KE")}`;
  }

  function formatDate(
    date?: string
  ) {
    if (!date) {
      return "—";
    }

    const parsed =
      new Date(date);

    if (
      Number.isNaN(
        parsed.getTime()
      )
    ) {
      return "—";
    }

    return parsed.toLocaleDateString(
      "en-US",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
      }
    );
  }

  const hasFilters =
    search !== "" || posFilter !== "all" || statusFilter !== "all";

  const openAdd = () => {
    setSelectedMember(null);
    setModalMode("add");
  };

  return (
    <div>
      {/* TOAST */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-[60] bg-[#1F3A34] text-white text-sm px-5 py-3 rounded-xl shadow-xl"
        >
          {toast}
        </div>
      )}

      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif font-normal text-3xl text-[#1F3A34]">
            Staff
          </h1>

          <p className="text-[#1F3A34]/70 text-sm mt-1">
            Manage your team members, roles and account access.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className={`px-5 py-2.5 bg-[#B5532C] hover:opacity-90 text-white text-sm font-medium rounded-full transition shadow-sm ${FOCUS}`}
        >
          + Add Staff Member
        </button>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-8">
        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-3 sm:p-5 min-w-0">
          <p className="text-[11px] sm:text-xs text-[#1F3A34]/70 uppercase tracking-wide sm:tracking-wider truncate">
            Total Staff
          </p>
          <p className="text-2xl font-semibold text-[#1F3A34] mt-2 tabular-nums">
            {stats.total}
          </p>
        </div>

        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-3 sm:p-5 min-w-0">
          <p className="text-[11px] sm:text-xs text-[#1F3A34]/70 uppercase tracking-wide sm:tracking-wider truncate">
            Active
          </p>
          <p className="text-2xl font-semibold text-[#1F3A34] mt-2 tabular-nums">
            {stats.active}
          </p>
        </div>

        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-3 sm:p-5 min-w-0">
          <p className="text-[11px] sm:text-xs text-[#1F3A34]/70 uppercase tracking-wide sm:tracking-wider truncate">
            Inactive
          </p>
          <p className="text-2xl font-semibold text-[#6B4E16] mt-2 tabular-nums">
            {stats.inactive}
          </p>
        </div>
      </div>

      {/* FILTERS */}
      <div className="bg-white rounded-2xl border border-[#1F3A34]/10 p-5 mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <span
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1F3A34]/50"
              aria-hidden="true"
            >
              <Icons.Search />
            </span>

            <input
              aria-label="Search staff"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, email, employee number, position or department..."
              className={`${INPUT_CLASS} pl-10`}
            />
          </div>

          <div className="flex gap-2 flex-wrap">
            <div className="relative">
              <select
                aria-label="Filter by position"
                value={posFilter}
                onChange={(event) => setPosFilter(event.target.value)}
                className={`${INPUT_CLASS} appearance-none pr-10 w-auto`}
              >
                <option value="all">All positions</option>

                {positionOptions.map((position) => (
                  <option key={position} value={position}>
                    {position}
                  </option>
                ))}
              </select>

              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#1F3A34]/60 pointer-events-none">
                <Icons.ChevronDown />
              </span>
            </div>

            <div className="relative">
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={`${INPUT_CLASS} appearance-none pr-10 w-auto`}
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>

              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#1F3A34]/60 pointer-events-none">
                <Icons.ChevronDown />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* STAFF TABLE */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="font-serif text-xl text-[#1F3A34]">All Staff</h2>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setPosFilter("all");
              setStatusFilter("all");
            }}
            className={`text-xs font-medium text-[#B5532C] hover:underline rounded ${FOCUS}`}
          >
            Clear filters
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="bg-white border border-[#1F3A34]/10 rounded-2xl p-4 animate-pulse flex gap-4"
            >
              <div className="w-12 h-12 bg-[#1F3A34]/10 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-[#1F3A34]/10 rounded w-1/3" />
                <div className="h-4 bg-[#1F3A34]/10 rounded w-1/4" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-[#1F3A34]/10 px-6">
          <h2 className="font-serif text-2xl text-[#1F3A34] mb-2">
            No staff found
          </h2>

          <p className="text-[#1F3A34]/70 text-sm">
            {staff.length === 0
              ? "Add your first team member to get started."
              : "Try adjusting your search or filters."}
          </p>

          {staff.length === 0 && (
            <button
              type="button"
              onClick={openAdd}
              className={`mt-6 px-5 py-2.5 bg-[#B5532C] hover:opacity-90 text-white text-sm font-medium rounded-full transition ${FOCUS}`}
            >
              + Add Staff Member
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px] border-collapse text-left">
              <thead>
                <tr className="bg-[#1F3A34]">
                  {[
                    "Staff Member",
                    "Position",
                    "Department",
                    "Hire Date",
                    "Salary",
                    "Status",
                    "Actions",
                  ].map((heading) => (
                    <th key={heading} scope="col" className={TH_CLASS}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filtered.map((member) => (
                  <tr
                    key={member._id}
                    className="border-b border-[#1F3A34]/15 last:border-b-0 hover:bg-[#FAF5EC] transition"
                  >
                    <td className={TD_CLASS}>
                      <div className="flex items-center gap-3 min-w-[240px]">
                        <Avatar
                          name={member.user?.name ?? "?"}
                          photo={member.user?.photo}
                          size={44}
                        />

                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1F3A34] truncate max-w-[190px]">
                            {member.user?.name}
                          </p>

                          <p className="text-xs text-[#1F3A34]/70 truncate max-w-[210px] mt-0.5">
                            {member.user?.email}
                          </p>

                          {member.employeeNumber && (
                            <p className="text-xs text-[#1F3A34]/60 mt-0.5">
                              {member.employeeNumber}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className={TD_CLASS}>
                      <span
                        className={`px-2.5 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${positionColor(
                          member.position
                        )}`}
                      >
                        {member.position || "—"}
                      </span>
                    </td>

                    <td
                      className={`${TD_CLASS} text-sm text-[#1F3A34] whitespace-nowrap`}
                    >
                      {member.department || "—"}
                    </td>

                    <td
                      className={`${TD_CLASS} text-sm text-[#1F3A34] whitespace-nowrap`}
                    >
                      {formatDate(member.hireDate)}
                    </td>

                    <td
                      className={`${TD_CLASS} text-sm text-[#1F3A34] whitespace-nowrap`}
                    >
                      {formatSalary(member.salary)}
                      {member.salary !== undefined &&
                        member.salary !== null &&
                        member.salary !== "" && (
                          <span className="text-xs text-[#1F3A34]/60">
                            {" "}
                            / month
                          </span>
                        )}
                    </td>

                    <td className={TD_CLASS}>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full ${
                          member.isActive
                            ? "bg-[#1F3A34]/10 text-[#1F3A34]"
                            : "bg-[#D4BF9B]/30 text-[#6B4E16]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            member.isActive ? "bg-[#1F3A34]" : "bg-[#6B4E16]"
                          }`}
                        />
                        {member.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className={`${TD_CLASS} whitespace-nowrap`}>
                      <div className="flex flex-row flex-nowrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMember(member);
                            setModalMode("edit");
                          }}
                          className={`${PILL_BTN} border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white`}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleActive(member)}
                          className={`${PILL_BTN} ${
                            member.isActive
                              ? "border-[#B5532C]/30 text-[#B5532C] hover:bg-[#B5532C] hover:text-white"
                              : "border-[#1F3A34]/25 bg-[#1F3A34]/5 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white"
                          }`}
                        >
                          {member.isActive ? "Deactivate" : "Activate"}
                        </button>

                        <button
                          type="button"
                          onClick={() => setResetTarget(member)}
                          className={`${PILL_BTN} border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white`}
                        >
                          Reset password
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(member)}
                          className={`${PILL_BTN} border-red-200 text-red-600 hover:bg-red-600 hover:text-white`}
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <p className="text-xs text-[#1F3A34]/70 mt-4">
          Showing{" "}
          <span className="font-semibold text-[#B5532C]">
            {filtered.length}
          </span>{" "}
          of <span className="font-semibold">{staff.length}</span> staff
          members.
        </p>
      )}

      {/* MODALS */}
      {modalMode && (
        <StaffModal
          mode={modalMode}
          member={selectedMember}
          users={users}
          onClose={() => setModalMode(null)}
          onSave={() => {
            setModalMode(null);

            loadAll();

            showToast(
              modalMode === "add"
                ? "Staff member added."
                : "Staff member updated."
            );
          }}
        />
      )}

      {deleteTarget && (
        <DeleteConfirm
          member={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => deleteMember(deleteTarget._id)}
        />
      )}

      {resetTarget && (
        <ResetPasswordModal
          member={resetTarget}
          onClose={() => setResetTarget(null)}
          onSave={() => {
            setResetTarget(null);

            showToast("Password reset successfully.");
          }}
        />
      )}
    </div>
  );
}