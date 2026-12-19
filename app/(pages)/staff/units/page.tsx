"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";

type RentalType = "long_term" | "mid_term" | "short_term";
type UnitStatus = "active" | "inactive" | "archived";

interface Unit {
  _id: string;
  Space_id?: string;
  Space_name: string;
  description: string;
  rentalType: RentalType;
  bedrooms: number;
  Minimum_Stay_Days: number;
  pricePerMonth?: number;
  currency: string;
  images: string[];
  amenities: string[];
  status: UnitStatus;
}

interface ImageEntry {
  url: string;
  preview: string;
}

interface UnitForm {
  Space_id: string;
  Space_name: string;
  description: string;
  rentalType: RentalType;
  bedrooms: string;
  Minimum_Stay_Days: string;
  pricePerMonth: string;
  currency: string;
  amenities: string;
  status: UnitStatus;
}

const RENTAL_TYPE_LABEL: Record<RentalType, string> = {
  long_term: "Long Term",
  mid_term: "Mid Term",
  short_term: "Short Term",
};

const STATUS_STYLE: Record<UnitStatus, string> = {
  active: "bg-[#1F3A34]/10 text-[#1F3A34]",
  inactive: "bg-[#D4BF9B]/30 text-[#6B4E16]",
  archived: "bg-[#1F3A34]/5 text-[#1F3A34]/60",
};

const INPUT_CLASS =
  "w-full px-4 py-2.5 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";

const LABEL_CLASS =
  "block text-sm font-medium text-[#1F3A34] mb-1";

const SECTION_TITLE_CLASS =
  "text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]";

const TH_CLASS =
  "px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[#D4BF9B] border-r border-white/15 last:border-r-0";

const TD_CLASS =
  "px-5 py-4 border-r border-[#1F3A34]/15 last:border-r-0";

const emptyForm: UnitForm = {
  Space_id: "",
  Space_name: "",
  description: "",
  rentalType: "long_term",
  bedrooms: "2",
  Minimum_Stay_Days: "1",
  pricePerMonth: "",
  currency: "USD",
  amenities: "",
  status: "active",
};

const emptyImage: ImageEntry = {
  url: "",
  preview: "",
};

function isPreviewable(src: string): boolean {
  const value = src.trim();

  if (!value) return false;
  if (value.startsWith("/")) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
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
      "This image format cannot be read. Please use JPG, PNG or WebP."
    );
  }

  const scale = Math.min(
    1,
    maxSide / Math.max(bitmap.width, bitmap.height)
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const context = canvas.getContext("2d");

  if (!context) {
    bitmap.close();
    throw new Error("Could not process the image.");
  }

  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality)
  );

  if (!blob) {
    throw new Error("Could not compress the image.");
  }

  const filename = file.name.replace(/\.[^.]+$/, "") + ".jpg";

  return new File([blob], filename, {
    type: "image/jpeg",
  });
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

export default function AdminUnitsPage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);

  const [form, setForm] = useState<UnitForm>(emptyForm);
  const [images, setImages] = useState<ImageEntry[]>([{ ...emptyImage }]);

  const [saving, setSaving] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [buildingAddress, setBuildingAddress] = useState("");

  const [statusFilter, setStatusFilter] = useState("all");

  const fileInputs = useRef<(HTMLInputElement | null)[]>([]);

  const showMsg = useCallback((message: string, isError = false) => {
    if (isError) {
      setError(message);
      setSuccess("");
      window.setTimeout(() => setError(""), 5000);
    } else {
      setSuccess(message);
      setError("");
      window.setTimeout(() => setSuccess(""), 4000);
    }
  }, []);

  // --------------------------------------------------
  // LOAD UNITS
  // --------------------------------------------------

  const loadUnits = useCallback(async () => {
    setLoading(true);

    try {
      const res = await fetch("/api/units?status=all", {
        cache: "no-store",
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to load Units");
      }

      setUnits(data.data || []);
    } catch (err) {
      showMsg(
        err instanceof Error ? err.message : "Failed to load Units",
        true
      );
    } finally {
      setLoading(false);
    }
  }, [showMsg]);

  const loadBuildingAddress = async () => {
    try {
      const res = await fetch("/api/property-settings");
      const data = await res.json();

      const address = data?.data?.address ?? data?.address;

      if (address) {
        setBuildingAddress(
          [
            address.street,
            address.estate,
            address.city,
          ]
            .filter(Boolean)
            .join(", ")
        );
      }
    } catch {
      // Address is optional.
    }
  };

  useEffect(() => {
    loadUnits();
    loadBuildingAddress();
  }, [loadUnits]);

  // --------------------------------------------------
  // FORM HANDLING
  // --------------------------------------------------

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const resetForm = () => {
    setForm({ ...emptyForm });
    setImages([{ ...emptyImage }]);
    setEditingUnit(null);
    setShowForm(false);
    fileInputs.current = [];
  };

  const handleCancel = () => {
    if (saving || uploadingIndex !== null) return;
    resetForm();
  };

  // --------------------------------------------------
  // IMAGE UPLOAD
  // --------------------------------------------------

  const handleImageUpload = async (file: File, index: number) => {
    if (!file.type.startsWith("image/")) {
      showMsg("Please select an image file.", true);
      return;
    }

    setUploadingIndex(index);

    const previous = images[index] ?? { ...emptyImage };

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

      setImages((previousImages) =>
        previousImages.map((image, i) =>
          i === index
            ? { url: uploadedUrl, preview: uploadedUrl }
            : image
        )
      );

      showMsg("Image uploaded successfully.");
    } catch (err) {
      setImages((previousImages) =>
        previousImages.map((image, i) =>
          i === index ? previous : image
        )
      );

      showMsg(
        err instanceof Error ? err.message : "Image upload failed",
        true
      );
    } finally {
      setUploadingIndex(null);

      const input = fileInputs.current[index];
      if (input) input.value = "";
    }
  };

  const handleUrlChange = (index: number, url: string) => {
    setImages((previous) => {
      const updated = [...previous];

      updated[index] = {
        url,
        preview: url,
      };

      return updated;
    });
  };

  const addImageSlot = () => {
    setImages((previous) => [...previous, { ...emptyImage }]);
  };

  const removeImageSlot = (index: number) => {
    setImages((previous) => previous.filter((_, i) => i !== index));

    fileInputs.current.splice(index, 1);
  };

  // --------------------------------------------------
  // EDIT UNIT
  // --------------------------------------------------

  const handleEdit = (unit: Unit) => {
    setEditingUnit(unit);

    setForm({
      Space_id: unit.Space_id || "",
      Space_name: unit.Space_name || "",
      description: unit.description || "",
      rentalType: unit.rentalType,
      bedrooms: String(unit.bedrooms ?? 0),
      Minimum_Stay_Days: String(unit.Minimum_Stay_Days ?? 1),
      pricePerMonth:
        unit.pricePerMonth !== undefined
          ? String(unit.pricePerMonth)
          : "",
      currency: unit.currency || "USD",
      amenities: unit.amenities?.join(", ") || "",
      status: unit.status,
    });

    setImages(
      unit.images?.length
        ? unit.images.map((url) => ({
            url,
            preview: url,
          }))
        : [{ ...emptyImage }]
    );

    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // --------------------------------------------------
  // CREATE / UPDATE UNIT
  // --------------------------------------------------

  const handleSubmit = async () => {
    if (!form.Space_name.trim()) {
      showMsg("Unit name is required.", true);
      return;
    }

    if (!form.description.trim()) {
      showMsg("Unit description is required.", true);
      return;
    }

    const bedrooms = Number(form.bedrooms);
    const minimumStay = Number(form.Minimum_Stay_Days);

    if (!Number.isInteger(bedrooms) || bedrooms < 0) {
      showMsg("Bedrooms must be a non-negative whole number.", true);
      return;
    }

    if (!Number.isInteger(minimumStay) || minimumStay < 1) {
      showMsg("Minimum stay must be at least one day.", true);
      return;
    }

    const needsMonthlyPrice =
      form.rentalType === "long_term" ||
      form.rentalType === "mid_term";

    const monthlyPrice = Number(form.pricePerMonth);

    if (
      needsMonthlyPrice &&
      (!form.pricePerMonth ||
        !Number.isFinite(monthlyPrice) ||
        monthlyPrice <= 0)
    ) {
      showMsg(
        "A valid monthly price is required for Long Term and Mid Term Units.",
        true
      );
      return;
    }

    setSaving(true);

    const validImageUrls = images
      .map((image) => image.url.trim())
      .filter(Boolean);

    const body = {
      Space_id: form.Space_id.trim() || undefined,
      Space_name: form.Space_name.trim(),
      description: form.description.trim(),
      rentalType: form.rentalType,
      bedrooms,
      Minimum_Stay_Days: minimumStay,
      currency: form.currency,
      pricePerMonth: needsMonthlyPrice ? monthlyPrice : undefined,
      amenities: form.amenities
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      images: validImageUrls,
      status: form.status,
    };

    try {
      const res = await fetch(
        editingUnit
          ? `/api/units/${editingUnit._id}`
          : "/api/units",
        {
          method: editingUnit ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            editingUnit ? { ...body, rentalType: undefined } : body
          ),
        }
      );

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        throw new Error(
          data?.message || "Failed to save the Unit."
        );
      }

      showMsg(
        editingUnit
          ? "Unit updated successfully."
          : "Unit created successfully."
      );

      resetForm();
      await loadUnits();
    } catch (err) {
      showMsg(
        err instanceof Error ? err.message : "Network error. Please try again.",
        true
      );
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // ARCHIVE UNIT
  // --------------------------------------------------

  const handleArchive = async (unit: Unit) => {
    const confirmed = window.confirm(
      `Archive "${unit.Space_name}"?\n\nThe Unit will no longer appear in normal listings. Its Rooms will also be deactivated, but booking history will be preserved.`
    );

    if (!confirmed) return;

    setDeletingId(unit._id);

    try {
      const res = await fetch(`/api/units/${unit._id}`, {
        method: "DELETE",
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        throw new Error(data?.message || "Could not archive the Unit.");
      }

      showMsg("Unit archived successfully.");
      await loadUnits();
    } catch (err) {
      showMsg(
        err instanceof Error ? err.message : "Failed to archive Unit.",
        true
      );
    } finally {
      setDeletingId(null);
    }
  };

  // --------------------------------------------------
  // RESTORE UNIT
  // --------------------------------------------------

  const handleRestore = async (unit: Unit) => {
    const confirmed = window.confirm(
      `Restore "${unit.Space_name}"?\n\nThe Unit will become active again. Its Rooms will remain inactive until individually reactivated.`
    );

    if (!confirmed) return;

    setRestoringId(unit._id);

    try {
      const res = await fetch(`/api/units/${unit._id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "active",
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        throw new Error(data?.message || "Could not restore the Unit.");
      }

      showMsg("Unit restored successfully.");
      await loadUnits();
    } catch (err) {
      showMsg(
        err instanceof Error ? err.message : "Failed to restore Unit.",
        true
      );
    } finally {
      setRestoringId(null);
    }
  };

  // --------------------------------------------------
  // PERMANENT DELETE
  // --------------------------------------------------

  const handlePermanentDelete = async (unit: Unit) => {
    const confirmed = window.confirm(
      `PERMANENTLY DELETE "${unit.Space_name}"?\n\nThis will delete the Unit and all its Rooms. This action cannot be undone. It will only succeed if neither the Unit nor any of its Rooms has booking history.`
    );

    if (!confirmed) return;

    // Require a second confirmation for irreversible deletion.
    const secondConfirmation = window.confirm(
      "Are you absolutely sure? This action cannot be reversed."
    );

    if (!secondConfirmation) return;

    setDeletingId(unit._id);

    try {
      const res = await fetch(
        `/api/units/${unit._id}?permanent=true`,
        {
          method: "DELETE",
        }
      );

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        throw new Error(
          data?.message ||
            "Permanent deletion failed. The Unit may have booking history."
        );
      }

      showMsg("Unit and its Rooms permanently deleted.");
      await loadUnits();
    } catch (err) {
      showMsg(
        err instanceof Error
          ? err.message
          : "Failed to permanently delete Unit.",
        true
      );
    } finally {
      setDeletingId(null);
    }
  };

  // --------------------------------------------------
  // FILTERED UNITS AND COUNTS
  // --------------------------------------------------

  const filteredUnits = units.filter((unit) => {
    if (statusFilter === "all") return true;
    return unit.status === statusFilter;
  });

  const activeCount = units.filter(
    (unit) => unit.status === "active"
  ).length;

  const inactiveCount = units.filter(
    (unit) => unit.status === "inactive"
  ).length;

  const archivedCount = units.filter(
    (unit) => unit.status === "archived"
  ).length;

  const showsMonthlyPrice =
    form.rentalType === "long_term" ||
    form.rentalType === "mid_term";

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div>
      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif font-normal text-3xl text-[#1F3A34]">
            Units
          </h1>

          <p className="text-[#1F3A34]/70 text-sm mt-1">
            Manage your rental properties and accommodation units.
          </p>
        </div>

        <button
          onClick={() => {
            if (showForm) {
              handleCancel();
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
          className="px-5 py-2.5 bg-[#B5532C] hover:opacity-90 text-white text-sm font-medium rounded-full transition shadow-sm"
        >
          {showForm ? "Cancel" : "+ Add Unit"}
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

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/60 uppercase tracking-wider">
            Total Units
          </p>
          <p className="text-2xl font-semibold text-[#1F3A34] mt-2">
            {units.length}
          </p>
        </div>

        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/60 uppercase tracking-wider">
            Active
          </p>
          <p className="text-2xl font-semibold text-[#1F3A34] mt-2">
            {activeCount}
          </p>
        </div>

        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/60 uppercase tracking-wider">
            Inactive
          </p>
          <p className="text-2xl font-semibold text-[#6B4E16] mt-2">
            {inactiveCount}
          </p>
        </div>

        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/60 uppercase tracking-wider">
            Archived
          </p>
          <p className="text-2xl font-semibold text-[#1F3A34]/50 mt-2">
            {archivedCount}
          </p>
        </div>
      </div>

      {/* UNIT FORM */}
      {showForm && (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/10 mb-8 overflow-hidden">
          <div className="bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">
            <h2 className="font-serif font-normal text-2xl text-[#1F3A34]">
              {editingUnit ? "Edit Unit" : "Add a New Unit"}
            </h2>

            <p className="text-[#1F3A34]/70 text-sm mt-1">
              {editingUnit
                ? "Update the property details."
                : "Enter the details of the new property."}
            </p>
          </div>

          <div className="p-6 space-y-8">
            {/* BASIC DETAILS */}
            <section>
              <h3 className={`${SECTION_TITLE_CLASS} mb-4`}>
                Unit details
              </h3>

              {buildingAddress && (
                <p className="text-xs text-[#1F3A34]/60 mb-4">
                  Building address: {buildingAddress}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="Space_name" className={LABEL_CLASS}>
                    Unit name <span className="text-red-600">*</span>
                  </label>

                  <input
                    id="Space_name"
                    name="Space_name"
                    value={form.Space_name}
                    onChange={handleChange}
                    placeholder="Apartment"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="Space_id" className={LABEL_CLASS}>
                    Unit reference ID
                  </label>

                  <input
                    id="Space_id"
                    name="Space_id"
                    value={form.Space_id}
                    onChange={handleChange}
                    placeholder="e.g. G01"
                    className={INPUT_CLASS}
                  />

                  <p className="text-xs text-[#1F3A34]/50 mt-1">
                    Optional unique reference for this Unit.
                  </p>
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
                    className={`${INPUT_CLASS} disabled:bg-[#F0E6D3]/50`}
                  >
                    <option value="long_term">Long Term</option>
                    <option value="mid_term">Mid Term</option>
                    <option value="short_term">Short Term</option>
                  </select>

                  {editingUnit && (
                    <p className="text-xs text-[#1F3A34]/60 mt-1">
                      Rental type cannot be changed after creation.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="bedrooms" className={LABEL_CLASS}>
                    Number of bedrooms
                  </label>

                  <input
                    id="bedrooms"
                    name="bedrooms"
                    type="number"
                    min={0}
                    step={1}
                    value={form.bedrooms}
                    onChange={handleChange}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="Minimum_Stay_Days"
                    className={LABEL_CLASS}
                  >
                    Minimum stay (days)
                  </label>

                  <input
                    id="Minimum_Stay_Days"
                    name="Minimum_Stay_Days"
                    type="number"
                    min={1}
                    step={1}
                    value={form.Minimum_Stay_Days}
                    onChange={handleChange}
                    className={INPUT_CLASS}
                  />

                  <p className="text-xs text-[#1F3A34]/50 mt-1">
                    Minimum booking duration, measured in days.
                  </p>
                </div>

                {showsMonthlyPrice && (
                  <div>
                    <label htmlFor="pricePerMonth" className={LABEL_CLASS}>
                      Monthly price{" "}
                      <span className="text-red-600">*</span>
                    </label>

                    <input
                      id="pricePerMonth"
                      name="pricePerMonth"
                      type="number"
                      min={0}
                      step="0.01"
                      value={form.pricePerMonth}
                      onChange={handleChange}
                      placeholder="1200"
                      className={INPUT_CLASS}
                    />
                  </div>
                )}

                {showsMonthlyPrice && (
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
                )}

                {form.rentalType === "short_term" && (
                  <div className="md:col-span-2 p-4 bg-[#F0E6D3] border border-[#B5532C]/30 rounded-xl">
                    <p className="text-sm font-semibold text-[#1F3A34] mb-1">
                      Short-term Unit pricing
                    </p>

                    <p className="text-xs leading-relaxed text-[#1F3A34]/80">
                      This Unit is a parent property. It is not booked or
                      priced directly. Create the individual Rooms from
                      the Rooms admin page and assign each Room its own
                      monthly price and currency.
                    </p>
                  </div>
                )}

                <div className="md:col-span-2">
                  <label htmlFor="description" className={LABEL_CLASS}>
                    Description <span className="text-red-600">*</span>
                  </label>

                  <textarea
                    id="description"
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Describe the property, its location and facilities..."
                    rows={4}
                    className={`${INPUT_CLASS} resize-y`}
                  />
                </div>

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
                    placeholder="Free WiFi, Parking, Security, Water"
                    className={INPUT_CLASS}
                  />
                </div>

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
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>
            </section>

            {/* IMAGES */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className={SECTION_TITLE_CLASS}>Unit photos</h3>
                  <p className="text-xs text-[#1F3A34]/60 mt-1">
                    Upload or paste image URLs for this property.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addImageSlot}
                  className="px-4 py-2 text-xs bg-[#B5532C]/10 text-[#B5532C] hover:bg-[#B5532C]/20 border border-[#B5532C]/20 rounded-full transition font-medium"
                >
                  + Add Photo
                </button>
              </div>

              <div className="space-y-4">
                {images.map((image, index) => (
                  <div
                    key={index}
                    className="border border-[#1F3A34]/10 rounded-2xl p-4 bg-[#FAF5EC]"
                  >
                    <div className="flex items-start gap-4">
                      <button
                        type="button"
                        onClick={() =>
                          fileInputs.current[index]?.click()
                        }
                        aria-label={
                          image.preview ? "Change photo" : "Upload photo"
                        }
                        className="relative w-28 h-28 flex-shrink-0 rounded-xl overflow-hidden border-2 border-dashed border-[#1F3A34]/25 hover:border-[#B5532C] transition bg-white"
                      >
                        {isPreviewable(image.preview) ? (
                          <>
                            <Image
                              src={image.preview.trim()}
                              alt="Unit photo"
                              fill
                              sizes="112px"
                              unoptimized
                              className="object-cover"
                            />

                            <span className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 transition flex items-center justify-center text-white text-xs">
                              Change
                            </span>
                          </>
                        ) : (
                          <span className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#1F3A34]/50">
                            <ImageIcon />
                            <span className="text-xs text-center px-1">
                              Upload photo
                            </span>
                          </span>
                        )}

                        {uploadingIndex === index && (
                          <span className="absolute inset-0 bg-white/80 flex items-center justify-center">
                            <span className="w-6 h-6 border-2 border-[#B5532C] border-t-transparent rounded-full animate-spin" />
                          </span>
                        )}
                      </button>

                      <input
                        ref={(element) => {
                          fileInputs.current[index] = element;
                        }}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];

                          if (file) {
                            handleImageUpload(file, index);
                          }
                        }}
                      />

                      <div className="flex-1 min-w-0">
                        <label
                          htmlFor={`image-url-${index}`}
                          className="block text-xs font-medium text-[#1F3A34]/70 mb-1"
                        >
                          Or paste image URL
                        </label>

                        <input
                          id={`image-url-${index}`}
                          type="text"
                          value={image.url}
                          onChange={(event) =>
                            handleUrlChange(index, event.target.value)
                          }
                          placeholder="https://example.com/image.jpg"
                          className="w-full px-3 py-2 border border-[#1F3A34]/20 rounded-lg bg-white text-xs text-[#1F3A34] focus:outline-none focus:ring-2 focus:ring-[#B5532C]"
                        />

                        {image.url && (
                          <p className="text-xs text-[#1F3A34] mt-2">
                            Image added
                          </p>
                        )}
                      </div>

                      {images.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeImageSlot(index)}
                          className="px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* FORM ACTIONS */}
            <div className="flex flex-wrap gap-3 pt-4 border-t border-[#1F3A34]/10">
              <button
                type="button"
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
                type="button"
                onClick={handleCancel}
                disabled={saving || uploadingIndex !== null}
                className="px-6 py-2.5 border border-[#1F3A34]/20 text-[#1F3A34] hover:bg-[#F0E6D3]/60 text-sm font-medium rounded-full transition disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UNIT TABLE */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="font-serif text-xl text-[#1F3A34]">
          All Units
        </h2>

        <div className="flex items-center gap-2">
          <label
            htmlFor="statusFilter"
            className="text-xs text-[#1F3A34]/60"
          >
            Filter:
          </label>

          <select
            id="statusFilter"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="px-3 py-2 border border-[#1F3A34]/20 rounded-lg text-sm text-[#1F3A34] bg-white"
          >
            <option value="all">All Units</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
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
      ) : filteredUnits.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-[#1F3A34]/10">
          <h2 className="font-serif text-2xl text-[#1F3A34] mb-2">
            No Units found
          </h2>

          <p className="text-[#1F3A34]/70 text-sm">
            {statusFilter === "all"
              ? "Add your first Unit to get started."
              : `There are no ${statusFilter} Units.`}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px] border-collapse text-left">
              <thead>
                <tr className="bg-[#1F3A34]">
                  {[
                    "Unit",
                    "Type",
                    "Monthly Price",
                    "Bedrooms",
                    "Minimum Stay",
                    "Status",
                    "Actions",
                  ].map((header) => (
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
                {filteredUnits.map((unit) => {
                  const thumbnail = unit.images?.find(Boolean);

                  return (
                    <tr
                      key={unit._id}
                      className="border-b border-[#1F3A34]/15 last:border-b-0 hover:bg-[#FAF5EC] transition"
                    >
                      <td className={TD_CLASS}>
                        <div className="flex items-center gap-3">
                          <div className="relative w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-[#F0E6D3]">
                            {thumbnail && isPreviewable(thumbnail) ? (
                              <Image
                                src={thumbnail.trim()}
                                alt={unit.Space_name || "Unit photo"}
                                fill
                                sizes="56px"
                                unoptimized
                                className="object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#1F3A34]/40">
                                <ImageIcon className="w-5 h-5" />
                              </div>
                            )}
                          </div>

                          <div>
                            <p className="text-sm font-medium text-[#1F3A34]">
                              {unit.Space_name || "Untitled Unit"}
                            </p>

                            {unit.Space_id && (
                              <p className="text-xs text-[#1F3A34]/50 mt-1">
                                {unit.Space_id}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className={TD_CLASS}>
                        <span className="px-2.5 py-1 bg-[#1F3A34]/10 text-[#1F3A34] text-xs font-semibold rounded-full whitespace-nowrap">
                          {RENTAL_TYPE_LABEL[unit.rentalType]}
                        </span>
                      </td>

                      <td className={`${TD_CLASS} text-sm text-[#1F3A34] whitespace-nowrap`}>
                        {unit.rentalType === "short_term"
                          ? "Room-level pricing"
                          : `${unit.currency || "USD"} ${(
                              unit.pricePerMonth ?? 0
                            ).toLocaleString()}/month`}
                      </td>

                      <td className={`${TD_CLASS} text-sm text-[#1F3A34]`}>
                        {unit.bedrooms}
                      </td>

                      <td className={`${TD_CLASS} text-sm text-[#1F3A34]`}>
                        {unit.Minimum_Stay_Days ?? 1} days
                      </td>

                      <td className={TD_CLASS}>
                        <span
                          className={`px-2.5 py-1 text-xs font-semibold rounded-full ${STATUS_STYLE[unit.status]}`}
                        >
                          {unit.status.charAt(0).toUpperCase() +
                            unit.status.slice(1)}
                        </span>
                      </td>

                      <td className={`${TD_CLASS} whitespace-nowrap`}>
                        <div className="flex flex-row flex-nowrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(unit)}
                            disabled={deletingId === unit._id || restoringId === unit._id}
                            className="inline-flex items-center justify-center h-8 px-3 rounded-full border text-xs font-medium transition disabled:opacity-50 disabled:cursor-not-allowed border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white"
                          >
                            Edit
                          </button>

                          {unit.status !== "archived" && (
                            <button
                              type="button"
                              onClick={() => handleArchive(unit)}
                              disabled={deletingId === unit._id || restoringId === unit._id}
                              className="inline-flex items-center justify-center h-8 px-3 rounded-full border text-xs font-medium transition disabled:opacity-50 disabled:cursor-not-allowed border-[#B5532C]/30 text-[#B5532C] hover:bg-[#B5532C] hover:text-white"
                            >
                              Archive
                            </button>
                          )}

                          {unit.status !== "active" && (
                            <button
                              type="button"
                              onClick={() => handleRestore(unit)}
                              disabled={deletingId === unit._id || restoringId === unit._id}
                              className="inline-flex items-center justify-center h-8 px-3 rounded-full border text-xs font-medium transition disabled:opacity-50 disabled:cursor-not-allowed border-[#1F3A34]/25 bg-[#1F3A34]/5 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white"
                            >
                              {restoringId === unit._id ? "Restoring..." : "Restore"}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handlePermanentDelete(unit)}
                            disabled={deletingId === unit._id || restoringId === unit._id}
                            className="inline-flex items-center justify-center h-8 px-3 rounded-full border text-xs font-medium transition disabled:opacity-50 disabled:cursor-not-allowed border-red-200 text-red-600 hover:bg-red-600 hover:text-white"
                          >
                            {deletingId === unit._id ? "Working..." : "Delete"}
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

      <p className="text-xs text-[#1F3A34]/50 mt-4">
        Permanent deletion is blocked when a Unit or any of its Rooms has
        booking history. Archive the Unit instead to preserve those records.
      </p>
    </div>
  );
}