// room-booking/app/(pages)/admin/units/page.tsx

"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

type RentalType = "long_term" | "mid_term" | "short_term";

interface Unit {
  _id: string;
  title: string;
  description: string;
  rentalType: RentalType;
  bedrooms: number;
  pricePerMonth?: number;
  furnished?: boolean;
  images: string[];
  amenities: string[];
  status: "active" | "inactive" | "archived";
}

const RENTAL_TYPE_LABEL: Record<RentalType, string> = {
  long_term: "Long Term",
  mid_term: "Mid Term",
  short_term: "Short Term",
};

const emptyForm = {
  title: "",
  description: "",
  rentalType: "long_term" as RentalType,
  bedrooms: "2",
  pricePerMonth: "",
  furnished: false,
  amenities: "",
  status: "active" as "active" | "inactive" | "archived",
};

interface ImageEntry {
  url: string;
  preview: string;
}

const emptyImageEntry: ImageEntry = { url: "", preview: "" };

// ─── Styles ──────────────────────────────────────────────────────────────────

const INPUT_CLASS =
  "w-full px-4 py-2.5 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";
const LABEL_CLASS = "block text-sm font-medium text-[#1F3A34] mb-1";
const SECTION_TITLE_CLASS =
  "text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]";

// Table grid lines: every cell has a right border (except the last in its
// row) and every body row has a bottom border (except the last row). The
// outer frame comes from the wrapper, so edges never get a doubled line.
const TH_CLASS =
  "px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[#D4BF9B] border-r border-white/15 last:border-r-0";
const TD_CLASS =
  "px-6 py-4 border-r border-[#1F3A34]/15 last:border-r-0";

const TABLE_HEADERS = ["Unit", "Type", "Price", "Bedrooms", "Status", "Actions"];

const STATUS_STYLE: Record<Unit["status"], string> = {
  active: "bg-[#1F3A34]/10 text-[#1F3A34]",
  inactive: "bg-[#D4BF9B]/30 text-[#6B4E16]",
  archived: "bg-[#1F3A34]/5 text-[#1F3A34]/60",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

// next/image throws on a src it can't parse, and a pasted URL is a partial
// string while the admin is still typing it. Only preview usable values.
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

async function compressImage(file: File, maxSide = 1920, quality = 0.82): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image format can't be read. Please use a JPG, PNG or WebP.");
  }

  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Could not process the image.");
  }

  ctx.fillStyle = "#fff"; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality)
  );
  if (!blob) throw new Error("Could not compress the image.");

  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg" });
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function AdminUnitsPage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [images, setImages] = useState<ImageEntry[]>([{ ...emptyImageEntry }]);
  const [saving, setSaving] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const fileInputs = useRef<(HTMLInputElement | null)[]>([]);

  const [buildingAddress, setBuildingAddress] = useState("");

  useEffect(() => {
    loadUnits();
    loadBuildingAddress();
    // Only run on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showMsg = (msg: string, isError = false) => {
    if (isError) {
      setError(msg);
      setTimeout(() => setError(""), 4000);
    } else {
      setSuccess(msg);
      setTimeout(() => setSuccess(""), 4000);
    }
  };

  const loadUnits = async () => {
    setLoading(true);
    try {
      // status=all bypasses the GET route's default "active"-only filter:
      // admins need to see inactive/archived units too.
      const res = await fetch("/api/units?status=all");
      const data = await res.json();
      if (data.success) {
        setUnits(data.data);
      } else {
        showMsg("Failed to load units.", true);
      }
    } catch {
      showMsg("Failed to load units.", true);
    } finally {
      setLoading(false);
    }
  };

  const loadBuildingAddress = async () => {
    try {
      const res = await fetch("/api/property-settings");
      const data = await res.json();
      // Adjust this line if your /api/property-settings response shape
      // differs from PropertySettings.address (street/estate/city/mapsUrl).
      const address = data?.data?.address ?? data?.address;
      if (address) {
        setBuildingAddress(
          [address.street, address.estate, address.city].filter(Boolean).join(", ")
        );
      }
    } catch {
      // non-fatal: the address note just stays empty
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    const next = type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
    setForm((prev) => ({ ...prev, [name]: next }));
  };

  // ---------------- IMAGE UPLOAD ----------------
  const handleImageUpload = async (file: File, index: number) => {
    setUploadingIndex(index);
    const previous = images[index] ?? { ...emptyImageEntry };

    const setSlot = (entry: ImageEntry) =>
      setImages((prev) => prev.map((img, i) => (i === index ? entry : img)));

    try {
      const compressed = await compressImage(file);

      const formData = new FormData();
      formData.append("files", compressed);

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json().catch(() => null);
      const uploadedUrl = data?.images?.[0]?.url;

      if (!res.ok || !data?.success || !uploadedUrl) {
        throw new Error(data?.message || data?.error || `Upload failed (HTTP ${res.status})`);
      }

      setSlot({ url: uploadedUrl, preview: uploadedUrl });
    } catch (err) {
      setSlot(previous);
      showMsg(err instanceof Error ? err.message : "Upload error", true);
    } finally {
      setUploadingIndex(null);
      const input = fileInputs.current[index];
      if (input) input.value = ""; // allows retrying the same file
    }
  };

  const handleUrlChange = (index: number, url: string) => {
    setImages((prev) => {
      const updated = [...prev];
      updated[index] = { url, preview: url };
      return updated;
    });
  };

  const addImageSlot = () => setImages((prev) => [...prev, { ...emptyImageEntry }]);
  const removeImageSlot = (index: number) =>
    setImages((prev) => prev.filter((_, i) => i !== index));

  // ---------------- HANDLE EDIT ----------------
  const handleEdit = (unit: Unit) => {
    setEditingUnit(unit);

    setForm({
      title: unit.title,
      description: unit.description,
      rentalType: unit.rentalType,
      bedrooms: String(unit.bedrooms ?? 2),
      pricePerMonth: unit.pricePerMonth ? String(unit.pricePerMonth) : "",
      furnished: unit.furnished ?? false,
      amenities: unit.amenities?.join(", ") || "",
      status: unit.status,
    });

    setImages(
      unit.images?.length
        ? unit.images.map((url) => ({ url, preview: url }))
        : [{ ...emptyImageEntry }]
    );

    setShowForm(true);
  };

  // ---------------- SUBMIT ----------------
  const handleSubmit = async () => {
    if (!form.title) return showMsg("Title is required.", true);
    if (!form.description) return showMsg("Description is required.", true);

    const needsMonthlyPrice = form.rentalType === "long_term" || form.rentalType === "mid_term";
    if (needsMonthlyPrice && !form.pricePerMonth) {
      return showMsg("Price per month is required for Long/Mid Term units.", true);
    }

    setSaving(true);

    const validImageUrls = images.map((img) => img.url).filter((url) => url.trim() !== "");

    const body = {
      title: form.title,
      description: form.description,
      rentalType: form.rentalType,
      bedrooms: Number(form.bedrooms),
      pricePerMonth: needsMonthlyPrice ? Number(form.pricePerMonth) : undefined,
      // furnished only means anything for long/mid term: short_term
      // furnishing lives on each Room instead.
      furnished: form.rentalType !== "short_term" ? form.furnished : undefined,
      amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
      images: validImageUrls,
      status: form.status,
    };

    try {
      const res = await fetch(
        editingUnit ? `/api/units/${editingUnit._id}` : "/api/units",
        {
          method: editingUnit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      const data = await res.json().catch(() => null);

      if (data?.success) {
        showMsg(editingUnit ? "Unit updated" : "Unit created");
        setShowForm(false);
        setEditingUnit(null);
        setForm(emptyForm);
        setImages([{ ...emptyImageEntry }]);
        loadUnits();
      } else {
        showMsg(data?.message || "Failed to save the unit.", true);
      }
    } catch {
      showMsg("Network error. Please try again.", true);
    } finally {
      setSaving(false);
    }
  };

  // DELETE soft-deletes by default (status -> "archived"), matching
  // /api/units/[id]'s behavior.
  const handleDelete = async (id: string) => {
    if (
      !confirm(
        "Archive this unit? It will stop appearing in listings, but its booking history is kept."
      )
    ) {
      return;
    }

    setDeletingId(id);

    try {
      const res = await fetch(`/api/units/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);

      if (!res.ok || data?.success === false) {
        showMsg(data?.message || "Could not archive the unit.", true);
      } else {
        showMsg("Unit archived");
        loadUnits();
      }
    } catch {
      showMsg("Network error. Please try again.", true);
    } finally {
      setDeletingId(null);
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingUnit(null);
    setForm(emptyForm);
    setImages([{ ...emptyImageEntry }]);
  };

  const showsMonthlyPrice = form.rentalType === "long_term" || form.rentalType === "mid_term";
  const showsFurnished = form.rentalType !== "short_term";

  return (
    <div>
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif font-normal text-3xl tracking-[-0.01em] text-[#1F3A34]">
            Units
          </h1>
          <p className="text-[#1F3A34]/70 text-sm mt-1">
            {units.length} unit{units.length !== 1 ? "s" : ""} total
          </p>
        </div>
        <button
          onClick={() => (showForm ? handleCancel() : setShowForm(true))}
          className="px-5 py-2.5 bg-[#B5532C] hover:opacity-90 text-white text-sm font-medium rounded-full transition shadow-sm"
        >
          {showForm ? "Cancel" : "+ Add Unit"}
        </button>
      </div>

      {/* ── Alerts ── */}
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

      {/* ── Form ── */}
      {showForm && (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/10 mb-8 overflow-hidden">
          <div className="bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">
            <h2 className="font-serif font-normal text-2xl tracking-[-0.01em] text-[#1F3A34]">
              {editingUnit ? "Edit unit" : "Add a new unit"}
            </h2>
            <p className="text-[#1F3A34]/70 text-sm mt-0.5">
              {editingUnit
                ? "Update unit details and images"
                : "Fill in the details to add a new unit"}
            </p>
          </div>

          <div className="p-6 space-y-8">
            {/* ── Basic Details ── */}
            <div>
              <h3 className={`${SECTION_TITLE_CLASS} mb-4`}>Unit details</h3>
              {buildingAddress && (
                <p className="text-xs text-[#1F3A34]/60 mb-4">
                  All units are in the same building: {buildingAddress}
                </p>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="title" className={LABEL_CLASS}>
                    Title <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="title"
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    placeholder="Spacious 2BR Apartment"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="rentalType" className={LABEL_CLASS}>
                    Rental type <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="rentalType"
                    name="rentalType"
                    value={form.rentalType}
                    onChange={handleChange}
                    disabled={Boolean(editingUnit)}
                    className={`${INPUT_CLASS} disabled:bg-[#F0E6D3]/50 disabled:text-[#1F3A34]/50`}
                  >
                    <option value="long_term">Long Term</option>
                    <option value="mid_term">Mid Term</option>
                    <option value="short_term">Short Term</option>
                  </select>
                  {editingUnit && (
                    <p className="text-xs text-[#1F3A34]/60 mt-1">
                      Rental type is fixed once a unit is created and can&apos;t be changed.
                    </p>
                  )}
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="description" className={LABEL_CLASS}>
                    Description <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Describe the unit..."
                    rows={3}
                    className={`${INPUT_CLASS} resize-none`}
                  />
                </div>

                <div>
                  <label htmlFor="bedrooms" className={LABEL_CLASS}>
                    Bedrooms
                  </label>
                  <input
                    id="bedrooms"
                    name="bedrooms"
                    type="number"
                    min={0}
                    value={form.bedrooms}
                    onChange={handleChange}
                    className={INPUT_CLASS}
                  />
                </div>

                {showsMonthlyPrice && (
                  <div>
                    <label htmlFor="pricePerMonth" className={LABEL_CLASS}>
                      Price per month ($) <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="pricePerMonth"
                      name="pricePerMonth"
                      type="number"
                      min={0}
                      value={form.pricePerMonth}
                      onChange={handleChange}
                      placeholder="1200"
                      className={INPUT_CLASS}
                    />
                  </div>
                )}

                {form.rentalType === "short_term" && (
                  <div className="md:col-span-2 p-4 bg-[#F0E6D3] border border-[#B5532C]/30 rounded-xl text-xs text-[#1F3A34]">
                    Short Term units aren&apos;t priced or booked directly. Pricing and
                    booking happen per room. Add rooms to this unit from the Rooms admin
                    page once it&apos;s created.
                  </div>
                )}

                <div className="md:col-span-2">
                  <label htmlFor="amenities" className={LABEL_CLASS}>
                    Amenities
                    <span className="text-[#1F3A34]/50 font-normal ml-1">
                      (comma separated)
                    </span>
                  </label>
                  <input
                    id="amenities"
                    name="amenities"
                    value={form.amenities}
                    onChange={handleChange}
                    placeholder="Free WiFi, Air Conditioning, Washer/Dryer"
                    className={INPUT_CLASS}
                  />
                </div>

                {showsFurnished && (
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
                        {form.rentalType === "long_term"
                          ? "Long Term is usually unfurnished. Check only if you're providing furniture"
                          : "Mid Term is usually furnished by the host"}
                      </p>
                    </div>
                  </div>
                )}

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
                    <option value="active">Active (visible in listings)</option>
                    <option value="inactive">Inactive (hidden)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>
            </div>

            {/* ── Images Section ── */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className={SECTION_TITLE_CLASS}>Unit photos</h3>
                  <p className="text-xs text-[#1F3A34]/60 mt-1">
                    Upload photos for this unit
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
                      <button
                        type="button"
                        onClick={() => fileInputs.current[index]?.click()}
                        aria-label={img.preview ? "Change photo" : "Upload photo"}
                        className="relative w-28 h-28 flex-shrink-0 rounded-xl overflow-hidden border-2 border-dashed border-[#1F3A34]/25 hover:border-[#B5532C] transition group bg-white"
                      >
                        {isPreviewable(img.preview) ? (
                          <>
                            <Image
                              src={img.preview.trim()}
                              alt="Unit photo"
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
                            <span className="text-xs text-center px-1">Click to upload</span>
                          </span>
                        )}

                        {uploadingIndex === index && (
                          <span className="absolute inset-0 bg-white/80 flex items-center justify-center">
                            <span className="w-6 h-6 border-2 border-[#B5532C] border-t-transparent rounded-full animate-spin" />
                          </span>
                        )}
                      </button>

                      <input
                        ref={(el) => {
                          fileInputs.current[index] = el;
                        }}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleImageUpload(file, index);
                        }}
                      />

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
                            onChange={(e) => handleUrlChange(index, e.target.value)}
                            placeholder="https://example.com/image.jpg"
                            className="w-full px-3 py-2 border border-[#1F3A34]/20 rounded-lg bg-white text-xs text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C]"
                          />
                        </div>
                        {img.url && (
                          <p className="text-xs text-[#1F3A34] font-medium">Photo added</p>
                        )}
                      </div>

                      {images.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeImageSlot(index)}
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

            {/* ── Form Actions ── */}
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
                ) : editingUnit ? (
                  "Update Unit"
                ) : (
                  "Create Unit"
                )}
              </button>
              <button
                onClick={handleCancel}
                className="px-6 py-2.5 border border-[#1F3A34]/20 text-[#1F3A34] hover:bg-[#F0E6D3]/60 text-sm font-medium rounded-full transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Units Table ── */}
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
      ) : units.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-[#1F3A34]/10">
          <h2 className="font-serif font-normal text-2xl text-[#1F3A34] mb-2">
            No units yet
          </h2>
          <p className="text-[#1F3A34]/70 mb-6">Add your first unit to get started.</p>
          <button
            onClick={() => setShowForm(true)}
            className="px-6 py-2.5 bg-[#B5532C] text-white text-sm font-medium rounded-full hover:opacity-90 transition"
          >
            + Add Unit
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="bg-[#1F3A34]">
                  {TABLE_HEADERS.map((header) => (
                    <th key={header} scope="col" className={TH_CLASS}>
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {units.map((unit) => {
                  const thumb = unit.images?.find(Boolean);

                  return (
                    <tr
                      key={unit._id}
                      className="border-b border-[#1F3A34]/15 last:border-b-0 hover:bg-[#FAF5EC] transition"
                    >
                      <td className={TD_CLASS}>
                        <div className="flex items-center gap-3">
                          <div className="relative w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 bg-[#F0E6D3]">
                            {thumb && isPreviewable(thumb) ? (
                              <Image
                                src={thumb.trim()}
                                alt={unit.title || "Unit photo"}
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
                            {unit.title || "Untitled unit"}
                          </p>
                        </div>
                      </td>

                      <td className={TD_CLASS}>
                        <span className="px-2.5 py-1 bg-[#1F3A34]/10 text-[#1F3A34] text-xs font-semibold rounded-full whitespace-nowrap">
                          {RENTAL_TYPE_LABEL[unit.rentalType]}
                        </span>
                      </td>

                      <td className={`${TD_CLASS} text-sm text-[#1F3A34] whitespace-nowrap`}>
                        {unit.rentalType === "short_term"
                          ? "Priced per room"
                          : `$${(unit.pricePerMonth ?? 0).toLocaleString()}/month`}
                      </td>

                      <td className={`${TD_CLASS} text-sm text-[#1F3A34]`}>
                        {unit.bedrooms}
                      </td>

                      <td className={TD_CLASS}>
                        <span
                          className={`px-2.5 py-1 text-xs font-semibold rounded-full ${STATUS_STYLE[unit.status]}`}
                        >
                          {unit.status.charAt(0).toUpperCase() + unit.status.slice(1)}
                        </span>
                      </td>

                      <td className={`${TD_CLASS} whitespace-nowrap`}>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEdit(unit)}
                            className="px-4 py-1.5 text-xs border border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#F0E6D3]/60 rounded-full transition font-medium"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(unit._id)}
                            disabled={deletingId === unit._id}
                            className="px-4 py-1.5 text-xs border border-red-200 text-red-600 hover:bg-red-50 rounded-full transition font-medium disabled:opacity-50"
                          >
                            {deletingId === unit._id ? "..." : "Archive"}
                          </button>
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