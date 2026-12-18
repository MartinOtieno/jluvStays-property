"use client";
import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import toast, { Toaster } from "react-hot-toast";

// ─── Types ────────────────────────────────────────────────────────────────────
type TabKey = "general" | "contact" | "address" | "hours" | "social" | "branding" | "photos" | "highlights" | "rules" | "nearby";
interface BusinessHour { day: string; open: boolean; from: string; to: string; }
interface BuildingPhoto { src: string; label: string; }
interface Highlight { icon: string; title: string; description: string; }
interface NearbyPlace { icon: string; label: string; value: string; }
interface Settings {
  name: string; tagline: string; description: string;
  logo: string; primaryColor: string;
  phone: string; email: string; whatsapp: string;
  street: string; estate: string; city: string; mapsUrl: string;
  businessHours: BusinessHour[];
  facebook: string; instagram: string; twitter: string; tiktok: string;
  buildingPhotos: BuildingPhoto[];
  highlights: Highlight[];
  rules: string[];
  nearbyPlaces: NearbyPlace[];
}

const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const DEFAULT: Settings = {
  name: "JluvStays", tagline: "", description: "",
  logo: "", primaryColor: "#7A1B0F",
  phone: "", email: "", whatsapp: "",
  street: "", estate: "", city: "Chicago", mapsUrl: "",
  businessHours: DAYS.map(day => ({ day, open: !["Saturday","Sunday"].includes(day), from: "08:00", to: "17:00" })),
  facebook: "", instagram: "", twitter: "", tiktok: "",
  buildingPhotos: [], highlights: [], rules: [], nearbyPlaces: [],
};

// ─── Icons ────────────────────────────────────────────────────────────────────
const Icons = {
  Save: () => <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>,
  Plus: () => <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M12 5v14M5 12h14"/></svg>,
  Trash: () => <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>,
  Upload: () => <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0018 9h-1.26A8 8 0 103 16.3"/></svg>,
  Spinner: () => <svg className="animate-spin" width="15" height="15" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/></svg>,
};

// ─── Tab config ───────────────────────────────────────────────────────────────
const TABS: { key: TabKey; label: string; group: string }[] = [
  { key: "general", label: "General", group: "Property" },
  { key: "contact", label: "Contact", group: "Property" },
  { key: "address", label: "Address", group: "Property" },
  { key: "hours", label: "Hours", group: "Property" },
  { key: "social", label: "Social Media", group: "Property" },
  { key: "branding", label: "Branding", group: "Property" },
  { key: "photos", label: "Photos", group: "Content" },
  { key: "highlights", label: "Highlights", group: "Content" },
  { key: "rules", label: "House Rules", group: "Content" },
  { key: "nearby", label: "Nearby Places", group: "Content" },
];

// ─── Style tokens (shared with the Units admin page) ──────────────────────────
const INPUT_CLASS = "w-full px-4 py-2.5 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";
const TIME_CLASS = "px-3 py-2 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";
const SECTION_TITLE_CLASS = "text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5532C] focus-visible:ring-offset-2";
const PILL_BTN = `inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full border text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;
const ICON_BTN = `w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 text-[#1F3A34]/60 hover:text-red-600 hover:bg-red-50 transition ${FOCUS}`;
const ROW_CLASS = "p-4 bg-[#FAF5EC] border border-[#1F3A34]/10 rounded-2xl";
const EMPTY_CLASS = "py-10 px-6 text-center border-2 border-dashed border-[#1F3A34]/20 rounded-2xl bg-[#FAF5EC]";

// ─── Helpers ──────────────────────────────────────────────────────────────────
function Label({ children, hint, htmlFor }: { children: React.ReactNode; hint?: string; htmlFor?: string }) {
  return (
    <div className="mb-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-[#1F3A34]">{children}</label>
      {hint && <p className="text-xs text-[#1F3A34]/70 mt-0.5">{hint}</p>}
    </div>
  );
}

function Panel({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/10 overflow-hidden">
      <div className="bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">
        <h2 className="font-serif font-normal text-2xl text-[#1F3A34]">{title}</h2>
        {description && <p className="text-[#1F3A34]/70 text-sm mt-1">{description}</p>}
      </div>
      <div className="p-6 space-y-6">{children}</div>
    </section>
  );
}

// ─── Cloudinary upload ────────────────────────────────────────────────────────
async function uploadToCloudinary(file: File): Promise<string> {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const preset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
  if (!cloudName || !preset) {
    console.error("Missing Cloudinary env variables");
    throw new Error("Cloudinary not configured");
  }
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", preset);
  fd.append("folder", "jluvstays/property");
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    { method: "POST", body: fd }
  );
  const data = await res.json();
  if (!res.ok) {
    console.error("Cloudinary error:", data);
    throw new Error(data.error?.message || "Upload failed");
  }
  return data.secure_url;
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function PropertySettingsPage() {
  const [tab, setTab] = useState<TabKey>("general");
  const [settings, setSettings] = useState<Settings>(DEFAULT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const logoRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  // ── Load ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    fetch("/api/property-settings")
      .then(r => r.json())
      .then(({ success, data: d }) => {
        if (!success || !d) return;
        setSettings({
          name: d.name ?? DEFAULT.name,
          tagline: d.tagline ?? "",
          description: d.description ?? "",
          logo: d.logo ?? "",
          primaryColor: d.primaryColor ?? "#7A1B0F",
          phone: d.phone ?? "",
          email: d.email ?? "",
          whatsapp: d.whatsapp ?? "",
          street: d.address?.street ?? "",
          estate: d.address?.estate ?? "",
          city: d.address?.city ?? "Chicago",
          mapsUrl: d.address?.mapsUrl ?? "",
          businessHours: d.businessHours?.length ? d.businessHours : DEFAULT.businessHours,
          facebook: d.social?.facebook ?? "",
          instagram: d.social?.instagram ?? "",
          twitter: d.social?.twitter ?? "",
          tiktok: d.social?.tiktok ?? "",
          buildingPhotos: d.buildingPhotos ?? [],
          highlights: d.highlights ?? [],
          rules: d.rules ?? [],
          nearbyPlaces: d.nearbyPlaces ?? [],
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // ── Save ───────────────────────────────────────────────────────────────────
  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/property-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: settings.name, tagline: settings.tagline, description: settings.description,
          logo: settings.logo, primaryColor: settings.primaryColor,
          phone: settings.phone, email: settings.email, whatsapp: settings.whatsapp,
          address: { street: settings.street, estate: settings.estate, city: settings.city, mapsUrl: settings.mapsUrl },
          businessHours: settings.businessHours,
          social: { facebook: settings.facebook, instagram: settings.instagram, twitter: settings.twitter, tiktok: settings.tiktok },
          buildingPhotos: settings.buildingPhotos,
          highlights: settings.highlights,
          rules: settings.rules,
          nearbyPlaces: settings.nearbyPlaces,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message ?? "Save failed");
      toast.success("Settings saved successfully.");
    } catch (e: any) {
      toast.error(e.message ?? "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  // ── Field helpers ──────────────────────────────────────────────────────────
  const set = (field: keyof Settings) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setSettings(p => ({ ...p, [field]: e.target.value }));

  function setHour(i: number, field: keyof BusinessHour, value: string | boolean) {
    setSettings(p => {
      const h = [...p.businessHours];
      h[i] = { ...h[i], [field]: value };
      return { ...p, businessHours: h };
    });
  }

  // ── Logo upload ────────────────────────────────────────────────────────────
  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Logo must be under 5 MB."); return; }
    setUploading(true);
    try {
      const url = await uploadToCloudinary(file);
      setSettings(p => ({ ...p, logo: url }));
      toast.success("Logo uploaded.");
    } catch { toast.error("Logo upload failed."); }
    finally { setUploading(false); }
  }

  // ── Building photo upload ──────────────────────────────────────────────────
  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = await Promise.all(files.map(uploadToCloudinary));
      const newPhotos: BuildingPhoto[] = urls.map(src => ({ src, label: "" }));
      setSettings(p => ({ ...p, buildingPhotos: [...p.buildingPhotos, ...newPhotos] }));
      toast.success(`${urls.length} photo${urls.length > 1 ? "s" : ""} uploaded.`);
    } catch { toast.error("Photo upload failed."); }
    finally { setUploading(false); if (photoRef.current) photoRef.current.value = ""; }
  }

  function updatePhoto(i: number, label: string) {
    setSettings(p => { const a = [...p.buildingPhotos]; a[i] = { ...a[i], label }; return { ...p, buildingPhotos: a }; });
  }
  function removePhoto(i: number) {
    setSettings(p => ({ ...p, buildingPhotos: p.buildingPhotos.filter((_, idx) => idx !== i) }));
  }

  // ── Highlights ─────────────────────────────────────────────────────────────
  function addHighlight() {
    setSettings(p => ({ ...p, highlights: [...p.highlights, { icon: "⭐", title: "", description: "" }] }));
  }
  function updateHighlight(i: number, field: keyof Highlight, value: string) {
    setSettings(p => { const a = [...p.highlights]; a[i] = { ...a[i], [field]: value }; return { ...p, highlights: a }; });
  }
  function removeHighlight(i: number) {
    setSettings(p => ({ ...p, highlights: p.highlights.filter((_, idx) => idx !== i) }));
  }

  // ── Rules ──────────────────────────────────────────────────────────────────
  function addRule() { setSettings(p => ({ ...p, rules: [...p.rules, ""] })); }
  function updateRule(i: number, v: string) {
    setSettings(p => { const a = [...p.rules]; a[i] = v; return { ...p, rules: a }; });
  }
  function removeRule(i: number) { setSettings(p => ({ ...p, rules: p.rules.filter((_, idx) => idx !== i) })); }

  // ── Nearby places ──────────────────────────────────────────────────────────
  function addNearby() {
    setSettings(p => ({ ...p, nearbyPlaces: [...p.nearbyPlaces, { icon: "📍", label: "", value: "" }] }));
  }
  function updateNearby(i: number, field: keyof NearbyPlace, value: string) {
    setSettings(p => { const a = [...p.nearbyPlaces]; a[i] = { ...a[i], [field]: value }; return { ...p, nearbyPlaces: a }; });
  }
  function removeNearby(i: number) {
    setSettings(p => ({ ...p, nearbyPlaces: p.nearbyPlaces.filter((_, idx) => idx !== i) }));
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-6 animate-pulse max-w-4xl">
        <div className="h-9 w-64 bg-[#1F3A34]/10 rounded-lg" />
        <div className="h-24 bg-[#1F3A34]/10 rounded-2xl" />
        <div className="h-72 bg-[#1F3A34]/10 rounded-2xl" />
      </div>
    );
  }

  const groups = Array.from(new Set(TABS.map(t => t.group)));

  return (
    <div className="max-w-4xl pb-24 lg:pb-8">
      <Toaster position="top-center" toastOptions={{
        style: { borderRadius: "12px", background: "#1F3A34", color: "#FAF5EC", fontSize: "14px" },
        success: { iconTheme: { primary: "#D4BF9B", secondary: "#1F3A34" } },
        error: { iconTheme: { primary: "#ef4444", secondary: "#fff" } },
      }} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif font-normal text-3xl text-[#1F3A34]">Property Settings</h1>
          <p className="text-[#1F3A34]/70 text-sm mt-1">Manage your property profile, contact info, content and branding.</p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || uploading}
          className={`${PILL_BTN} border-[#B5532C] bg-[#B5532C] text-white hover:opacity-90 shadow-sm flex-shrink-0`}
        >
          {saving ? <Icons.Spinner /> : <Icons.Save />}
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {/* Tab bar, grouped */}
      <nav aria-label="Settings sections" className="bg-white rounded-2xl border border-[#1F3A34]/10 p-5 mb-6 space-y-4">
        {groups.map(group => (
          <div key={group}>
            <h3 className={`${SECTION_TITLE_CLASS} mb-2`}>{group}</h3>
            <div className="flex gap-2 flex-wrap">
              {TABS.filter(t => t.group === group).map(t => (
                <button
                  type="button"
                  key={t.key}
                  aria-pressed={tab === t.key}
                  onClick={() => setTab(t.key)}
                  className={`px-4 py-2 rounded-full text-sm font-medium border transition ${FOCUS} ${
                    tab === t.key
                      ? "bg-[#1F3A34] border-[#1F3A34] text-white"
                      : "border-[#1F3A34]/20 bg-white text-[#1F3A34] hover:bg-[#F0E6D3]/60"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* ── General ── */}
      {tab === "general" && (
        <Panel title="General Information">
          <div>
            <Label htmlFor="s-name">Property name</Label>
            <input id="s-name" value={settings.name} onChange={set("name")} placeholder="JluvStays" className={INPUT_CLASS} />
          </div>
          <div>
            <Label htmlFor="s-tagline" hint="Short line shown on the homepage hero">Tagline</Label>
            <input id="s-tagline" value={settings.tagline} onChange={set("tagline")} placeholder="Find your perfect room in Chicago" className={INPUT_CLASS} />
          </div>
          <div>
            <Label htmlFor="s-description">Description</Label>
            <textarea id="s-description" value={settings.description} onChange={set("description")} rows={5}
              placeholder="Tell guests about your property…" className={`${INPUT_CLASS} resize-y`} />
          </div>
        </Panel>
      )}

      {/* ── Contact ── */}
      {tab === "contact" && (
        <Panel title="Contact Details">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div><Label htmlFor="s-phone">Phone number</Label><input id="s-phone" value={settings.phone} onChange={set("phone")} placeholder="+1 (312) 000-0000" className={INPUT_CLASS} /></div>
            <div><Label htmlFor="s-email">Email address</Label><input id="s-email" type="email" value={settings.email} onChange={set("email")} placeholder="info@jluvstays.com" className={INPUT_CLASS} /></div>
            <div><Label htmlFor="s-whatsapp" hint="Used for the WhatsApp chat button">WhatsApp number</Label><input id="s-whatsapp" value={settings.whatsapp} onChange={set("whatsapp")} placeholder="+1 (312) 000-0000" className={INPUT_CLASS} /></div>
          </div>
        </Panel>
      )}

      {/* ── Address ── */}
      {tab === "address" && (
        <Panel title="Property Address">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div><Label htmlFor="s-street">Street / road</Label><input id="s-street" value={settings.street} onChange={set("street")} placeholder="e.g. 6142 S Rhodes Ave" className={INPUT_CLASS} /></div>
            <div><Label htmlFor="s-estate">Estate / neighbourhood</Label><input id="s-estate" value={settings.estate} onChange={set("estate")} placeholder="e.g. Woodlawn" className={INPUT_CLASS} /></div>
            <div><Label htmlFor="s-city">City</Label><input id="s-city" value={settings.city} onChange={set("city")} placeholder="Chicago" className={INPUT_CLASS} /></div>
            <div><Label htmlFor="s-maps" hint="Paste the Google Maps share link">Google Maps link</Label><input id="s-maps" value={settings.mapsUrl} onChange={set("mapsUrl")} placeholder="https://maps.google.com/…" className={INPUT_CLASS} /></div>
          </div>
          {settings.mapsUrl && (
            <a href={settings.mapsUrl} target="_blank" rel="noopener noreferrer"
              className={`${PILL_BTN} h-9 px-4 border-[#B5532C]/30 text-[#B5532C] hover:bg-[#B5532C] hover:text-white`}>
              View on Google Maps
            </a>
          )}
        </Panel>
      )}

      {/* ── Business Hours ── */}
      {tab === "hours" && (
        <Panel title="Business Hours" description="Set operating hours for each day of the week.">
          <div>
            {settings.businessHours.map((bh, i) => (
              <div key={bh.day} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 border-b border-[#1F3A34]/10 last:border-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={bh.open}
                  aria-label={`${bh.day} open`}
                  onClick={() => setHour(i, "open", !bh.open)}
                  className={`relative w-11 h-6 rounded-full transition flex-shrink-0 ${bh.open ? "bg-[#1F3A34]" : "bg-[#1F3A34]/20"} ${FOCUS}`}
                >
                  <span className={`absolute left-0 top-1 w-4 h-4 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${bh.open ? "translate-x-6" : "translate-x-1"}`} />
                </button>
                <span className={`w-24 text-sm font-medium flex-shrink-0 ${bh.open ? "text-[#1F3A34]" : "text-[#1F3A34]/60"}`}>{bh.day}</span>
                {bh.open ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      aria-label={`${bh.day} opening time`}
                      value={bh.from}
                      onChange={e => setHour(i, "from", e.target.value)}
                      className={TIME_CLASS}
                    />
                    <span className="text-[#1F3A34]/70 text-sm">to</span>
                    <input
                      type="time"
                      aria-label={`${bh.day} closing time`}
                      value={bh.to}
                      onChange={e => setHour(i, "to", e.target.value)}
                      className={TIME_CLASS}
                    />
                  </div>
                ) : (
                  <span className="text-sm text-[#1F3A34]/60">Closed</span>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* ── Social ── */}
      {tab === "social" && (
        <Panel title="Social Media Links" description="Leave blank if not applicable.">
          {([
            { field: "facebook" as const, label: "Facebook", placeholder: "https://facebook.com/yourpage" },
            { field: "instagram" as const, label: "Instagram", placeholder: "https://instagram.com/yourprofile"},
            { field: "twitter" as const, label: "X (Twitter)", placeholder: "https://x.com/yourhandle" },
            { field: "tiktok" as const, label: "TikTok", placeholder: "https://tiktok.com/@yourprofile" },
          ]).map(({ field, label, placeholder }) => (
            <div key={field}>
              <Label htmlFor={`s-${field}`}>{label}</Label>
              <input id={`s-${field}`} value={settings[field]} onChange={set(field)} placeholder={placeholder} className={INPUT_CLASS} />
            </div>
          ))}
        </Panel>
      )}

      {/* ── Branding ── */}
      {tab === "branding" && (
        <Panel title="Branding">
          <div>
            <Label hint="Recommended: PNG or SVG, min 200×200 px">Property logo</Label>
            <div className={`${ROW_CLASS} flex items-center gap-5`}>
              <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-[#1F3A34]/25 flex items-center justify-center overflow-hidden bg-white flex-shrink-0">
                {settings.logo
                  ? <Image src={settings.logo} alt="Logo" width={80} height={80} className="object-contain" />
                  : <span className="text-3xl" aria-hidden="true">🏠</span>}
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => logoRef.current?.click()}
                  disabled={uploading}
                  className={`${PILL_BTN} h-9 px-4 border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white`}
                >
                  {uploading ? <Icons.Spinner /> : <Icons.Upload />}
                  {uploading ? "Uploading..." : "Upload logo"}
                </button>
                {settings.logo && (
                  <button type="button" onClick={() => setSettings(p => ({ ...p, logo: "" }))}
                    className={`block text-xs text-red-600 hover:underline rounded ${FOCUS}`}>
                    Remove logo
                  </button>
                )}
                <input ref={logoRef} type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </div>
            </div>
          </div>
          <div>
            <Label htmlFor="s-color-hex" hint="Primary accent colour across the site">Primary colour</Label>
            <div className="flex items-center gap-3">
              <input type="color" aria-label="Pick primary colour" value={settings.primaryColor}
                onChange={e => setSettings(p => ({ ...p, primaryColor: e.target.value }))}
                className="w-12 h-11 rounded-xl border border-[#1F3A34]/20 cursor-pointer p-1 bg-white" />
              <input id="s-color-hex" value={settings.primaryColor}
                onChange={e => setSettings(p => ({ ...p, primaryColor: e.target.value }))}
                className={`${INPUT_CLASS} w-36 font-mono`} />
              <div className="w-11 h-11 rounded-xl border border-[#1F3A34]/20 flex-shrink-0" style={{ background: settings.primaryColor }} aria-hidden="true" />
            </div>
          </div>
        </Panel>
      )}

      {/* ── Building Photos ── */}
      {tab === "photos" && (
        <Panel title="Building Photos" description="Photos shown on the About / homepage gallery.">
          <div>
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              disabled={uploading}
              className={`${PILL_BTN} border-[#B5532C] bg-[#B5532C] text-white hover:opacity-90`}
            >
              {uploading ? <Icons.Spinner /> : <Icons.Upload />}
              {uploading ? "Uploading..." : "Upload photos"}
            </button>
            <input ref={photoRef} type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="hidden" />
          </div>
          {settings.buildingPhotos.length === 0 ? (
            <div className={EMPTY_CLASS}>
              <p className="font-serif text-xl text-[#1F3A34] mb-1">No photos yet</p>
              <p className="text-[#1F3A34]/70 text-sm">Click Upload photos to add some.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {settings.buildingPhotos.map((photo, i) => (
                <div key={i} className="relative rounded-2xl overflow-hidden border border-[#1F3A34]/15 bg-white">
                  <div className="aspect-video relative bg-[#F0E6D3]">
                    <Image src={photo.src} alt={photo.label || `Photo ${i+1}`} fill className="object-cover" />
                  </div>
                  <div className="p-2.5">
                    <input
                      aria-label={`Caption for photo ${i+1}`}
                      value={photo.label}
                      onChange={e => updatePhoto(i, e.target.value)}
                      placeholder="Add a caption…"
                      className="w-full text-xs text-[#1F3A34] border border-[#1F3A34]/20 rounded-lg px-2.5 py-2 placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    aria-label={`Remove photo ${i+1}`}
                    className={`absolute top-2 right-2 w-8 h-8 bg-white/95 text-red-600 hover:bg-red-600 hover:text-white rounded-full flex items-center justify-center shadow transition ${FOCUS}`}
                  >
                    <Icons.Trash />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* ── Highlights ── */}
      {tab === "highlights" && (
        <Panel title="Property Highlights" description="Key features shown on the About page.">
          <button type="button" onClick={addHighlight}
            className={`${PILL_BTN} border-[#B5532C]/30 bg-[#B5532C]/10 text-[#B5532C] hover:bg-[#B5532C]/20`}>
            <Icons.Plus /> Add highlight
          </button>
          {settings.highlights.length === 0 ? (
            <div className={EMPTY_CLASS}>
              <p className="font-serif text-xl text-[#1F3A34] mb-1">No highlights yet</p>
              <p className="text-[#1F3A34]/70 text-sm">Add some features to showcase.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {settings.highlights.map((h, i) => (
                <div key={i} className={`${ROW_CLASS} flex items-start gap-3`}>
                  <input value={h.icon} aria-label={`Highlight ${i+1} icon`} onChange={e => updateHighlight(i, "icon", e.target.value)}
                    placeholder="⭐" className="w-14 text-center border border-[#1F3A34]/20 rounded-xl px-2 py-2.5 text-lg bg-white text-[#1F3A34] focus:outline-none focus:ring-2 focus:ring-[#B5532C] flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <input value={h.title} aria-label={`Highlight ${i+1} title`} onChange={e => updateHighlight(i, "title", e.target.value)}
                      placeholder="Feature title" className={INPUT_CLASS} />
                    <input value={h.description} aria-label={`Highlight ${i+1} description`} onChange={e => updateHighlight(i, "description", e.target.value)}
                      placeholder="Short description" className={INPUT_CLASS} />
                  </div>
                  <button type="button" onClick={() => removeHighlight(i)} aria-label={`Remove highlight ${i+1}`} className={ICON_BTN}>
                    <Icons.Trash />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* ── Rules ── */}
      {tab === "rules" && (
        <Panel title="House Rules" description="Rules shown to guests before and after booking.">
          <button type="button" onClick={addRule}
            className={`${PILL_BTN} border-[#B5532C]/30 bg-[#B5532C]/10 text-[#B5532C] hover:bg-[#B5532C]/20`}>
            <Icons.Plus /> Add rule
          </button>
          {settings.rules.length === 0 ? (
            <div className={EMPTY_CLASS}>
              <p className="font-serif text-xl text-[#1F3A34] mb-1">No rules yet</p>
              <p className="text-[#1F3A34]/70 text-sm">Add some to help guests understand expectations.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {settings.rules.map((rule, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-[#1F3A34]/70 text-sm w-6 text-right flex-shrink-0">{i+1}.</span>
                  <input value={rule} aria-label={`Rule ${i+1}`} onChange={e => updateRule(i, e.target.value)}
                    placeholder="e.g. No smoking on the premises"
                    className={`${INPUT_CLASS} flex-1`} />
                  <button type="button" onClick={() => removeRule(i)} aria-label={`Remove rule ${i+1}`} className={ICON_BTN}>
                    <Icons.Trash />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* ── Nearby Places ── */}
      {tab === "nearby" && (
        <Panel title="Nearby Places" description="Points of interest displayed on the location section.">
          <button type="button" onClick={addNearby}
            className={`${PILL_BTN} border-[#B5532C]/30 bg-[#B5532C]/10 text-[#B5532C] hover:bg-[#B5532C]/20`}>
            <Icons.Plus /> Add place
          </button>
          {settings.nearbyPlaces.length === 0 ? (
            <div className={EMPTY_CLASS}>
              <p className="font-serif text-xl text-[#1F3A34] mb-1">No nearby places yet</p>
              <p className="text-[#1F3A34]/70 text-sm">Add shops, schools, hospitals and so on.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {settings.nearbyPlaces.map((np, i) => (
                <div key={i} className={`${ROW_CLASS} flex flex-wrap sm:flex-nowrap items-center gap-3`}>
                  <input value={np.icon} aria-label={`Place ${i+1} icon`} onChange={e => updateNearby(i, "icon", e.target.value)}
                    placeholder="📍" className="w-14 text-center border border-[#1F3A34]/20 rounded-xl px-2 py-2.5 text-lg bg-white text-[#1F3A34] focus:outline-none focus:ring-2 focus:ring-[#B5532C] flex-shrink-0" />
                  <input value={np.label} aria-label={`Place ${i+1} name`} onChange={e => updateNearby(i, "label", e.target.value)}
                    placeholder="e.g. Supermarket" className={`${INPUT_CLASS} flex-1 min-w-[140px]`} />
                  <input value={np.value} aria-label={`Place ${i+1} distance`} onChange={e => updateNearby(i, "value", e.target.value)}
                    placeholder="e.g. 5 min walk" className={`${INPUT_CLASS} flex-1 min-w-[140px]`} />
                  <button type="button" onClick={() => removeNearby(i)} aria-label={`Remove place ${i+1}`} className={ICON_BTN}>
                    <Icons.Trash />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* Sticky mobile save bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-[#1F3A34]/10 p-4 z-30">
        <button type="button" onClick={handleSave} disabled={saving || uploading}
          className={`${PILL_BTN} w-full border-[#B5532C] bg-[#B5532C] text-white hover:opacity-90`}>
          {saving ? <Icons.Spinner /> : <Icons.Save />}
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </div>
  );
}