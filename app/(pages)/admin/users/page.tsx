"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Image from "next/image";

type UserRole = "admin" | "staff" | "tenant" | "guest";

type StaffPosition =
  | "Property Manager"
  | "Receptionist"
  | "Caretaker"
  | "Accountant"
  | "Security"
  | "Maintenance"
  | string;

interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role?: UserRole;
  status?: "active" | "suspended";
  photo?: string;
  password?: string;
  createdAt?: string;
}

interface StaffProfile {
  _id: string;
  user?: {
    _id?: string;
    name?: string;
    email?: string;
    photo?: string;
  };
  employeeNumber?: string;
  position?: StaffPosition;
  department?: string;
  isActive?: boolean;
}

type DrawerMode = "edit" | "add" | null;
type FilterTab = "all" | "admin" | "staff" | "tenant" | "guest";

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  staff: "Staff",
  tenant: "Tenant",
  guest: "Guest",
};

const STAFF_POSITIONS = [
  "Property Manager",
  "Receptionist",
  "Caretaker",
  "Accountant",
  "Security",
  "Maintenance",
] as const;

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "admin", label: "Admin" },
  { key: "staff", label: "Staff" },
  { key: "tenant", label: "Tenant" },
  { key: "guest", label: "Guest" },
];

const DEFAULT_FORM: Omit<User, "_id" | "createdAt"> = {
  name: "",
  email: "",
  phone: "",
  role: "guest",
  status: "active",
  photo: "",
  password: "",
};

const ROLE_COLORS: Record<UserRole, string> = {
  admin: "bg-[#7A1B0F]/10 text-[#7A1B0F] border border-[#7A1B0F]/20",
  staff: "bg-[#7A1B0F]/10 text-[#7A1B0F] border border-[#7A1B0F]/20",
  tenant: "bg-slate-100 text-black border border-slate-200",
  guest: "bg-slate-100 text-black border border-slate-200",
};

function getStaffPosition(
  user: User,
  staffProfiles: StaffProfile[]
): string | null {
  if (user.role !== "staff") return null;

  const profile = staffProfiles.find(
    (staff) =>
      staff.user?._id === user._id ||
      staff.user?.email?.toLowerCase() === user.email?.toLowerCase()
  );

  return profile?.position || null;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [staffProfiles, setStaffProfiles] = useState<StaffProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [staffPosition, setStaffPosition] = useState("all");

  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);

  const [formData, setFormData] =
    useState<Omit<User, "_id" | "createdAt">>(DEFAULT_FORM);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [toast, setToast] = useState<{
    msg: string;
    type: "success" | "error";
  } | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const [total, setTotal] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  function showToast(
    msg: string,
    type: "success" | "error" = "success"
  ) {
    setToast({ msg, type });

    setTimeout(() => {
      setToast(null);
    }, 3000);
  }

  const fetchUsers = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams();

      params.set("limit", "100");

      if (activeTab !== "all") {
        params.set("role", activeTab);
      }

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const [usersRes, staffRes] = await Promise.all([
        fetch(`/api/users?${params.toString()}`),
        fetch("/api/staff"),
      ]);

      const usersData = await usersRes.json();
      const staffData = await staffRes.json().catch(() => ({}));

      if (!usersRes.ok || !usersData.success) {
        showToast("Failed to load users", "error");
        return;
      }

      setUsers(usersData.data ?? []);
      setTotal(usersData.total ?? usersData.data?.length ?? 0);

      if (staffRes.ok) {
        setStaffProfiles(staffData.data ?? []);
      } else {
        setStaffProfiles([]);
      }
    } catch {
      showToast("Failed to load users", "error");
    } finally {
      setLoading(false);
    }
  }, [activeTab, search]);

  useEffect(() => {
    const delay = setTimeout(fetchUsers, 300);

    return () => clearTimeout(delay);
  }, [fetchUsers]);

  function openAdd() {
    setFormData(DEFAULT_FORM);
    setPhotoPreview(null);
    setEditingId(null);
    setShowPassword(false);
    setDrawerMode("add");
  }

  function openEdit(user: User) {
    setFormData({
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      role: user.role || "guest",
      status: user.status || "active",
      photo: user.photo || "",
      password: "",
    });
    setShowPassword(false);

    setPhotoPreview(user.photo || null);
    setEditingId(user._id);
    setDrawerMode("edit");
  }

  function closeDrawer() {
    setDrawerMode(null);
    setEditingId(null);
    setPhotoPreview(null);
  }

  function handlePhotoChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = (ev) => {
      const result = ev.target?.result as string;

      setPhotoPreview(result);

      setFormData((f) => ({
        ...f,
        photo: result,
      }));
    };

    reader.readAsDataURL(file);
  }

  async function saveUser() {
    if (!formData.name.trim() || !formData.email.trim()) {
      showToast("Name and email are required", "error");
      return;
    }

    const password = formData.password ?? "";

    if (drawerMode === "add" && password.length < 8) {
      showToast("Password must be at least 8 characters", "error");
      return;
    }

    if (drawerMode === "edit" && password && password.length < 8) {
      showToast("New password must be at least 8 characters", "error");
      return;
    }

    setSaving(true);

    try {
      const endpoint =
        drawerMode === "add"
          ? "/api/users"
          : editingId
            ? `/api/users/${editingId}`
            : null;

      if (!endpoint) return;

      const response = await fetch(endpoint, {
        method: drawerMode === "add" ? "POST" : "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        // On edit, a blank password means "keep the current one".
        body: JSON.stringify(
          password ? formData : { ...formData, password: undefined }
        ),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(
          data.message || "Something went wrong"
        );
      }

      showToast(
        drawerMode === "add"
          ? "User added successfully"
          : "User updated successfully"
      );

      closeDrawer();

      fetchUsers();
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "Something went wrong",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteUser(id: string) {
    try {
      const response = await fetch(`/api/users/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Delete failed");
      }

      showToast("User deleted");

      fetchUsers();
    } catch {
      showToast("Delete failed", "error");
    } finally {
      setConfirmDelete(null);
    }
  }

  async function toggleStatus(user: User) {
    const newStatus =
      user.status === "active" ? "suspended" : "active";

    try {
      const response = await fetch(`/api/users/${user._id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: newStatus,
        }),
      });

      if (!response.ok) {
        throw new Error("Status update failed");
      }

      showToast(
        `Account ${
          newStatus === "active"
            ? "activated"
            : "suspended"
        }`
      );

      fetchUsers();
    } catch {
      showToast("Status update failed", "error");
    }
  }

  const drawerOpen = drawerMode !== null;

  const visibleUsers = users.filter((user) => {
    if (activeTab === "staff" && staffPosition !== "all") {
      const position = getStaffPosition(
        user,
        staffProfiles
      );

      if (position !== staffPosition) {
        return false;
      }
    }

    return true;
  });

  const staffCounts = STAFF_POSITIONS.reduce(
    (acc, position) => {
      acc[position] = users.filter(
        (user) =>
          user.role === "staff" &&
          getStaffPosition(
            user,
            staffProfiles
          ) === position
      ).length;

      return acc;
    },
    {} as Record<string, number>
  );

  // --------------------------------------------------
  // STYLE TOKENS (shared with the Units admin page)
  // --------------------------------------------------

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
  const PILL_BTN = `inline-flex items-center justify-center h-8 px-3 rounded-full border text-xs font-medium transition disabled:opacity-50 ${FOCUS}`;

  const ROLE_STYLE: Record<UserRole, string> = {
    admin: "bg-[#1F3A34] text-white",
    staff: "bg-[#D4BF9B]/30 text-[#6B4E16]",
    tenant: "bg-[#B5532C]/10 text-[#B5532C]",
    guest: "bg-[#1F3A34]/5 text-[#1F3A34]/70",
  };

  const activeCount = users.filter((u) => u.status !== "suspended").length;
  const suspendedCount = users.filter((u) => u.status === "suspended").length;

  const StatusBadge = ({ user }: { user: User }) => (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full ${
        user.status === "suspended"
          ? "bg-red-50 text-red-700"
          : "bg-[#1F3A34]/10 text-[#1F3A34]"
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          user.status === "suspended" ? "bg-red-600" : "bg-[#1F3A34]"
        }`}
      />
      {user.status === "suspended" ? "Suspended" : "Active"}
    </span>
  );

  const RoleBadge = ({ role }: { role: UserRole }) => (
    <span
      className={`px-2.5 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${ROLE_STYLE[role]}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );

  const Avatar = ({ user }: { user: User }) => (
    <div className="relative w-12 h-12 rounded-full overflow-hidden flex-shrink-0 bg-[#F0E6D3] ring-2 ring-white shadow-sm">
      <Image
        src={user.photo?.trim() ? user.photo : "/avatar.png"}
        alt={user.name}
        fill
        sizes="48px"
        className="object-cover"
      />
    </div>
  );

  const RowActions = ({ user }: { user: User }) => (
    <div className="flex flex-row flex-nowrap items-center gap-2">
      <button
        type="button"
        onClick={() => openEdit(user)}
        className={`${PILL_BTN} border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white`}
      >
        Edit
      </button>
      <button
        type="button"
        onClick={() => toggleStatus(user)}
        className={`${PILL_BTN} ${
          user.status === "suspended"
            ? "border-[#1F3A34]/25 bg-[#1F3A34]/5 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white"
            : "border-[#B5532C]/30 text-[#B5532C] hover:bg-[#B5532C] hover:text-white"
        }`}
      >
        {user.status === "suspended" ? "Activate" : "Suspend"}
      </button>
      <button
        type="button"
        onClick={() => setConfirmDelete(user._id)}
        className={`${PILL_BTN} border-red-200 text-red-600 hover:bg-red-600 hover:text-white`}
      >
        Delete
      </button>
    </div>
  );

  return (
    <div>
      {/* TOAST */}
      {toast && (
        <div
          role={toast.type === "error" ? "alert" : "status"}
          className={`fixed top-4 right-4 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-medium ${
            toast.type === "success"
              ? "bg-[#1F3A34] text-white"
              : "bg-red-600 text-white"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* DELETE CONFIRMATION */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-title"
          className="fixed inset-0 bg-[#1F3A34]/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm border border-[#1F3A34]/10">
            <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4 text-red-600">
              <svg
                className="w-6 h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </div>

            <div className="text-center">
              <h3
                id="delete-title"
                className="font-serif text-xl text-[#1F3A34] mb-1"
              >
                Delete user?
              </h3>
              <p className="text-sm text-[#1F3A34]/70 mb-6">
                This action cannot be undone.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className={`flex-1 px-4 py-2.5 text-sm font-medium border border-[#1F3A34]/20 rounded-full text-[#1F3A34] hover:bg-[#F0E6D3]/60 transition ${FOCUS}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteUser(confirmDelete)}
                className={`flex-1 px-4 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-700 text-white rounded-full transition ${FOCUS}`}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT DRAWER */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex">
          <div
            className="flex-1 bg-[#1F3A34]/30 backdrop-blur-sm"
            onClick={closeDrawer}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            className="w-full max-w-lg bg-white shadow-2xl flex flex-col"
          >
            <div className="flex items-start justify-between gap-4 bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">
              <div>
                <h2
                  id="drawer-title"
                  className="font-serif font-normal text-2xl text-[#1F3A34]"
                >
                  {drawerMode === "add" ? "Add a New User" : "Edit User"}
                </h2>
                <p className="text-[#1F3A34]/70 text-sm mt-1">
                  Manage account information and access level.
                </p>
              </div>

              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close"
                className={`w-9 h-9 rounded-full hover:bg-[#1F3A34]/10 flex items-center justify-center transition text-[#1F3A34] ${FOCUS}`}
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8">
              {/* Photo */}
              <section>
                <h3 className={`${SECTION_TITLE_CLASS} mb-4`}>Profile photo</h3>

                <div className="flex items-center gap-4 border border-[#1F3A34]/10 rounded-2xl p-4 bg-[#FAF5EC]">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label={photoPreview ? "Change photo" : "Upload photo"}
                    className={`relative w-24 h-24 flex-shrink-0 rounded-full overflow-hidden border-2 border-dashed border-[#1F3A34]/25 hover:border-[#B5532C] transition bg-white group ${FOCUS}`}
                  >
                    {photoPreview ? (
                      <Image
                        src={photoPreview}
                        alt="Preview"
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="w-full h-full flex items-center justify-center text-[#1F3A34]/50">
                        <svg
                          className="w-8 h-8"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                          />
                        </svg>
                      </span>
                    )}

                    <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition flex items-center justify-center text-white text-xs">
                      {photoPreview ? "Change" : "Upload"}
                    </span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoChange}
                  />

                  <div>
                    <p className="text-sm font-medium text-[#1F3A34]">
                      {photoPreview ? "Photo added" : "No photo yet"}
                    </p>
                    <p className="text-xs text-[#1F3A34]/70 mt-1">
                      Click the circle to upload an image.
                    </p>
                  </div>
                </div>
              </section>

              {/* Details */}
              <section>
                <h3 className={`${SECTION_TITLE_CLASS} mb-4`}>User details</h3>

                <div className="space-y-5">
                  {[
                    {
                      label: "Full name",
                      key: "name",
                      type: "text",
                      placeholder: "Jane Doe",
                      required: true,
                    },
                    {
                      label: "Email address",
                      key: "email",
                      type: "email",
                      placeholder: "jane@example.com",
                      required: true,
                    },
                    {
                      label: "Phone number",
                      key: "phone",
                      type: "tel",
                      placeholder: "+254 700 000 000",
                      required: false,
                    },
                  ].map(({ label, key, type, placeholder, required }) => (
                    <div key={key}>
                      <label htmlFor={`user-${key}`} className={LABEL_CLASS}>
                        {label}
                        {required && <span className="text-red-600"> *</span>}
                      </label>

                      <input
                        id={`user-${key}`}
                        type={type}
                        placeholder={placeholder}
                        value={
                          (formData as Record<string, string>)[key] || ""
                        }
                        onChange={(e) =>
                          setFormData((f) => ({
                            ...f,
                            [key]: e.target.value,
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  ))}

                  <div>
                    <label htmlFor="user-password" className={LABEL_CLASS}>
                      {drawerMode === "add" ? "Password" : "New password"}
                      {drawerMode === "add" && (
                        <span className="text-red-600"> *</span>
                      )}
                    </label>

                    <div className="relative">
                      <input
                        id="user-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder={
                          drawerMode === "add"
                            ? "At least 8 characters"
                            : "Leave blank to keep current password"
                        }
                        value={formData.password ?? ""}
                        onChange={(e) =>
                          setFormData((f) => ({
                            ...f,
                            password: e.target.value,
                          }))
                        }
                        className={`${INPUT_CLASS} pr-16`}
                      />

                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        aria-pressed={showPassword}
                        className={`absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1 rounded-full text-xs font-medium text-[#B5532C] hover:bg-[#B5532C]/10 transition ${FOCUS}`}
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>

                    <p className="text-xs text-[#1F3A34]/70 mt-1">
                      {drawerMode === "add"
                        ? "The user signs in with this password."
                        : "Only fill this in to reset the user's password."}
                    </p>
                  </div>
                </div>
              </section>

              {/* Access */}
              <section>
                <h3 className={`${SECTION_TITLE_CLASS} mb-4`}>Access</h3>

                <div className="space-y-5">
                  <div>
                    <label htmlFor="user-role" className={LABEL_CLASS}>
                      Access role
                    </label>

                    <select
                      id="user-role"
                      value={formData.role}
                      onChange={(e) =>
                        setFormData((f) => ({
                          ...f,
                          role: e.target.value as UserRole,
                        }))
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="admin">Admin</option>

                      {/* <option value="staff">
                        Staff
                      </option> */}

                      <option value="tenant">Tenant</option>
                      <option value="guest">Guest</option>
                    </select>

                    <p className="text-xs text-[#1F3A34]/70 mt-1">
                      Choose the level of access for this account.
                    </p>
                  </div>

                  <div>
                    <span className={LABEL_CLASS}>Account status</span>

                    <div className="flex gap-2">
                      {(["active", "suspended"] as const).map((status) => (
                        <button
                          type="button"
                          key={status}
                          aria-pressed={formData.status === status}
                          onClick={() =>
                            setFormData((f) => ({
                              ...f,
                              status,
                            }))
                          }
                          className={`flex-1 py-2.5 rounded-full text-sm font-medium border transition ${FOCUS} ${
                            formData.status === status
                              ? status === "active"
                                ? "bg-[#1F3A34] border-[#1F3A34] text-white"
                                : "bg-red-600 border-red-600 text-white"
                              : "border-[#1F3A34]/20 text-[#1F3A34] hover:bg-[#F0E6D3]/60"
                          }`}
                        >
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>

            <div className="px-6 py-4 border-t border-[#1F3A34]/10 flex gap-3 bg-white">
              <button
                type="button"
                onClick={closeDrawer}
                className={`flex-1 px-6 py-2.5 border border-[#1F3A34]/20 text-[#1F3A34] hover:bg-[#F0E6D3]/60 text-sm font-medium rounded-full transition ${FOCUS}`}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={saveUser}
                disabled={saving}
                className={`flex-1 px-6 py-2.5 bg-[#B5532C] hover:opacity-90 disabled:opacity-50 text-white text-sm font-medium rounded-full transition flex items-center justify-center gap-2 ${FOCUS}`}
              >
                {saving ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Saving...
                  </>
                ) : drawerMode === "add" ? (
                  "Add User"
                ) : (
                  "Save Changes"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif font-normal text-3xl text-[#1F3A34]">
            Users
          </h1>
          <p className="text-[#1F3A34]/70 text-sm mt-1">
            Manage users, access roles and account status.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className={`px-5 py-2.5 bg-[#B5532C] hover:opacity-90 text-white text-sm font-medium rounded-full transition shadow-sm ${FOCUS}`}
        >
          + Add User
        </button>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-8">
        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-3 sm:p-5 min-w-0">
          <p className="text-[11px] sm:text-xs text-[#1F3A34]/70 uppercase tracking-wide sm:tracking-wider truncate">
            Total Users
          </p>
          <p className="text-2xl font-semibold text-[#1F3A34] mt-2">{total}</p>
        </div>
        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-3 sm:p-5 min-w-0">
          <p className="text-[11px] sm:text-xs text-[#1F3A34]/70 uppercase tracking-wide sm:tracking-wider truncate">
            Active
          </p>
          <p className="text-2xl font-semibold text-[#1F3A34] mt-2">
            {activeCount}
          </p>
        </div>
        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-3 sm:p-5 min-w-0">
          <p className="text-[11px] sm:text-xs text-[#1F3A34]/70 uppercase tracking-wide sm:tracking-wider truncate">
            Suspended
          </p>
          <p className="text-2xl font-semibold text-red-700 mt-2">
            {suspendedCount}
          </p>
        </div>
      </div>

      {/* FILTERS */}
      <div className="bg-white rounded-2xl border border-[#1F3A34]/10 p-5 mb-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <span
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1F3A34]/50"
              aria-hidden="true"
            >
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
            </span>

            <input
              type="text"
              aria-label="Search users"
              placeholder="Search by name, email or phone..."
              className={`${INPUT_CLASS} pl-10`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex gap-2 flex-wrap">
            {FILTER_TABS.map(({ key, label }) => (
              <button
                type="button"
                key={key}
                aria-pressed={activeTab === key}
                onClick={() => {
                  setActiveTab(key);

                  if (key !== "staff") {
                    setStaffPosition("all");
                  }
                }}
                className={`px-4 py-2 rounded-full text-sm font-medium border transition ${FOCUS} ${
                  activeTab === key
                    ? "bg-[#1F3A34] border-[#1F3A34] text-white"
                    : "border-[#1F3A34]/20 bg-white text-[#1F3A34] hover:bg-[#F0E6D3]/60"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === "staff" && (
          <div className="border-t border-[#1F3A34]/10 pt-4">
            <h3 className={SECTION_TITLE_CLASS}>Staff categories</h3>
            <p className="text-xs text-[#1F3A34]/70 mt-1 mb-3">
              Filter staff by their job title.
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={staffPosition === "all"}
                onClick={() => setStaffPosition("all")}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${FOCUS} ${
                  staffPosition === "all"
                    ? "bg-[#B5532C] border-[#B5532C] text-white"
                    : "border-[#B5532C]/30 bg-[#B5532C]/10 text-[#B5532C] hover:bg-[#B5532C]/20"
                }`}
              >
                All Staff
              </button>

              {STAFF_POSITIONS.map((position) => (
                <button
                  type="button"
                  key={position}
                  aria-pressed={staffPosition === position}
                  onClick={() => setStaffPosition(position)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${FOCUS} ${
                    staffPosition === position
                      ? "bg-[#B5532C] border-[#B5532C] text-white"
                      : "border-[#B5532C]/30 bg-[#B5532C]/10 text-[#B5532C] hover:bg-[#B5532C]/20"
                  }`}
                >
                  {position}
                  <span className="ml-1.5 opacity-80">
                    {staffCounts[position] ?? 0}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* USERS LIST */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="font-serif text-xl text-[#1F3A34]">All Users</h2>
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
      ) : visibleUsers.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-[#1F3A34]/10">
          <h2 className="font-serif text-2xl text-[#1F3A34] mb-2">
            No users found
          </h2>
          <p className="text-[#1F3A34]/70 text-sm">
            {activeTab === "staff" && staffPosition !== "all"
              ? `No staff members found in ${staffPosition}.`
              : "Try adjusting your search or filters."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead>
                  <tr className="bg-[#1F3A34]">
                    {["User", "Phone", "Role", "Status", "Actions"].map(
                      (header) => (
                        <th key={header} scope="col" className={TH_CLASS}>
                          {header}
                        </th>
                      )
                    )}
                  </tr>
                </thead>

                <tbody>
                  {visibleUsers.map((user) => {
                    const role = user.role ?? "guest";

                    return (
                      <tr
                        key={user._id}
                        className="border-b border-[#1F3A34]/15 last:border-b-0 hover:bg-[#FAF5EC] transition"
                      >
                        <td className={TD_CLASS}>
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar user={user} />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#1F3A34] truncate">
                                {user.name}
                              </p>
                              <p className="text-xs text-[#1F3A34]/70 mt-1 truncate">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td
                          className={`${TD_CLASS} text-sm text-[#1F3A34] whitespace-nowrap`}
                        >
                          {user.phone || "—"}
                        </td>

                        <td className={TD_CLASS}>
                          <RoleBadge role={role} />
                        </td>

                        <td className={TD_CLASS}>
                          <StatusBadge user={user} />
                        </td>

                        <td className={`${TD_CLASS} whitespace-nowrap`}>
                          <RowActions user={user} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {visibleUsers.map((user) => {
              const role = user.role ?? "guest";

              return (
                <div
                  key={user._id}
                  className="bg-white border border-[#1F3A34]/15 rounded-2xl p-4"
                >
                  <div className="flex items-center gap-3">
                    <Avatar user={user} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#1F3A34] truncate">
                        {user.name}
                      </p>
                      <p className="text-xs text-[#1F3A34]/70 truncate mt-0.5">
                        {user.email}
                      </p>
                      <p className="text-xs text-[#1F3A34]/70 mt-0.5">
                        {user.phone || "No phone number"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mt-4">
                    <RoleBadge role={role} />
                    <StatusBadge user={user} />
                  </div>

                  <div className="mt-4 pt-4 border-t border-[#1F3A34]/10 overflow-x-auto">
                    <RowActions user={user} />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {!loading && visibleUsers.length > 0 && (
        <p className="text-xs text-[#1F3A34]/70 mt-4">
          Showing{" "}
          <span className="font-semibold text-[#B5532C]">
            {visibleUsers.length}
          </span>{" "}
          of <span className="font-semibold">{total}</span> users.
        </p>
      )}
    </div>
  );
}