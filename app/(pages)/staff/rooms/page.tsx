// room-booking/app/(pages)/admin/rooms/page.tsx

"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

type Currency = "USD" | "KES" | "EUR" | "GBP";
type RoomStatus = "active" | "inactive";

interface UnitOption {
  _id: string;
  Space_name?: string;
  rentalType: "long_term" | "mid_term" | "short_term";
  status?: "active" | "inactive" | "archived";
}

interface Room {
  _id: string;
  unit:
    | {
        _id: string;
        Space_name?: string;
        title?: string;
      }
    | string;
  label: string;
  description: string;
  pricePerMonth: number;
  currency: Currency;
  furnished: boolean;
  images: string[];
  status: RoomStatus;
}

const emptyForm = {
  unit: "",
  label: "",
  description: "",
  pricePerMonth: "",
  currency: "USD" as Currency,
  furnished: true,
  status: "active" as RoomStatus,
};

interface ImageEntry {
  url: string;
  preview: string;
}

const emptyImageEntry: ImageEntry = { url: "", preview: "" };

// ─── Styles ────────────────────────────────────────────────────────────────

const INPUT_CLASS =
  "w-full px-4 py-2.5 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";

const LABEL_CLASS =
  "block text-sm font-medium text-[#1F3A34] mb-1";

const SECTION_TITLE_CLASS =
  "text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]";

const TH_CLASS =
  "px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[#D4BF9B] border-r border-white/15 last:border-r-0";

const TD_CLASS =
  "px-6 py-4 border-r border-[#1F3A34]/15 last:border-r-0";

const TABLE_HEADERS = [
  "Room",
  "Unit",
  "Price",
  "Furnished",
  "Photos",
  "Status",
  "Actions",
];

const STATUS_STYLE: Record<RoomStatus, string> = {
  active: "bg-[#1F3A34]/10 text-[#1F3A34]",
  inactive: "bg-[#D4BF9B]/30 text-[#6B4E16]",
};

// ─── Helpers ───────────────────────────────────────────────────────────────

function isPreviewable(src: string): boolean {
  const s = src.trim();

  if (!s) return false;

  if (s.startsWith("/")) return true;

  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function ImageIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.25 15.75l5.16-5.16a2.25 2.25 0 013.18 0l5.16 5.16m-1.5-1.5l1.41-1.41a2.25 2.25 0 013.18 0l2.16 2.16M3.75 19.5h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zM13.5 9.75h.008v.008H13.5V9.75z"
      />
    </svg>
  );
}

async function compressImage(
  file: File,
  maxSide = 1920,
  quality = 0.82
): Promise<File> {
  let bitmap: ImageBitmap;

  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      "This image format can't be read. Please use a JPG, PNG or WebP."
    );
  }

  const scale = Math.min(
    1,
    maxSide / Math.max(bitmap.width, bitmap.height)
  );

  const canvas = document.createElement("canvas");

  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    bitmap.close();
    throw new Error("Could not process the image.");
  }

  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality)
  );

  if (!blob) {
    throw new Error("Could not compress the image.");
  }

  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";

  return new File([blob], name, { type: "image/jpeg" });
}

function formatPrice(price: number, currency: Currency) {
  return `${currency} ${price.toLocaleString()}`;
}

// ─── Page ──────────────────────────────────────────────────────────────────

export default function AdminRoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [unitsLoading, setUnitsLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  const [form, setForm] = useState(emptyForm);
  const [images, setImages] = useState<ImageEntry[]>([
    { ...emptyImageEntry },
  ]);

  const [saving, setSaving] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const fileInputs = useRef<(HTMLInputElement | null)[]>([]);
  const messageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadRooms();
    loadUnits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showMsg = (msg: string, isError = false) => {
    // Stop an older message's timer from clearing this one early.
    if (messageTimer.current) clearTimeout(messageTimer.current);

    if (isError) {
      setError(msg);
      setSuccess("");
      messageTimer.current = setTimeout(() => setError(""), 4000);
    } else {
      setSuccess(msg);
      setError("");
      messageTimer.current = setTimeout(() => setSuccess(""), 4000);
    }
  };

  // ─── LOAD ROOMS ────────────────────────────────────────────────────────

  const loadRooms = async () => {
    setLoading(true);

    try {
      const res = await fetch("/api/rooms?status=all");

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to load rooms.");
      }

      setRooms(Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      showMsg(
        err instanceof Error ? err.message : "Failed to load rooms.",
        true
      );
    } finally {
      setLoading(false);
    }
  };

  // ─── LOAD SHORT-TERM UNITS ─────────────────────────────────────────────

  const loadUnits = async () => {
    setUnitsLoading(true);

    try {
      const res = await fetch("/api/units?rentalType=short_term");

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to load units.");
      }

      const unitRows: UnitOption[] = Array.isArray(data.data)
        ? data.data
        : [];

      // Only short-term Units can contain Rooms.
      const shortTermUnits = unitRows.filter(
        (unit) => unit.rentalType === "short_term"
      );

      setUnits(shortTermUnits);
    } catch (err) {
      console.error("Failed to load short-term units:", err);
      setUnits([]);
      showMsg("Could not load short-term units. Please refresh the page.", true);
    } finally {
      setUnitsLoading(false);
    }
  };

  // ─── FORM CHANGES ──────────────────────────────────────────────────────

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value, type } = e.target;

    const next =
      type === "checkbox"
        ? (e.target as HTMLInputElement).checked
        : value;

    setForm((prev) => ({ ...prev, [name]: next }));
  };

  // ─── IMAGE UPLOAD ──────────────────────────────────────────────────────

  const handleImageUpload = async (file: File, index: number) => {
    setUploadingIndex(index);

    const previous = images[index] ?? { ...emptyImageEntry };

    const setSlot = (entry: ImageEntry) =>
      setImages((prev) =>
        prev.map((img, i) => (i === index ? entry : img))
      );

    try {
      const compressed = await compressImage(file);

      const formData = new FormData();
      formData.append("files", compressed);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => null);

      const uploadedUrl = data?.images?.[0]?.url;

      if (!res.ok || !data?.success || !uploadedUrl) {
        throw new Error(
          data?.message ||
            data?.error ||
            `Upload failed (HTTP ${res.status})`
        );
      }

      setSlot({
        url: uploadedUrl,
        preview: uploadedUrl,
      });
    } catch (err) {
      setSlot(previous);

      showMsg(
        err instanceof Error ? err.message : "Image upload failed.",
        true
      );
    } finally {
      setUploadingIndex(null);

      const input = fileInputs.current[index];

      if (input) input.value = "";
    }
  };

  const handleUrlChange = (index: number, url: string) => {
    setImages((prev) => {
      const updated = [...prev];

      updated[index] = {
        url,
        preview: url,
      };

      return updated;
    });
  };

  const addImageSlot = () => {
    setImages((prev) => [...prev, { ...emptyImageEntry }]);
  };

  const removeImageSlot = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));

    fileInputs.current.splice(index, 1);
  };

  // ─── EDIT ROOM ────────────────────────────────────────────────────────

  const handleEdit = (room: Room) => {
    setEditingRoom(room);

    setForm({
      unit:
        typeof room.unit === "string"
          ? room.unit
          : room.unit?._id || "",
      label: room.label || "",
      description: room.description || "",
      pricePerMonth: String(room.pricePerMonth ?? ""),
      currency: room.currency || "USD",
      furnished: room.furnished ?? true,
      status: room.status || "active",
    });

    setImages(
      room.images?.length
        ? room.images.map((url) => ({
            url,
            preview: url,
          }))
        : [{ ...emptyImageEntry }]
    );

    setShowForm(true);
    setError("");
    setSuccess("");
  };

  // ─── RESET FORM ────────────────────────────────────────────────────────

  const resetForm = () => {
    setShowForm(false);
    setEditingRoom(null);
    setForm(emptyForm);
    setImages([{ ...emptyImageEntry }]);
    fileInputs.current = [];
  };

  const handleCancel = () => {
    resetForm();
  };

  // ─── SAVE ROOM ────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!form.unit) {
      return showMsg("Please select a short-term unit.", true);
    }

    if (!form.label.trim()) {
      return showMsg("Room label is required.", true);
    }

    if (!form.description.trim()) {
      return showMsg("Room description is required.", true);
    }

    if (
      form.pricePerMonth.trim() === "" ||
      !Number.isFinite(Number(form.pricePerMonth)) ||
      Number(form.pricePerMonth) <= 0
    ) {
      return showMsg("Please enter a valid monthly price.", true);
    }

    if (uploadingIndex !== null) {
      return showMsg("Please wait for the image upload to finish.", true);
    }

    setSaving(true);

    const validImageUrls = images
      .map((img) => img.url.trim())
      .filter((url) => url !== "");

    const body = {
      unit: form.unit,
      label: form.label.trim(),
      description: form.description.trim(),
      pricePerMonth: Number(form.pricePerMonth),
      currency: form.currency,
      furnished: form.furnished,
      status: form.status,
      images: validImageUrls,
    };

    try {
      const res = await fetch(
        editingRoom
          ? `/api/rooms/${editingRoom._id}`
          : "/api/rooms",
        {
          method: editingRoom ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          // A room's unit can't be changed after it's created.
          body: JSON.stringify(
            editingRoom ? { ...body, unit: undefined } : body
          ),
        }
      );

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        throw new Error(
          data?.message || "Failed to save the room."
        );
      }

      showMsg(editingRoom ? "Room updated successfully." : "Room created successfully.");

      resetForm();

      await loadRooms();
    } catch (err) {
      showMsg(
        err instanceof Error ? err.message : "Network error. Please try again.",
        true
      );
    } finally {
      setSaving(false);
    }
  };

  // ─── DEACTIVATE ROOM ───────────────────────────────────────────────────

  const handleDelete = async (id: string) => {
    if (
      !confirm(
        "Deactivate this room? It will stop appearing in listings, but its booking history will be kept."
      )
    ) {
      return;
    }

    setDeletingId(id);

    try {
      const res = await fetch(`/api/rooms/${id}`, {
        method: "DELETE",
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || data?.success === false) {
        throw new Error(
          data?.message || "Could not deactivate the room."
        );
      }

      showMsg("Room deactivated successfully.");

      await loadRooms();
    } catch (err) {
      showMsg(
        err instanceof Error ? err.message : "Network error. Please try again.",
        true
      );
    } finally {
      setDeletingId(null);
    }
  };

  // ─── REACTIVATE ROOM ───────────────────────────────────────────────────

  const handleActivate = async (id: string) => {
    setDeletingId(id);

    try {
      const res = await fetch(`/api/rooms/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "active" }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        throw new Error(data?.message || "Could not activate the room.");
      }

      showMsg("Room activated successfully.");

      await loadRooms();
    } catch (err) {
      showMsg(
        err instanceof Error ? err.message : "Network error. Please try again.",
        true
      );
    } finally {
      setDeletingId(null);
    }
  };

  // ─── UNIT NAME HELPER ──────────────────────────────────────────────────

  const getUnitName = (unit: Room["unit"]) => {
    if (typeof unit === "string") {
      const matchingUnit = units.find((u) => u._id === unit);

      return matchingUnit?.Space_name || "Unit";
    }

    return (
      unit?.Space_name ||
      units.find((u) => u._id === unit?._id)?.Space_name ||
      unit?.title ||
      "Unit"
    );
  };

  // ─── RENDER ────────────────────────────────────────────────────────────

  return (
    <div>
      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif font-normal text-3xl tracking-[-0.01em] text-[#1F3A34]">
            Rooms
          </h1>

          <p className="text-[#1F3A34]/70 text-sm mt-1">
            {rooms.length} room{rooms.length !== 1 ? "s" : ""} total (Short Term only)
          </p>
        </div>

        <button
          onClick={() => (showForm ? handleCancel() : setShowForm(true))}
          disabled={
            saving ||
            uploadingIndex !== null ||
            (!showForm && (unitsLoading || units.length === 0))
          }
          className="px-5 py-2.5 bg-[#B5532C] hover:opacity-90 disabled:opacity-50 text-white text-sm font-medium rounded-full transition shadow-sm"
        >
          {showForm ? "Cancel" : "+ Add Room"}
        </button>
      </div>

      {/* ALERTS */}

      {success && (
        <div
          role="status"
          className="mb-6 p-4 bg-[#1F3A34]/10 border border-[#1F3A34]/20 rounded-xl text-[#1F3A34] text-sm"
        >
          {success}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm"
        >
          {error}
        </div>
      )}

      {/* UNIT AVAILABILITY MESSAGE */}

      {!unitsLoading && units.length === 0 && (
        <div className="mb-6 p-4 bg-[#F0E6D3] border border-[#B5532C]/30 rounded-xl text-[#1F3A34] text-sm">
          No Short Term units found. Create and activate a Unit with rental
          type <strong>short_term</strong> before adding Rooms.
        </div>
      )}

      {/* FORM */}

      {showForm && (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/10 mb-8 overflow-hidden">
          <div className="bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">
            <h2 className="font-serif font-normal text-2xl tracking-[-0.01em] text-[#1F3A34]">
              {editingRoom ? "Edit room" : "Add a new room"}
            </h2>

            <p className="text-[#1F3A34]/70 text-sm mt-0.5">
              {editingRoom
                ? "Update room details and images"
                : "Fill in the details to add a new room"}
            </p>
          </div>

          <div className="p-6 space-y-8">
            {/* ROOM DETAILS */}

            <div>
              <h3 className={`${SECTION_TITLE_CLASS} mb-4`}>
                Room details
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* UNIT DROPDOWN */}

                <div className="md:col-span-2">
                  <label htmlFor="unit" className={LABEL_CLASS}>
                    Short Term Unit <span className="text-red-600">*</span>
                  </label>

                  <select
                    id="unit"
                    name="unit"
                    value={form.unit}
                    onChange={handleChange}
                    disabled={Boolean(editingRoom) || unitsLoading || units.length === 0}
                    className={`${INPUT_CLASS} disabled:bg-[#F0E6D3]/50`}
                  >
                    <option value="">
                      {unitsLoading
                        ? "Loading short-term units..."
                        : units.length === 0
                          ? "No short-term units available"
                          : "Select a short-term unit..."}
                    </option>

                    {editingRoom &&
                      form.unit &&
                      !units.some((u) => u._id === form.unit) && (
                        <option value={form.unit}>
                          {getUnitName(editingRoom.unit)}
                        </option>
                      )}

                    {units.map((unit) => (
                      <option key={unit._id} value={unit._id}>
                        {unit.Space_name || "Unnamed Unit"}
                      </option>
                    ))}
                  </select>

                  <p className="text-xs text-[#1F3A34]/60 mt-1">
                    Select the short-term parent property that this room belongs to.
                  </p>
                </div>

                {/* ROOM LABEL */}

                <div>
                  <label htmlFor="label" className={LABEL_CLASS}>
                    Room label <span className="text-red-600">*</span>
                  </label>

                  <input
                    id="label"
                    name="label"
                    value={form.label}
                    onChange={handleChange}
                    placeholder="Room A"
                    className={INPUT_CLASS}
                  />
                </div>

                {/* PRICE */}

                <div>
                  <label htmlFor="pricePerMonth" className={LABEL_CLASS}>
                    Monthly price <span className="text-red-600">*</span>
                  </label>

                  <input
                    id="pricePerMonth"
                    name="pricePerMonth"
                    type="number"
                    min="1"
                    step="any"
                    value={form.pricePerMonth}
                    onChange={handleChange}
                    placeholder="45000"
                    className={INPUT_CLASS}
                  />
                </div>

                {/* CURRENCY */}

                <div>
                  <label htmlFor="currency" className={LABEL_CLASS}>
                    Currency
                  </label>

                  <select
                    id="currency"
                    name="currency"
                    value={form.currency}
                    onChange={handleChange}
                    className={INPUT_CLASS}
                  >
                    <option value="USD">USD - US Dollar</option>
                    <option value="KES">KES - Kenyan Shilling</option>
                    <option value="EUR">EUR - Euro</option>
                    <option value="GBP">GBP - British Pound</option>
                  </select>
                </div>

                {/* DESCRIPTION */}

                <div className="md:col-span-2">
                  <label htmlFor="description" className={LABEL_CLASS}>
                    Description <span className="text-red-600">*</span>
                  </label>

                  <textarea
                    id="description"
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Describe the room..."
                    rows={3}
                    className={`${INPUT_CLASS} resize-none`}
                  />
                </div>

                {/* FURNISHED */}

                <div className="flex items-center gap-3 p-4 bg-[#FAF5EC] border border-[#1F3A34]/10 rounded-xl">
                  <input
                    type="checkbox"
                    name="furnished"
                    id="furnished"
                    checked={form.furnished}
                    onChange={handleChange}
                    className="w-4 h-4 accent-[#B5532C]"
                  />

                  <div>
                    <label
                      htmlFor="furnished"
                      className="text-sm font-medium text-[#1F3A34] cursor-pointer"
                    >
                      Furnished
                    </label>

                    <p className="text-xs text-[#1F3A34]/60">
                      Indicates whether the room is furnished.
                    </p>
                  </div>
                </div>

                {/* STATUS */}

                <div>
                  <label htmlFor="status" className={LABEL_CLASS}>
                    Status
                  </label>

                  <select
                    id="status"
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                    className={INPUT_CLASS}
                  >
                    <option value="active">
                      Active (visible in listings)
                    </option>

                    <option value="inactive">
                      Inactive (hidden)
                    </option>
                  </select>

                  <p className="text-xs text-[#1F3A34]/60 mt-1">
                    This controls listing visibility, not real-time occupancy.
                  </p>
                </div>
              </div>
            </div>

            {/* ROOM IMAGES */}

            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className={SECTION_TITLE_CLASS}>Room photos</h3>

                  <p className="text-xs text-[#1F3A34]/60 mt-1">
                    Upload photos for this room.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addImageSlot}
                  className="px-4 py-1.5 text-xs bg-[#B5532C]/10 text-[#B5532C] hover:bg-[#B5532C]/20 border border-[#B5532C]/20 rounded-full transition font-medium"
                >
                  + Add Photo
                </button>
              </div>

              <div className="space-y-4">
                {images.map((img, index) => (
                  <div
                    key={index}
                    className="border border-[#1F3A34]/10 rounded-2xl p-4 bg-[#FAF5EC]"
                  >
                    <div className="flex items-start gap-4">
                      {/* IMAGE PREVIEW */}

                      <button
                        type="button"
                        onClick={() => fileInputs.current[index]?.click()}
                        aria-label={
                          img.preview ? "Change photo" : "Upload photo"
                        }
                        className="relative w-28 h-28 flex-shrink-0 rounded-xl overflow-hidden border-2 border-dashed border-[#1F3A34]/25 hover:border-[#B5532C] transition group bg-white"
                      >
                        {isPreviewable(img.preview) ? (
                          <>
                            <Image
                              src={img.preview.trim()}
                              alt="Room photo preview"
                              fill
                              sizes="112px"
                              unoptimized
                              className="object-cover"
                            />

                            <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-medium">
                              Change
                            </span>
                          </>
                        ) : (
                          <span className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#1F3A34]/50 group-hover:text-[#B5532C] transition">
                            <ImageIcon />

                            <span className="text-xs text-center px-1">
                              Click to upload
                            </span>
                          </span>
                        )}

                        {uploadingIndex === index && (
                          <span className="absolute inset-0 bg-white/80 flex items-center justify-center">
                            <span className="w-6 h-6 border-2 border-[#B5532C] border-t-transparent rounded-full animate-spin" />
                          </span>
                        )}
                      </button>

                      {/* FILE INPUT */}

                      <input
                        ref={(el) => {
                          fileInputs.current[index] = el;
                        }}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];

                          if (file) {
                            handleImageUpload(file, index);
                          }
                        }}
                      />

                      {/* IMAGE URL */}

                      <div className="flex-1 min-w-0 space-y-3">
                        <div>
                          <label
                            htmlFor={`image-url-${index}`}
                            className="block text-xs font-medium text-[#1F3A34]/70 mb-1"
                          >
                            Or paste image URL
                          </label>

                          <input
                            id={`image-url-${index}`}
                            type="text"
                            value={img.url || ""}
                            onChange={(e) =>
                              handleUrlChange(index, e.target.value)
                            }
                            placeholder="https://example.com/image.jpg"
                            className="w-full px-3 py-2 border border-[#1F3A34]/20 rounded-lg bg-white text-xs text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C]"
                          />
                        </div>

                        {img.url && (
                          <p className="text-xs text-[#1F3A34] font-medium">
                            Photo added
                          </p>
                        )}
                      </div>

                      {/* REMOVE PHOTO */}

                      {images.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeImageSlot(index)}
                          disabled={uploadingIndex !== null}
                          className="px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded-lg transition flex-shrink-0"
                          title="Remove this photo"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addImageSlot}
                className="mt-3 w-full py-3 border-2 border-dashed border-[#1F3A34]/20 hover:border-[#B5532C]/50 text-[#1F3A34]/60 hover:text-[#B5532C] text-sm rounded-2xl transition"
              >
                + Add Another Photo
              </button>
            </div>

            {/* FORM ACTIONS */}

            <div className="flex gap-3 pt-4 border-t border-[#1F3A34]/10">
              <button
                onClick={handleSubmit}
                disabled={saving || uploadingIndex !== null}
                className="px-6 py-2.5 bg-[#B5532C] hover:opacity-90 disabled:opacity-50 text-white text-sm font-medium rounded-full transition flex items-center gap-2"
              >
                {saving ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Saving...
                  </>
                ) : editingRoom ? (
                  "Update Room"
                ) : (
                  "Create Room"
                )}
              </button>

              <button
                onClick={handleCancel}
                disabled={saving || uploadingIndex !== null}
                className="px-6 py-2.5 border border-[#1F3A34]/20 text-[#1F3A34] hover:bg-[#F0E6D3]/60 disabled:opacity-50 text-sm font-medium rounded-full transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ROOMS TABLE */}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white border border-[#1F3A34]/10 rounded-2xl p-4 animate-pulse flex gap-4"
            >
              <div className="w-20 h-20 bg-[#1F3A34]/10 rounded-xl" />

              <div className="flex-1 space-y-2">
                <div className="h-4 bg-[#1F3A34]/10 rounded w-1/3" />
                <div className="h-4 bg-[#1F3A34]/10 rounded w-1/4" />
              </div>
            </div>
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-[#1F3A34]/10">
          <h2 className="font-serif font-normal text-2xl text-[#1F3A34] mb-2">
            No rooms yet
          </h2>

          <p className="text-[#1F3A34]/70 mb-6">
            Add your first room to get started.
          </p>

          <button
            onClick={() => setShowForm(true)}
            disabled={units.length === 0}
            className="px-6 py-2.5 bg-[#B5532C] text-white text-sm font-medium rounded-full hover:opacity-90 disabled:opacity-50 transition"
          >
            + Add Room
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="bg-[#1F3A34]">
                  {TABLE_HEADERS.map((header) => (
                    <th
                      key={header}
                      scope="col"
                      className={TH_CLASS}
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {rooms.map((room) => {
                  const photos = (room.images ?? []).filter(isPreviewable);
                  const cover = photos[0];

                  return (
                    <tr
                      key={room._id}
                      className="border-b border-[#1F3A34]/15 last:border-b-0 hover:bg-[#FAF5EC] transition"
                    >
                      {/* ROOM */}

                      <td className={TD_CLASS}>
                        <div className="flex items-center gap-3">
                          <div className="relative w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 bg-[#F0E6D3]">
                            {cover ? (
                              <Image
                                src={cover.trim()}
                                alt={`${room.label || "Room"} photo`}
                                fill
                                sizes="48px"
                                unoptimized
                                className="object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#1F3A34]/40">
                                <ImageIcon className="w-5 h-5" />
                              </div>
                            )}
                          </div>

                          <p className="text-sm font-medium text-[#1F3A34]">
                            {room.label || "Untitled room"}
                          </p>
                        </div>
                      </td>

                      {/* UNIT */}

                      <td className={`${TD_CLASS} text-sm text-[#1F3A34]`}>
                        {getUnitName(room.unit)}
                      </td>

                      {/* MONTHLY PRICE */}

                      <td className={`${TD_CLASS} text-sm text-[#1F3A34] whitespace-nowrap`}>
                        {formatPrice(
                          room.pricePerMonth ?? 0,
                          room.currency || "USD"
                        )}
                        /month
                      </td>

                      {/* FURNISHED */}

                      <td className={`${TD_CLASS} text-sm text-[#1F3A34]`}>
                        {room.furnished ? "Yes" : "No"}
                      </td>

                      {/* PHOTOS */}

                      <td className={TD_CLASS}>
                        {room.images && room.images.length > 0 ? (
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            <div className="flex -space-x-2">
                              {photos.slice(0, 3).map((url, i) => (
                                <div
                                  key={i}
                                  className="relative w-7 h-7 rounded-lg overflow-hidden border-2 border-white"
                                >
                                  <Image
                                    src={url.trim()}
                                    alt={`${room.label || "Room"} photo ${i + 1}`}
                                    fill
                                    sizes="28px"
                                    unoptimized
                                    className="object-cover"
                                  />
                                </div>
                              ))}
                            </div>

                            <span className="text-xs text-[#1F3A34]/60">
                              {room.images.length} photo
                              {room.images.length !== 1 ? "s" : ""}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-[#1F3A34]/50">
                            No photos
                          </span>
                        )}
                      </td>

                      {/* STATUS */}

                      <td className={TD_CLASS}>
                        <span
                          className={`px-2.5 py-1 text-xs font-semibold rounded-full ${STATUS_STYLE[room.status]}`}
                        >
                          {room.status === "active" ? "Active" : "Inactive"}
                        </span>
                      </td>

                      {/* ACTIONS */}

                      <td className={`${TD_CLASS} whitespace-nowrap`}>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEdit(room)}
                            className="px-4 py-1.5 text-xs border border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#F0E6D3]/60 rounded-full transition font-medium"
                          >
                            Edit
                          </button>

                          {room.status === "inactive" ? (
                          <button
                            onClick={() => handleActivate(room._id)}
                            disabled={deletingId === room._id}
                            className="px-4 py-1.5 text-xs border border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white rounded-full transition font-medium disabled:opacity-50"
                          >
                            {deletingId === room._id ? "..." : "Activate"}
                          </button>
                          ) : (
                          <button
                            onClick={() => handleDelete(room._id)}
                            disabled={deletingId === room._id}
                            className="px-4 py-1.5 text-xs border border-red-200 text-red-600 hover:bg-red-50 rounded-full transition font-medium disabled:opacity-50"
                          >
                            {deletingId === room._id
                              ? "..."
                              : "Deactivate"}
                          </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}