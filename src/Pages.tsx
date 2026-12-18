import {AdminBookingPayment,CustomerBookingPayment} from "./BookingPayment";
import { baseBookingServices as bookingServices, specificBookingServices } from "./bookingServices";
import {useSiteLanguage} from "./SiteLanguage";
import {PhotoTrigger} from "./PhotoViewer";
import { MediaLibraryPicker, invalidateMediaLibrary } from "./MediaLibraryPicker";
import {PublicHeader,PublicFooter} from "./PublicChrome";
import {PhotoSizer,usePhotoSize,type PhotoPreset} from "./PhotoSizer";
import {createSizedPhoto,PhotoSizingError,maxUploadBytes} from "./photoSizing";
import {assetSlots, assetPhoto, type AssetMap, type AssetReplacement} from "./assetSlots";
import {SiteLogo, usePendingSiteAssets} from "./SiteAssets";
import {acceptFiles, allUploadTypes, normalizeUploadFile, photoUploadTypes, uploadFacingError, videoUploadTypes} from "./uploadFile";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Aperture, ArrowLeft, ArrowRight, CheckCircle2, UploadCloud, Camera, Clapperboard, Film, Image, LockKeyhole, ShieldCheck, WandSparkles, LogOut, LayoutDashboard, House, Layers3, CalendarDays, Inbox, Settings2, History, ChevronDown, CircleAlert, Check, ExternalLink } from "lucide-react";
import { categories, projects } from "./data";
import { applySeoMetadata, getBookingUnavailableCopy } from "./seo";
import { availabilityPath, categoryMatches, localizedPath, portfolioCategoryPath } from "./publicRoutes";
import { CUSTOMER_PASSWORD_MIN_LENGTH } from "./customerPasswordPolicy";
import { bookingPath, bookingDateTimeRangeLabel, bookingRangeLabel, bookingStatus, slotDateLabel, slotTimeLabel, studioDate } from "./bookingUi";
import { Showreel } from "./Showreel";
import { ServiceMotif } from "./ServiceMotif";
import { StudioProcess } from "./StudioProcess";
import { MastheadIllustration } from "./MastheadIllustration";

function SiteFrame({ title, eyebrow, children }: { title: string; eyebrow: string; children: React.ReactNode }) {
  const language = useSiteLanguage();
  const params = new URLSearchParams(window.location.search);
  const translatedEyebrow = language === "hi" ? ({
    "THE CREATIVE BEHIND THE LENS": "कैमरे के पीछे की रचनात्मकता",
    "WHAT WE CREATE": "हम क्या बनाते हैं",
    "A MOVING PICTURE": "चलती तस्वीरों की कहानी",
    "LET'S MAKE SOMETHING MEANINGFUL": "आइए कुछ यादगार बनाएँ",
    "SELECTED STORIES": "चुनी हुई कहानियाँ",
    "CUSTOMER BOOKING": "ग्राहक बुकिंग"
  } as Record<string, string>)[eyebrow] || eyebrow : eyebrow;
  const current = window.location.pathname.replace(/\/$/, "") || "/";
  const publicPage = !["/admin", "/login", "/register"].includes(current);
  const PageMark = ({
    "/portfolio": Image, "/services": Layers3, "/about": Aperture,
    "/showreel": Film, "/contact": Inbox,
  } as Record<string, typeof Aperture>)[current] || Aperture;
  return <div className={publicPage ? `site-shell public-shell route-${current.replace(/^\//, "").replace(/[^a-z-]/g, "")}` : `site-shell admin-shell${current === "/admin" ? " admin-dashboard-shell" : ""}`}>
    <a className="skip-link" href="#main-content">{language === "hi" ? "मुख्य सामग्री पर जाएँ" : "Skip to content"}</a>
    {publicPage ? <PublicHeader language={language} current={current} /> : <header className="admin-topbar">
      <a className="brand" href="/admin/"><span className="brand-mark"><SiteLogo fallback={<Aperture size={23} aria-hidden="true" />} /></span><span className="brand-copy"><strong>GOLDEN <em>FILMS</em></strong><small>STUDIO CONSOLE</small></span></a>
      <a className="button button-outline" href={localizedPath("/", language)}>{language === "hi" ? "वेबसाइट देखें" : "View site"}<ExternalLink size={15} aria-hidden="true" /></a>
    </header>}
    {params.get("preview") === "1" && <div className="demo-banner">{language === "hi" ? "ड्राफ़्ट प्रीव्यू — अप्रकाशित पेज सामग्री" : "Draft preview — unpublished page content"}</div>}
    <main id="main-content" tabIndex={-1} className="section-wrap inner-page">
      <div className="edition-page-title">
        {publicPage && <MastheadIllustration path={current} />}
        <p className="eyebrow"><span />{translatedEyebrow}</p><h1>{title}</h1>
        {publicPage && current !== "/book" && <span className="studio-masthead-mark" aria-hidden="true"><PageMark size={24} strokeWidth={1.45}/><small>GOLDEN FILMS</small></span>}
      </div>{children}
      {!publicPage && current !== "/admin" && <p style={{ marginTop: 48 }}><a className="button button-outline" href={localizedPath("/", language)}><ArrowLeft size={16} />{language === "hi" ? "होम पर वापस जाएँ" : "Back to Home"}</a></p>}
    </main>
    {publicPage && <PublicFooter language={language}/>}
  </div>;
}


function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, password })
      });
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.toLowerCase().includes("application/json")) throw new Error("login_failed");
      const result = await response.json() as { ok?: boolean };
      if (result.ok !== true) throw new Error("login_failed");
      window.location.replace("/admin");
    } catch {
      setStatus("error");
      setPassword("");
    }
  };

  return <SiteFrame eyebrow="SECURE ADMIN AREA" title="Admin Login">
    <div className="service-card studio-auth-card">
      <LockKeyhole size={30} aria-hidden="true"/><h2>Sign in to Golden Films</h2>
      <p className="section-subtitle">Use the owner account configured by the site administrator. Public registration is disabled.</p>
      <form className="enquiry-form" onSubmit={submit} style={{ marginTop: 24 }}>
        <label style={{ display: "grid", gap: 8, marginBottom: 16 }}>
          <span>Email address</span>
          <input autoComplete="username" type="email" name="email" value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} />
        </label>
        <label style={{ display: "grid", gap: 8, marginBottom: 16 }}>
          <span>Password</span>
          <input autoComplete="current-password" type="password" name="password" value={password} onChange={event => setPassword(event.target.value)} required maxLength={128} />
        </label>
        {status === "error" && <p role="alert" className="form-notice">Sign-in failed or the admin service is not configured. Check your credentials or contact the site owner.</p>}
        <button className="button button-gold" type="submit" disabled={status === "sending"}>{status === "sending" ? "Signing in…" : "Sign in"} <ArrowRight size={15}/></button>
      </form>
      <p style={{ marginTop: 20, color: "#9a9d9f", fontSize: 12 }}><ShieldCheck size={15} style={{ verticalAlign: "middle", marginRight: 7 }}/> Passwords are sent only to the same-origin API over HTTPS.</p>
    </div>
  </SiteFrame>;
}

type AdminEnquiry = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  service: string;
  event_date: string | null;
  budget_range: string | null;
  message: string;
  status: string;
  created_at: string;
  updated_at: string;
};

const defaultHomeContent: Record<string, string> = {
  heroTitleEn: "For the moments you want to keep.",
  heroImageUrl: "", heroImageAltEn: "", heroImageAltHi: "",
  heroTitleHi: "उन पलों के लिए जिन्हें आप सँजोना चाहते हैं।",
  heroTextEn: "Wedding stories, portraits and films, captured with care and finished frame by frame.",
  heroTextHi: "खास पलों और ब्रांड्स के लिए फोटोग्राफी, सिनेमैटिक फिल्में और बेहतरीन एडिटिंग।",
  aboutTitleEn: "A story-led approach.",
  aboutTitleHi: "हर कहानी को समझकर बनाया गया काम।",
  aboutTextEn: "Golden Films is the creative portfolio of Sunil, bringing photography, filmmaking, photo editing and video editing together.",
  aboutTextHi: "Golden Films, सुनील का क्रिएटिव पोर्टफोलियो है, जिसमें फोटोग्राफी, फिल्ममेकिंग, फोटो एडिटिंग और वीडियो एडिटिंग शामिल हैं।",
  contactTitleEn: "Tell us about your story.",
  contactTitleHi: "अपनी कहानी के बारे में बताएँ।",
  contactTextEn: "Send your project details through the enquiry form.",
  contactTextHi: "अपने प्रोजेक्ट की जानकारी enquiry form के ज़रिए भेजें।",
};

const homeContentFields = [
  { key: "heroTitleEn", label: "Hero title · English", max: 120 },
  { key: "heroTitleHi", label: "Hero title · Hindi", max: 120 },
  { key: "heroTextEn", label: "Hero description · English", max: 500, multiline: true },
  { key: "heroTextHi", label: "Hero description · Hindi", max: 500, multiline: true },
  { key: "heroImageAltEn", label: "Hero photo description · English (optional)", max: 200, optional: true },
  { key: "heroImageAltHi", label: "Hero photo description · Hindi (optional)", max: 200, optional: true },
  { key: "aboutTitleEn", label: "About heading · English", max: 120 },
  { key: "aboutTitleHi", label: "About heading · Hindi", max: 120 },
  { key: "aboutTextEn", label: "About text · English", max: 700, multiline: true },
  { key: "aboutTextHi", label: "About text · Hindi", max: 700, multiline: true },
  { key: "contactTitleEn", label: "Contact heading · English", max: 120 },
  { key: "contactTitleHi", label: "Contact heading · Hindi", max: 120 },
  { key: "contactTextEn", label: "Contact description · English", max: 500, multiline: true },
  { key: "contactTextHi", label: "Contact description · Hindi", max: 500, multiline: true },
] as const;

type ContentRevision = { id: string; page_slug: string; revision_status: string; created_at: string };

function AdminContentRevisionHistory({ page, onRestored }: {
  page: string;
  onRestored: (content: Record<string, string>) => void;
}) {
  const [revisions, setRevisions] = useState<ContentRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");

  const loadRevisions = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/content/revisions?page=" + encodeURIComponent(page), {
        credentials: "same-origin", cache: "no-store"
      });
      if (response.status === 401) { window.location.replace("/login"); return; }
      if (!response.ok) throw new Error("revision_history_unavailable");
      const data = await response.json() as { revisions?: ContentRevision[] };
      setRevisions(data.revisions ?? []);
    } catch {
      setMessage("Revision history is unavailable until the CMS database migration is applied.");
    } finally { setLoading(false); }
  };

  useEffect(() => { void loadRevisions(); }, [page]);

  const restore = async (revision: ContentRevision) => {
    if (busyId || !window.confirm("Restore this revision as a draft? The currently published content will not change until you publish.")) return;
    setBusyId(revision.id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content/restore", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ revisionId: revision.id })
      });
      const data = await response.json() as { content?: Record<string, string> };
      if (!response.ok || !data.content) throw new Error("restore_failed");
      onRestored(data.content);
      setMessage("Revision restored as a draft. Review it before publishing.");
      await loadRevisions();
    } catch { setMessage("Could not restore this revision."); }
    finally { setBusyId(""); }
  };

  return <details className="admin-history" key={page}>
    <summary><History size={17} aria-hidden="true" /><span>Revision history <small>· {page}</small></span><span className="admin-history-count">{revisions.length}</span><ChevronDown size={16} aria-hidden="true" /></summary>
    <div className="admin-history-body">
      {loading && <p className="section-subtitle">Loading revisions…</p>}
      {!loading && !message && revisions.length === 0 && <p className="section-subtitle">No saved revisions yet.</p>}
      <ol className="admin-records">
        {revisions.map(revision => <li key={revision.id} className="admin-record revision-record">
          <div><span className="admin-status-chip" data-tone={revision.revision_status === "published" ? "ready" : "neutral"}>{revision.revision_status}</span><AdminTimestamp value={revision.created_at} /></div>
          <button className="button button-outline" type="button" disabled={Boolean(busyId)} onClick={() => void restore(revision)}>{busyId === revision.id ? "Restoring…" : "Restore as draft"}</button>
        </li>)}
      </ol>
      {message && <p role="status" className="form-notice">{message}</p>}
    </div>
  </details>;
}

function AdminTimestamp({value}: {value: string}) {
  const canonical = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? value.replace(" ", "T") + "Z" : value;
  const timestamp = new Date(canonical);
  if (!Number.isFinite(timestamp.getTime())) return <span className="admin-time">{value}</span>;
  return <time className="admin-time" dateTime={timestamp.toISOString()} title={timestamp.toISOString()}>{new Intl.DateTimeFormat("en-IN", {day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:true,timeZone:"Asia/Kolkata"}).format(timestamp)} IST</time>;
}

function studioPreviewUrl(value: string, kind: "hero" | "reel"): string {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) return "";
    const ext = kind === "hero" ? /\.(jpe?g|png|webp|gif)$/i : /\.(mp4|webm)$/i;
    if (!ext.test(url.pathname)) return "";
    if (url.hostname === "media-assets-4sb.pages.dev" && url.pathname.startsWith(kind === "hero" ? "/images/photography/" : "/videos/photography/")) return url.href;
    if (url.hostname === "raw.githubusercontent.com" && /^\/prem-pk-dev\/PHOTOGRAPHY-MEDIA\/[0-9a-f]{40}\/(site-assets|projects)\//.test(url.pathname)) return url.href;
  } catch { /* Ignore incomplete input; the save handler performs server validation. */ }
  return "";
}

function StudioAssetField({ kind, label, value, onChange, onBusy, disabled, draftState, fallbackPreview = "", photoTitle = "Choose a cover photo", photoPreset = "cover" }: {
  kind: "hero" | "reel"; label: string; value: string; onChange: (v: string) => void; onBusy: (working: boolean) => void; disabled: boolean; draftState?: "saved" | "live"; fallbackPreview?: string; photoTitle?: string; photoPreset?: PhotoPreset;
}) {
  const [file, setFile] = useState<File | null>(null);
  const photoSize=usePhotoSize(file);
  const fileInput = useRef<HTMLInputElement>(null);
  const [ack, setAck] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [uploaded, setUploaded] = useState(false);
  const [localPreview, setLocalPreview] = useState("");
  useEffect(() => {
    if (!file) { setLocalPreview(""); return; }
    const url = URL.createObjectURL(file);
    setLocalPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const linkedPreview = studioPreviewUrl(value, kind);
  const preview = (file ? localPreview : linkedPreview || (!value ? fallbackPreview : "")) || "";
  const [unavailablePreview, setUnavailablePreview] = useState("");
  const fileTypes = kind === "hero" ? photoUploadTypes : videoUploadTypes;
  const selectFile = (candidate: File | null) => {
    const next = candidate && normalizeUploadFile(candidate);
    setAck(false); setMessage(""); photoSize.clear();
    if (next && (next.size < 1 || next.size > maxUploadBytes || !fileTypes.includes(next.type))) {
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setMessage(next.size > maxUploadBytes ? "Choose a file up to 20 MiB." : "That file format is not supported.");
      return;
    }
    setFile(next);
  };
  const upload = async () => {
    if (!file || !ack || working || disabled || photoSize.invalid) return;
    if (file.size > maxUploadBytes) { setMessage("Choose a file up to 20 MiB."); return; }
    setWorking(true); onBusy(true); setMessage("");
    try {
      const fileToUpload=await createSizedPhoto(file,localPreview,photoSize.size);
      const form = new FormData();
      form.set("file", fileToUpload); form.set("siteAsset", kind); form.set("publicAssetAcknowledged", "true");
      const response = await fetch("/api/admin/projects/media/upload", { method: "POST", credentials: "same-origin", body: form });
      const data = await response.json() as { previewUrl?: string; error?: string; githubStatus?: number; auditRecorded?: boolean };
      if (!response.ok || !data.previewUrl) {
        setMessage(uploadFacingError(data.error, response.status, data.githubStatus));
        return;
      }
      invalidateMediaLibrary();
      onChange(data.previewUrl);
      setUploaded(true);
      setFile(null); setAck(false); photoSize.clear();
      if (fileInput.current) fileInput.current.value = "";
      setMessage(data.auditRecorded === false ? "Uploaded to GitHub, but the audit entry could not be recorded. Save the draft to use the linked file." : "Uploaded to GitHub. Save the draft to keep this change.");
    } catch (error) { setMessage(error instanceof PhotoSizingError ? error.message : "Upload did not finish. Check your connection and try again."); }
    finally { setWorking(false); onBusy(false); }
  };
  return <fieldset className="studio-asset-field media-workbench" disabled={disabled || working}>
    <legend>{label}</legend>
    <div className="media-workbench-layout">
      <figure className="media-workbench-preview" aria-label={kind === "hero" ? "Photo preview" : "Video preview"}>
        {preview && preview !== unavailablePreview ? (kind === "hero" ?
          <img src={preview} alt="Cover photo preview" onError={() => setUnavailablePreview(preview)} /> :
          <video src={preview} controls preload={file ? "metadata" : "none"} playsInline aria-label="Reel preview" onError={() => setUnavailablePreview(preview)} />) :
          <div className="media-preview-empty"><Image size={28} aria-hidden="true" /><span>{preview ? "Preview unavailable" : "Your preview will appear here"}</span></div>}
        <figcaption>{file ? "Selected file · not uploaded" : linkedPreview && draftState === "live" ? "Published on the website" : linkedPreview && draftState === "saved" ? "Saved in the page draft" : uploaded ? "Uploaded to GitHub · save the draft" : linkedPreview ? "Linked media" : preview ? "Default visual" : "No replacement selected"}</figcaption>
      </figure>
      <div className="media-workbench-controls">
        <div className="media-workbench-heading">
          <span className="media-workbench-kicker">GOLDEN FILMS MEDIA</span>
          <strong>{file ? "Ready to upload" : uploaded ? "File uploaded" : kind === "hero" ? photoTitle : "Choose a reel"}</strong>
          <p>{kind === "hero" ? "JPG, PNG, WebP or GIF" : "MP4 or WebM"} · up to 20 MiB</p>
        </div>
        <label className={"media-picker" + (disabled || working ? " is-disabled" : "")}>
          <UploadCloud size={23} aria-hidden="true" /><span>{file || linkedPreview ? "Choose a different file" : "Choose file"}</span>
          <input ref={fileInput} type="file" accept={acceptFiles(fileTypes)} onChange={e => selectFile(e.target.files?.[0] ?? null)} />
        </label>
        {file && <><div className="media-picked"><span>{file.name}</span><small>{(file.size / (1024 * 1024)).toFixed(2)} MiB</small>
          <button type="button" onClick={() => { selectFile(null); if (fileInput.current) fileInput.current.value = ""; }}>Remove</button>
        </div>
        {kind==="hero" && <PhotoSizer file={file} source={localPreview} size={photoSize.size} setSize={photoSize.setSize} preset={photoPreset} disabled={disabled||working}/>}
        <label className="studio-upload-consent"><input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} /> I have permission to upload this file to the public GitHub repository.</label>
        <button type="button" className="button button-gold" disabled={!ack || working || disabled || photoSize.invalid} onClick={() => void upload()}>{working ? "Uploading…" : "Upload to GitHub"}</button></>}
        {message && !(uploaded && draftState && message.startsWith("Uploaded to GitHub. ")) && <p className={"media-feedback" + (uploaded && message.startsWith("Uploaded") ? " is-success" : "")} role="status">
          {uploaded && message.startsWith("Uploaded") && <CheckCircle2 size={17} aria-hidden="true" />}{message}
        </p>}
        <MediaLibraryPicker kind={kind === "hero" ? "image" : "video"} disabled={disabled || working} onSelect={url => {
          selectFile(null);
          if (fileInput.current) fileInput.current.value = "";
          setUploaded(false); onChange(url);
          setMessage("Existing file linked. Save this change when ready. No upload was made.");
        }} />
        <details className="media-link-settings">
          <summary>Use a direct link</summary>
          <label>Direct media URL<input type="url" maxLength={500} value={value} onChange={e => { setUploaded(false); setMessage(""); onChange(e.target.value); }} placeholder="Paste an approved media link" /></label>
          {linkedPreview && <a className="text-link" href={linkedPreview} target="_blank" rel="noopener noreferrer">Open original <ArrowRight size={14} aria-hidden="true" /></a>}
        </details>
      </div>
    </div>
  </fieldset>;
}

function AdminHomeContentEditor({ canPublish }: { canPublish: boolean }) {
  const [values, setValues] = useState<Record<string, string>>(defaultHomeContent);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [live, setLive] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/content", { credentials: "same-origin", cache: "no-store" })
      .then(async response => {
        if (response.status === 401) {
          window.location.replace("/login");
          return null;
        }
        if (!response.ok) throw new Error("content_unavailable");
        return response.json() as Promise<{ pages?: Array<{ page_slug: string; draft_json: string; status: string }> }>;
      })
      .then(data => {
        if (!active || !data) return;
        const home = data.pages?.find(page => page.page_slug === "home");
        if (home) {
          try {
            const draft = JSON.parse(home.draft_json) as Record<string, unknown>;
            const merged = { ...defaultHomeContent };
            for (const key of Object.keys(merged)) if (typeof draft[key] === "string") merged[key] = draft[key] as string;
            setValues(merged);
            setSaved(home.status === "draft");
            setLive(home.status === "published");
          } catch { /* Keep safe defaults if stored JSON is invalid. */ }
        }
      })
      .catch(() => { if (active) setMessage("Content storage is not available yet. Check the database migration before editing."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const updateValue = (key: string, value: string) => {
    setValues(current => ({ ...current, [key]: value }));
    setSaved(false);
    setLive(false);
    setMessage("");
  };

  const saveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (uploading) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content/save", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page: "home", content: values })
      });
      if (response.status === 400) { setMessage("Draft not saved. Use an approved image link or upload a cover to GitHub."); return; }
      if (!response.ok) throw new Error("save_failed");
      setSaved(true);
      setLive(false);
      setMessage("Draft saved. Publish it when you are ready.");
    } catch {
      setMessage("Could not save the draft. Check the database migration and try again.");
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!saved || saving || uploading) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content/publish", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page: "home" })
      });
      if (!response.ok) throw new Error("publish_failed");
      setSaved(false);
      setLive(true);
      setMessage("Homepage content published.");
    } catch {
      setMessage("Could not publish. Save the draft and check the database migration.");
    } finally {
      setSaving(false);
    }
  };

  return <section id="admin-home-content" className="service-card studio-content-editor" style={{ marginTop: 30 }}>
    <p className="eyebrow"><span/> CONTENT MANAGEMENT</p>
    <h2>Homepage content editor</h2>
    <p className="section-subtitle">Manage the cover and update the copy in Hindi and English.</p>
    {loading && <p className="section-subtitle">Loading saved content…</p>}
    {!loading && <form onSubmit={saveDraft}>
      {canPublish && <StudioAssetField draftState={live ? "live" : saved ? "saved" : undefined} onBusy={setUploading} kind="hero" label="Homepage cover photo" value={values.heroImageUrl ?? ""} onChange={value => updateValue("heroImageUrl", value)} disabled={saving || uploading} />}
      {message && <p role="status" className="form-notice" style={{ marginTop: 16 }}>{message}</p>}
      <div className="media-draft-bar"><div className="media-draft-bar-copy"><strong>{live ? "Published on the homepage" : saved ? "Draft saved" : "Save before publishing"}</strong><span>{live ? "Visitors can see this version." : "Saving a draft does not change the public homepage."}</span></div><div className="media-draft-actions">
        <button className="button button-outline" type="submit" disabled={saving || uploading}>{saving ? "Saving…" : "Save draft"}</button>
        <button className="button button-outline" type="button" disabled={!saved || saving || uploading} onClick={() => window.open("/?preview=1", "_blank", "noopener,noreferrer")}>Preview draft</button>
        <button className="button button-gold" type="button" disabled={!canPublish || !saved || saving || uploading} onClick={publish}>{saving ? "Working…" : canPublish ? "Publish homepage" : "Owner only"}</button>
      </div></div>
      <div className="services-grid media-copy-fields" style={{ marginTop: 20 }}>
        {homeContentFields.map(field => <label key={field.key} style={{ display: "grid", gap: 8, alignContent: "start", fontSize: 12 }}>
          <span>{field.label}</span>
          {("multiline" in field && field.multiline)
            ? <textarea value={values[field.key]} maxLength={field.max} rows={3} onChange={event => updateValue(field.key, event.target.value)} required={!("optional" in field && field.optional)} style={{ width: "100%", resize: "vertical", padding: 12, color: "#eee", background: "#111416", border: "1px solid #45413a" }} />
            : <input value={values[field.key]} maxLength={field.max} onChange={event => updateValue(field.key, event.target.value)} required={!("optional" in field && field.optional)} style={{ width: "100%", padding: 12, color: "#eee", background: "#111416", border: "1px solid #45413a" }} />}
        </label>)}
      </div>
    </form>}
    <AdminContentRevisionHistory page="home" onRestored={content => {
      const merged = { ...defaultHomeContent, ...content };
      setValues(merged);
      setSaved(true);
      setLive(false);
      setMessage("Revision restored as a draft. Review it before publishing.");
    }} />
  </section>;
}

const editablePages = { portfolio: "Portfolio", about: "About", services: "Services", showreel: "Showreel", contact: "Contact" } as const;
type EditablePage = keyof typeof editablePages;
const blankPageCover = { pageCoverUrl: "", pageCoverAltEn: "", pageCoverAltHi: "" };
type PageContentFields = Record<string, { label: string; max: number; multiline?: boolean; url?: boolean }>;
const secondaryPageFields: Record<EditablePage, PageContentFields> = {
  portfolio: {
    titleEn: { label: "Page title · English", max: 120 }, titleHi: { label: "Page title · Hindi", max: 120 },
    textEn: { label: "Introduction · English", max: 700, multiline: true }, textHi: { label: "Introduction · Hindi", max: 700, multiline: true },
  },
  about: {
    titleEn: { label: "Page title · English", max: 120 }, titleHi: { label: "Page title · Hindi", max: 120 },
    textEn: { label: "Page text · English", max: 1200, multiline: true }, textHi: { label: "Page text · Hindi", max: 1200, multiline: true },
  },
  services: {
    titleEn: { label: "Page title · English", max: 120 }, titleHi: { label: "Page title · Hindi", max: 120 },
    introEn: { label: "Introduction · English", max: 500, multiline: true }, introHi: { label: "Introduction · Hindi", max: 500, multiline: true },
  },
  showreel: {
    titleEn: { label: "Page title · English", max: 120 }, titleHi: { label: "Page title · Hindi", max: 120 },
    textEn: { label: "Description · English", max: 700, multiline: true }, textHi: { label: "Description · Hindi", max: 700, multiline: true },
  },
  contact: {
    titleEn: { label: "Page title · English", max: 120 }, titleHi: { label: "Page title · Hindi", max: 120 },
    textEn: { label: "Description · English", max: 700, multiline: true }, textHi: { label: "Description · Hindi", max: 700, multiline: true },
  },
};
const defaultSecondaryContent: Record<EditablePage, Record<string, string>> = {
  portfolio: { titleEn: "Portfolio", titleHi: "पोर्टफोलियो", textEn: "Browse the Golden Films portfolio. Sample visuals are marked separately from published projects.", textHi: "गोल्डन फिल्म्स का पोर्टफोलियो देखें। नमूना तस्वीरों को प्रकाशित प्रोजेक्ट से अलग चिह्नित किया गया है।" },
  about: { titleEn: "About Golden Films", titleHi: "Golden Films के बारे में", textEn: "Golden Films is a photography, videography, photo-editing and video-editing portfolio.", textHi: "Golden Films फोटोग्राफी, वीडियोग्राफी, फोटो एडिटिंग और वीडियो एडिटिंग का पोर्टफोलियो है।" },
  services: { titleEn: "Creative Services", titleHi: "क्रिएटिव सेवाएँ", introEn: "Photography, filmmaking and editing for meaningful moments and brands.", introHi: "खास पलों और ब्रांड्स के लिए फोटोग्राफी, फिल्ममेकिंग और एडिटिंग।" },
  showreel: { titleEn: "Showreel", titleHi: "शो-रील", textEn: "Explore the Golden Films visual style through short films.", textHi: "छोटी फिल्मों में गोल्डन फिल्म्स की दृश्य शैली देखें।", videoUrl: "",
    reel1Url: "", reel2Url: "", reel3Url: "", reel4Url: "", reel1TitleEn: "", reel2TitleEn: "", reel3TitleEn: "", reel4TitleEn: "",
    reel1TitleHi: "", reel2TitleHi: "", reel3TitleHi: "", reel4TitleHi: "" },
  contact: { titleEn: "Contact & Project Enquiry", titleHi: "संपर्क और प्रोजेक्ट पूछताछ", textEn: "Tell us about your project and preferred contact details.", textHi: "अपने प्रोजेक्ट और संपर्क विवरण के बारे में बताएँ।" },
};

function AdminSecondaryContentEditor({ canPublish }: { canPublish: boolean }) {
  const [page, setPage] = useState<EditablePage>(() => window.location.hash === "#admin-reels-content" ? "showreel" : "portfolio");
  useEffect(() => {
    const openShowreel = () => { if (window.location.hash === "#admin-reels-content") setPage("showreel"); };
    openShowreel();
    window.addEventListener("hashchange", openShowreel);
    return () => window.removeEventListener("hashchange", openShowreel);
  }, []);
  const [values, setValues] = useState<Record<string, string>>({ ...defaultSecondaryContent.portfolio, ...blankPageCover });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [live, setLive] = useState(false);
  const [dirty, setDirty] = useState(false);
  const update = (key: string, value: string) => {
    setValues(current => ({ ...current, [key]: value }));
    setSaved(false); setLive(false); setDirty(true); setMessage("");
  };
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSaved(false);
    setLive(false); setDirty(false);
    setMessage("");
    fetch("/api/admin/content", { credentials: "same-origin", cache: "no-store" })
      .then(async response => {
        if (response.status === 401) { window.location.replace("/login"); return null; }
        if (!response.ok) throw new Error("content_unavailable");
        return response.json() as Promise<{ pages?: Array<{ page_slug: string; draft_json: string; status?: string }> }>;
      })
      .then(data => {
        if (!active) return;
        const next: Record<string, string> = { ...defaultSecondaryContent[page], ...blankPageCover };
        const row = data?.pages?.find(item => item.page_slug === page);
        if (row) {
          try {
            const draft = JSON.parse(row.draft_json) as Record<string, unknown>;
            for (const key of Object.keys(next)) if (typeof draft[key] === "string") next[key] = draft[key] as string;
          } catch { /* Keep defaults if stored content is invalid. */ }
        }
        setValues(next);
        setSaved(row?.status === "draft");
        setLive(row?.status === "published");
      })
      .catch(() => { if (active) setMessage("Content storage is not available yet. Check the database migration."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page]);

  const saveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (uploading) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content/save", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page, content: values })
      });
      if (response.status === 400) { setMessage("Draft not saved. Check the title and image or video link; use MEDIA-ASSETS or a GitHub upload."); return; }
      if (!response.ok) throw new Error("save_failed");
      setSaved(true);
      setLive(false); setDirty(false);
      setMessage("Draft saved. Publish it when you are ready.");
    } catch { setMessage("Could not save the draft. Check the database migration and try again."); }
    finally { setSaving(false); }
  };

  const publish = async () => {
    if (!saved || saving || uploading) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content/publish", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page })
      });
      if (!response.ok) throw new Error("publish_failed");
      setSaved(false); setLive(true); setDirty(false);
      setMessage("Page content published.");
    } catch { setMessage("Could not publish. Save the draft and check the database migration."); }
    finally { setSaving(false); }
  };

  return <section id="admin-reels-content" className="service-card studio-content-editor">
    <p className="eyebrow"><span/> CONTENT MANAGEMENT</p><h2>Page covers &amp; copy</h2>
    <p className="section-subtitle">Choose a page, change its cover or bilingual copy, then save and preview it before publishing.</p>
    <label style={{ display: "grid", gap: 8, maxWidth: 320, marginTop: 16, fontSize: 12 }}>
      Choose page
      <select value={page} disabled={saving || uploading} onChange={event => { if (!dirty || window.confirm("Discard unsaved changes to this page?")) setPage(event.target.value as EditablePage); }} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }}>
        {Object.entries(editablePages).map(([slug, label]) => <option key={slug} value={slug}>{label}</option>)}
      </select>
    </label>
    {loading ? <p className="section-subtitle">Loading saved content…</p> : <form onSubmit={saveDraft}>
      {canPublish && <StudioAssetField key={page} draftState={live ? "live" : saved ? "saved" : undefined} onBusy={setUploading} kind="hero" label={editablePages[page] + " cover photo"}
        value={values.pageCoverUrl || ""} onChange={value => update("pageCoverUrl", value)} disabled={saving || uploading} />}
      {canPublish && <div className="admin-form-grid">
        {(["En","Hi"] as const).map(lang => <label key={lang}>Cover image description · {lang === "En" ? "English" : "Hindi"} (optional)
          <input value={values["pageCoverAlt" + lang] ?? ""} maxLength={200} onChange={e => update("pageCoverAlt" + lang, e.target.value)} />
        </label>)}
      </div>}
      {message && <p role="status" className="form-notice" style={{ marginTop: 16 }}>{message}</p>}
      <div className="media-draft-bar" id="page-draft-actions"><div className="media-draft-bar-copy"><strong>{live ? "Published" : saved ? "Draft saved" : "Save before publishing"}</strong><span>{live ? "Visitors can see this version." : "Saving a draft does not change the public page."}</span></div><div className="media-draft-actions">
        <button className="button button-outline" type="submit" disabled={saving || uploading}>{saving ? "Saving…" : "Save draft"}</button>
        <button className="button button-outline" type="button" disabled={!saved || saving || uploading} onClick={() => window.open("/" + page + "/?preview=1", "_blank", "noopener,noreferrer")}>Preview draft</button>
        <button className="button button-gold" type="button" disabled={!canPublish || !saved || saving || uploading} onClick={publish}>{saving ? "Working…" : canPublish ? "Publish page" : "Owner only"}</button>
      </div></div>
      <div className="services-grid" style={{ marginTop: 20 }}>
        {Object.entries(secondaryPageFields[page]).map(([key, field]) => <label key={key} style={{ display: "grid", gap: 8, alignContent: "start", fontSize: 12 }}>
          <span>{field.label}</span>
          {field.multiline
            ? <textarea value={values[key] ?? ""} maxLength={field.max} rows={3} required onChange={event => update(key, event.target.value)} style={{ width: "100%", resize: "vertical", padding: 12, color: "#eee", background: "#111416", border: "1px solid #45413a" }} />
            : <input type={field.url ? "url" : "text"} value={values[key] ?? ""} maxLength={field.max} required={!field.url} onChange={event => update(key, event.target.value)} style={{ width: "100%", padding: 12, color: "#eee", background: "#111416", border: "1px solid #45413a" }} />}
        </label>)}
      </div>
      {page === "showreel" && canPublish && <div className="studio-reels-editor">
        {[1,2,3,4].map(slot => <div key={slot}>
          <StudioAssetField draftState={live ? "live" : saved ? "saved" : undefined} onBusy={setUploading} kind="reel" label={"Reel " + slot} value={values["reel" + slot + "Url"] ?? ""} disabled={saving || uploading}
            onChange={value => update("reel" + slot + "Url", value)} />
          {(["En", "Hi"] as const).map(lang => <label className="studio-caption-field" key={lang}>Caption · {lang === "En" ? "English" : "Hindi"} (optional)<input maxLength={100}
            value={values["reel" + slot + "Title" + lang] ?? ""} onChange={e => update("reel" + slot + "Title" + lang, e.target.value)} /></label>)}
        </div>)}
      </div>}
      <a className="button button-outline admin-return-actions" href="#page-draft-actions" onClick={e => { e.preventDefault(); document.getElementById("page-draft-actions")?.scrollIntoView({block:"center"}); }}>Back to draft actions</a>
    </form>}
    <AdminContentRevisionHistory page={page} onRestored={content => {
      const merged = { ...defaultSecondaryContent[page], ...blankPageCover, ...content };
      setValues(merged);
      setSaved(true); setLive(false); setDirty(false);
      setMessage("Revision restored as a draft. Review it before publishing.");
    }} />
  </section>;
}

function usePublishedPageContent(page: EditablePage) {
  const [content, setContent] = useState<Record<string, string> | null>(null);
  const isDraftPreview = new URLSearchParams(window.location.search).get("preview") === "1";
  useEffect(() => {
    const controller = new AbortController();
    const timeout=window.setTimeout(()=>{setContent({});controller.abort();},8000);
    const endpoint = isDraftPreview
      ? "/api/admin/content/preview?page=" + encodeURIComponent(page)
      : "/api/content?page=" + encodeURIComponent(page);
    fetch(endpoint, { cache: "no-store", credentials: "same-origin", signal:controller.signal })
      .then(async response => {
        if (isDraftPreview && response.status === 401) { window.location.replace("/login"); return null; }
        return response.ok ? response.json() as Promise<{ content?: Record<string, string> }> : null;
      })
      .then(data => { if (!controller.signal.aborted) setContent(data?.content ?? {}); })
      .catch(()=>{if(!controller.signal.aborted)setContent({});})
      .finally(()=>window.clearTimeout(timeout));
    return () => {window.clearTimeout(timeout);controller.abort();};
  }, [page, isDraftPreview]);
  return content;
}

function PublishedPageCover({ content, language }: { content: Record<string,string>; language: "en" | "hi" }) {
  const src = studioPreviewUrl(content.pageCoverUrl || "", "hero");
  return src ? <figure className="published-page-cover photo-frame" data-photo-frame><img src={src}
    alt={content[language === "hi" ? "pageCoverAltHi" : "pageCoverAltEn"] || ""} fetchPriority="high" /><PhotoTrigger language={language}/></figure> : null;
}

function AboutContentPage() {
  const pageContent = usePublishedPageContent("about");
  const content = pageContent ?? {};
  const visualAssets=usePendingSiteAssets();
  const language = useSiteLanguage();
  const values = [
    ["01", ...(language === "hi" ? ["कहानी, दिखावे से पहले", "हम केवल शॉट लिस्ट नहीं, बल्कि हर प्रोजेक्ट की भावना, लोगों और उद्देश्य से शुरुआत करते हैं।"] : ["Story before spectacle", "We start with the feeling, people and purpose behind each brief—not just a shot list."])],
    ["02", ...(language === "hi" ? ["सोची-समझी प्रक्रिया", "योजना, शूटिंग, चयन और अंतिम एडिटिंग को एक जुड़ी हुई रचनात्मक प्रक्रिया माना जाता है।"] : ["A considered process", "Planning, capture, selection and finishing are treated as one connected creative process."])],
    ["03", ...(language === "hi" ? ["ईमानदार प्रस्तुति", "पोर्टफोलियो के नमूनों पर स्पष्ट लेबल हैं। क्लाइंट की कहानियाँ और प्रमाण केवल अनुमति के बाद जोड़े जाते हैं।"] : ["Honest presentation", "Portfolio placeholders are clearly labelled. Client stories and credentials are only added after approval."])]
  ];
  return <SiteFrame eyebrow="THE CREATIVE BEHIND THE LENS" title={(language === "hi" ? content.titleHi : content.titleEn) || (language === "hi" ? "गोल्डन फिल्म्स के बारे में" : "About Golden Films")}>
    <div className="about-editorial">{studioPreviewUrl(content.pageCoverUrl || "", "hero") ?
      <PublishedPageCover content={content} language={language} /> :
      <figure className="photo-frame about-photo-frame" data-photo-frame><img {...assetPhoto(pageContent ? visualAssets : null,"about-portrait",categories[7].image,categories[7].imageAlt[language],language)} loading="eager" /><PhotoTrigger language={language}/></figure>}<div>
    <p className="section-subtitle">{(language === "hi" ? content.textHi : content.textEn) || (language === "hi" ? "Golden Films एक विज़ुअल स्टोरीटेलिंग स्टूडियो है जो फोटोग्राफी, सिनेमैटिक वीडियोग्राफी, फोटो रीटचिंग और वीडियो एडिटिंग को एक साथ लाता है। इसका उद्देश्य लोगों, समारोहों और ब्रांड्स की कहानियों को साफ़, भावनात्मक और यादगार विज़ुअल्स में बदलना है।" : "Golden Films is a visual storytelling studio bringing photography, cinematic videography, photo retouching and video editing together. Its focus is to shape stories about people, celebrations and brands into clear, thoughtful and memorable visuals.")}</p>
      {pageContent && visualAssets && !visualAssets["about-portrait"]?.url && !studioPreviewUrl(content.pageCoverUrl || "", "hero") && <p className="editorial-note">{language === "hi" ? "नमूना चित्र" : "Sample image"}</p>}
      <a className="text-link" href={localizedPath("/portfolio", language)}>{language === "hi" ? "पोर्टफोलियो देखें" : "Browse portfolio"} <ArrowRight size={15}/></a>
    </div></div>
    <div className="categories-footnote"><Image size={16}/> {language === "hi" ? "पोर्टफोलियो में नमूना/डेमो तस्वीरें हैं, सत्यापित क्लाइंट कार्य नहीं।" : "Portfolio visuals currently contain sample/demo images, not verified client work."}</div>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "हमारा नज़रिया" : "OUR POINT OF VIEW"}</p><h2>{language === "hi" ? "अच्छे विज़ुअल सिर्फ सुंदर नहीं होते।" : "Good visuals do more than look beautiful."}</h2><p className="section-subtitle">{language === "hi" ? "वे यादों को संजोते हैं, उत्पाद को समझाते हैं और लोगों को कहानी से जोड़ते हैं।" : "They help people remember a moment, understand a product and feel connected to a story."}</p><div className="services-grid">{values.map(([n,t,d])=><article className="service-card" key={n}><span className="service-icon large">{n}</span><h3>{t}</h3><p>{d}</p></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "हमारी सेवाएँ" : "WHAT WE BRING TOGETHER"}</p><h2>{language === "hi" ? "शूट से अंतिम डिलीवरी तक एक पूरी विज़ुअल कहानी।" : "One visual story, from capture to finish."}</h2><div className="services-grid">{(language === "hi" ? [{i:"01",t:"फोटोग्राफी",d:"लोगों, समारोहों, उत्पादों और ब्रांड्स के लिए तस्वीरें।"},{i:"02",t:"वीडियोग्राफी",d:"माहौल, गतिविधि और कहानी को दिखाते वीडियो।"},{i:"03",t:"फोटो एडिटिंग",d:"सावधानीपूर्वक रीटचिंग और रंगों में एकरूपता।"},{i:"04",t:"वीडियो एडिटिंग",d:"दर्शकों के अनुसार गति, ध्वनि, रंग और फॉर्मेट।"}] : [{i:"01",t:"Photography",d:"Still images for people, celebrations, products and brands."},{i:"02",t:"Videography",d:"Moving images shaped around atmosphere, action and story."},{i:"03",t:"Photo editing",d:"Careful retouching and consistent colour treatment."},{i:"04",t:"Video editing",d:"Pacing, sound, colour and formats suited to the intended audience."}]).map(x=><article className="service-card" key={x.i}><p className="eyebrow">{x.i}</p><h3>{x.t}</h3><p>{x.d}</p></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "हम कैसे काम करते हैं" : "HOW WE WORK"}</p><h2>{language === "hi" ? "पूछताछ से डिलीवरी तक स्पष्ट प्रक्रिया।" : "A clear path from brief to delivery."}</h2><StudioProcess steps={(language === "hi" ? ["आपके लक्ष्य समझना","कवरेज की योजना","निर्माण और शूटिंग","एडिटिंग और समीक्षा","स्वीकृत फाइलें देना"] : ["Listen to your goals","Plan the coverage","Create and capture","Edit and review","Deliver approved files"]).map((title, index) => [String(index + 1).padStart(2, "0"), title, (language === "hi" ? ["कार्यक्रम, दर्शकों और प्राथमिकताओं को समझना।","समय, शैली और डिलीवरी तय करना।","तय ब्रीफ के अनुसार काम और शूटिंग करना।","चुने गए काम में आवश्यक सुधार करना।","तय उपयोग के लिए अंतिम फाइलें तैयार करना।"] : ["Understand the occasion, audience and priorities.","Agree the schedule, style and deliverables.","Work to the agreed brief and shot priorities.","Refine the selected work with focused feedback.","Prepare final files for the agreed use."])[index]])} /></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "बातचीत शुरू करें" : "START A CONVERSATION"}</p><h2>{language === "hi" ? "बताएँ कि आप क्या बनवाना चाहते हैं।" : "Tell us what you want to create."}</h2><p className="section-subtitle">{language === "hi" ? "कार्यक्रम, उपयोग, तारीख और अंतिम काम से आपकी अपेक्षा साझा करें।" : "Share the occasion, intended use, dates and the feeling you want the final work to convey."}</p><a className="button button-gold" href={localizedPath("/contact", language)}>{language === "hi" ? "प्रोजेक्ट पर चर्चा करें" : "Discuss a project"} <ArrowRight size={15}/></a></section>
  </SiteFrame>;
}

function ServicesContentPage() {
  const content = usePublishedPageContent("services") ?? {};
  const language = useSiteLanguage();
  const offers = language === "hi" ? [
    { id: "photography", Icon: Camera, title: "फोटोग्राफी", description: "शादी, प्री-वेडिंग, पोर्ट्रेट, कार्यक्रम, फैशन और उत्पादों की फोटोग्राफी।", details: ["कहानी के अनुसार कवरेज और शॉट प्लानिंग","पोर्ट्रेट, बारीकियाँ और स्वाभाविक पल","संपादित हाई-रिज़ॉल्यूशन तस्वीरों का चयन"], fit:"लोग, समारोह, उत्पाद और ब्रांड" },
    { id: "videography", Icon: Film, title: "वीडियोग्राफी", description: "सिनेमैटिक वेडिंग फिल्में, कार्यक्रम और ब्रांड की कहानियाँ।", details: ["कवरेज प्लान और महत्वपूर्ण पल","कहानी पर केंद्रित वीडियो रिकॉर्डिंग","एडिटिंग के लिए व्यवस्थित मीडिया"], fit:"कार्यक्रम, समारोह और प्रचार सामग्री" },
    { id: "photo-editing", Icon: WandSparkles, title: "फोटो एडिटिंग", description: "रीटचिंग, रंग सुधार और क्रिएटिव फिनिशिंग।", details: ["एक्सपोज़र और रंगों में एकरूपता","ध्यानपूर्वक पोर्ट्रेट रीटचिंग","उपयोग के अनुसार एक्सपोर्ट आकार"], fit:"फोटोग्राफर, क्रिएटर और व्यवसाय" },
    { id: "video-editing", Icon: Clapperboard, title: "वीडियो एडिटिंग", description: "सिनेमैटिक कट, कलर ग्रेडिंग, रील्स और छोटे वीडियो।", details: ["कहानी के अनुसार कट और गति","रंग और ऑडियो में सुधार","सोशल मीडिया, वेब और प्रेज़ेंटेशन के लिए एक्सपोर्ट"], fit:"क्रिएटर, कार्यक्रम और ब्रांड संचार" }
  ] : [
    { id: "photography", Icon: Camera, title: "Photography", description: "Weddings, pre-weddings, portraits, events, fashion and products.", details: ["Story-led coverage and shot planning","Portraits, details and candid moments","Edited high-resolution image selection"], fit:"People, celebrations, products and brands" },
    { id: "videography", Icon: Film, title: "Videography", description: "Cinematic wedding films, events and brand stories.", details: ["Coverage plan and key moments","Story-focused footage capture","Edit-ready organised media"], fit:"Events, celebrations and promotional stories" },
    { id: "photo-editing", Icon: WandSparkles, title: "Photo editing", description: "Retouching, colour correction and creative finishing.", details: ["Exposure and colour consistency","Careful portrait retouching","Export sizes matched to usage"], fit:"Photographers, creators and businesses" },
    { id: "video-editing", Icon: Clapperboard, title: "Video editing", description: "Cinematic cuts, colour grading, reels and short-form edits.", details: ["Story assembly and pacing","Colour and audio refinement","Social, web and presentation exports"], fit:"Creators, events and brand communications" }
  ];
  const process = language === "hi" ? [
    ["01","समझना","आपके लक्ष्य, तारीख, दर्शकों और पसंदीदा शैली पर चर्चा।"],
    ["02","योजना","काम का विवरण, समय-सारणी, कवरेज और डिलीवरी तय करना।"],
    ["03","निर्माण","तय दायरे के अनुसार शूटिंग या एडिटिंग करना।"],
    ["04","समीक्षा","आप चुने गए काम की समीक्षा करके एक साथ सुझाव साझा करें।"],
    ["05","डिलीवरी","तय माध्यमों और उपयोग के लिए अंतिम फाइलें तैयार करना।"]
  ] : [
    ["01","Discover","We discuss your goals, date, audience and style."],
    ["02","Plan","We align the brief, schedule, coverage and outputs."],
    ["03","Create","The work is captured or edited against the agreed scope."],
    ["04","Review","You review the agreed selection and share consolidated feedback."],
    ["05","Deliver","Final files are prepared for the agreed channels and use."]
  ];
  const deliverables = language === "hi" ? [
    ["संपादित फोटो गैलरी","तय आकार और फ़ॉर्मेट में चुनी गई तस्वीरें।"],
    ["फिल्म या हाइलाइट एडिट","ब्रीफ और उपलब्ध फुटेज के आधार पर तैयार की गई कहानी।"],
    ["सोशल मीडिया के छोटे वीडियो","काम के दायरे में शामिल होने पर वर्टिकल और छोटे संस्करण।"],
    ["रीटचिंग और फिनिशिंग","रंगों में एकरूपता, सुधार और उचित एक्सपोर्ट गुणवत्ता।"]
  ] : [
    ["Edited image gallery","Selected images delivered in agreed dimensions and formats."],
    ["Film or highlight edit","A narrative edit shaped around the brief and available footage."],
    ["Social cut-downs","Vertical and short-form versions when included in scope."],
    ["Retouching and finishing","Consistent colour, cleanup and export quality."]
  ];
  const faqs = language === "hi" ? [
    ["प्रोजेक्ट की कीमत कितनी होगी?","कीमत काम के दायरे, घंटों, स्थान, डिलीवरी और एडिटिंग की ज़रूरतों पर निर्भर करती है। अपने काम का विवरण भेजकर अनुमान माँगें।"],
    ["क्या मैं अपनी पसंद की शैली बता सकता हूँ?","हाँ—काम शुरू होने से पहले अपेक्षाएँ तय करने के लिए संदर्भ तस्वीरें या लिंक साझा करें।"],
    ["क्या वेबसाइट की सभी तस्वीरें वास्तविक क्लाइंट प्रोजेक्ट हैं?","नहीं। सत्यापित और स्वीकृत काम मिलने तक नमूना विज़ुअल्स को डेमो के रूप में चिह्नित किया गया है।"],
    ["क्या आप मेरे पास मौजूद फुटेज एडिट कर सकते हैं?","हाँ, उपलब्ध फाइलों की मात्रा, फ़ॉर्मेट और अपेक्षित परिणाम की जानकारी देकर एडिटिंग के बारे में चर्चा कर सकते हैं।"]
  ] : [
    ["How much does a project cost?","Pricing depends on scope, hours, location, deliverables and editing requirements; request a quote for your brief."],
    ["Can I request a particular style?","Yes—share reference images or links so expectations can be discussed before production."],
    ["Are all images on this site client projects?","No. Sample visuals are marked as demo until verified work is supplied and approved."],
    ["Can you edit footage I already have?","Editing-only requests can be discussed with details about file volume, format and desired output."]
  ];
  const contactHref = localizedPath(availabilityPath, language);
  return <SiteFrame eyebrow="WHAT WE CREATE" title={(language === "hi" ? content.titleHi : content.titleEn) || (language === "hi" ? "हमारी क्रिएटिव सेवाएँ" : "Creative Services")}>
    <PublishedPageCover content={content} language={language} />
    <p className="section-subtitle">{(language === "hi" ? content.introHi : content.introEn) || (language === "hi" ? "खास पलों और ब्रांड्स के लिए फोटोग्राफी, फिल्ममेकिंग और एडिटिंग। हर सेवा के दायरे, प्रक्रिया और डिलीवरी के बारे में जानें।" : "Photography, filmmaking and editing for meaningful moments and brands. Explore the scope, process and deliverables for each service.")}</p>
    <section className="page-section" aria-labelledby="service-menu-heading">
      <p className="eyebrow"><span />{language === "hi" ? "सेवाओं की सूची" : "SERVICE MENU"}</p>
      <h2 id="service-menu-heading">{language === "hi" ? "आप किस तरह की कहानी बनाना चाहते हैं?" : "Choose the kind of story you need."}</h2>
      <div className="edition-service-menu">
        {offers.map(({id, Icon, title, description, details, fit}, index) =>
          <article className="service-offer" data-service={id} aria-labelledby={id + "-title"} key={id}>
            <div className="service-offer-art" aria-hidden="true">
              <span className="service-offer-icon"><Icon size={19} strokeWidth={1.55} /></span>
              <span className="service-offer-index">0{index + 1}</span>
              <ServiceMotif service={id} />
            </div>
            <div className="service-offer-body">
              <h3 id={id + "-title"}>{title}</h3>
              <p>{description}</p>
              <details className="service-offer-details">
                <summary>{language === "hi" ? "इस सेवा में क्या शामिल है" : "What’s included"}<ChevronDown size={16} aria-hidden="true" /></summary>
                <p><strong>{language === "hi" ? "उपयुक्त:" : "Best for:"}</strong> {fit}</p>
                <ul>{details.map(detail => <li key={detail}>{detail}</li>)}</ul>
              </details>
              <a className="service-offer-link" href={localizedPath("/contact/?service=" + id + "#enquiry", language)}>
                {language === "hi" ? "इस सेवा के बारे में पूछें" : "Ask about this service"}<ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </article>)}
      </div>
    </section>
    <section className="page-section" id="process" aria-labelledby="process-heading"><p className="eyebrow"><span/> {language === "hi" ? "हमारी प्रक्रिया" : "OUR PROCESS"}</p><h2 id="process-heading">{language === "hi" ? "सरल, सहयोगी और स्पष्ट।" : "Simple, collaborative and clear."}</h2><StudioProcess steps={process} /></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "आपको क्या मिलेगा" : "DELIVERABLES"}</p><h2>{language === "hi" ? "काम शुरू करने से पहले डिलीवरी स्पष्ट रखें।" : "Know what you are commissioning."}</h2><div className="studio-deliverables">{deliverables.map(([t,d], index)=>{ const Icon = [Image, Film, Clapperboard, WandSparkles][index]; return <article key={t}><span><Icon size={20} aria-hidden="true" /></span><div><h3>{t}</h3><p>{d}</p></div></article>; })}</div><p className="section-subtitle">{language === "hi" ? "काम शुरू होने से पहले प्रोजेक्ट कोट में मात्रा, समय-सीमा, उपयोग के अधिकार और संशोधन के दौर स्पष्ट किए जाएँगे।" : "Exact quantities, turnaround, usage rights and revision rounds are confirmed in the project quote before work begins."}</p></section>
    <div className="studio-guide page-section"><section><p className="eyebrow"><span/> {language === "hi" ? "अपने काम की जानकारी तैयार करें" : "PREPARING YOUR BRIEF"}</p><h2>{language === "hi" ? "बेहतर योजना के लिए ये विवरण साझा करें।" : "Details that help us plan well."}</h2><p className="section-subtitle">{language === "hi" ? "तारीख और स्थान, कार्यक्रम का समय, संदर्भ तस्वीरें, दर्शक, डिलीवरी की समय-सीमा, पसंदीदा फ़ॉर्मेट और अनुमानित बजट बताएँ। केवल एडिटिंग के लिए उपलब्ध सोर्स फाइलों और अंतिम प्लेटफ़ॉर्म की जानकारी दें।" : "Share the date and location, event schedule, reference images, intended audience, delivery deadline, preferred formats and approximate budget. For editing-only work, explain what source files are available and the intended final platform."}</p></section>
    <section><p className="eyebrow"><span/> {language === "hi" ? "गुणवत्ता की जाँच" : "QUALITY CHECKS"}</p><h2>{language === "hi" ? "फिनिशिंग भी रचनात्मक काम का हिस्सा है।" : "Finishing is part of the craft."}</h2><p className="section-subtitle">{language === "hi" ? "डिलीवरी से पहले फोकस, एक्सपोज़र, रंगों की एकरूपता, ऑडियो की स्पष्टता, ग्राफ़िक्स की वर्तनी, एक्सपोर्ट सेटिंग्स और चुने गए प्लेटफ़ॉर्म के अनुसार गुणवत्ता जाँची जानी चाहिए।" : "Before delivery, work should be checked for focus, exposure, colour consistency, audio clarity, spelling in graphics, export settings and suitability for the intended platform."}</p></section></div>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "आम सवाल" : "COMMON QUESTIONS"}</p><div className="edition-faq">{faqs.map(([q,a],i)=><details key={i}><summary>{q}<ChevronDown size={18} aria-hidden="true" /></summary><p>{a}</p></details>)}</div></section>
    <section className="page-section studio-callout service-invitation"><div><p className="eyebrow"><span/> {language === "hi" ? "जब आप तैयार हों" : "READY WHEN YOU ARE"}</p><h2>{language === "hi" ? "आइए आपके प्रोजेक्ट की योजना बनाएँ।" : "Let's plan your project."}</h2><p className="section-subtitle">{language === "hi" ? "अपनी ज़रूरत की बुनियादी जानकारी भेजें, ताकि सही सेवा, समय-सारणी और डिलीवरी तय की जा सके।" : "Send the basics and we can clarify the right service, schedule and deliverables."}</p></div><a className="button button-gold" href={contactHref}>{language === "hi" ? "पूछताछ शुरू करें" : "Start an enquiry"} <ArrowRight size={15}/></a></section>
  </SiteFrame>;
}

function ShowreelContentPage() {
  const content = usePublishedPageContent("showreel") ?? {};
  const language = useSiteLanguage();
  return <SiteFrame eyebrow="A MOVING PICTURE" title={(language === "hi" ? content.titleHi : content.titleEn) || (language === "hi" ? "शो-रील" : "Showreel")}>
    <PublishedPageCover content={content} language={language} />
    <p className="section-subtitle">{(language === "hi" ? content.textHi : content.textEn) || (language === "hi" ? "चार छोटी फिल्मों में गोल्डन फिल्म्स की दृश्य शैली देखें। AI से बने नमूनों पर लेबल दिया है।" : "Four short films to explore the Golden Films visual style. AI-generated samples are clearly labelled.")}</p>
    <section className="page-section" aria-labelledby="reels-heading">
      <p className="eyebrow"><span />{language === "hi" ? "मूविंग इमेज" : "MOTION STUDIES"}</p>
      <h2 id="reels-heading">{language === "hi" ? "चार फिल्में" : "Four short films"}</h2>
      <Showreel language={language} content={content} />
    </section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "अपने प्रोजेक्ट की जानकारी दें" : "SHARE YOUR BRIEF"}</p><h2>{language === "hi" ? "क्या आपके मन में कोई फिल्म है?" : "Have a film in mind?"}</h2><p className="section-subtitle">{language === "hi" ? "बताएँ कि फिल्म क्या संदेश दे, कहाँ दिखाई जाएगी और कब तक चाहिए।" : "Tell us what the film should communicate, where it will be shown and when you need it."}</p><a className="button button-gold" href={localizedPath("/contact", language)}>{language === "hi" ? "फिल्म पर चर्चा करें" : "Discuss a film"} <ArrowRight size={15}/></a></section>
  </SiteFrame>;
}

function ContactContentPage() {
  const content = usePublishedPageContent("contact") ?? {};
  const language = useSiteLanguage();
  const allowedServices = [{ value: "photography", label: "Photography" }, { value: "videography", label: "Videography" }, { value: "photo-editing", label: "Photo editing" }, { value: "video-editing", label: "Video editing" }];
  const requestedService = new URLSearchParams(window.location.search).get("service") || "";
  const normalizedRequestedService = requestedService.trim().toLowerCase();
  const [service, setService] = useState(allowedServices.find(item => item.value === normalizedRequestedService || item.label.toLowerCase() === normalizedRequestedService)?.value || "");
  useEffect(() => {
    if (window.location.hash !== "#enquiry") return;
    const frame = requestAnimationFrame(() => document.getElementById("enquiry")?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, []);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (sending) return;
    const form = event.currentTarget; const data = new FormData(form);
    const payload = { name:String(data.get("name")||"").trim(), email:String(data.get("email")||"").trim(), phone:String(data.get("phone")||"").trim(), service, message:String(data.get("message")||"").trim(), consent:data.get("consent")==="on" };
    if (!payload.email && !payload.phone) { setResult(language === "hi" ? "ईमेल या फोन नंबर दर्ज करें।" : "Please provide an email address or phone number."); return; }
    setSending(true); setResult("");
    const message = [
      language === "hi" ? "नमस्ते Golden Films, मैं एक प्रोजेक्ट के बारे में पूछताछ करना चाहता/चाहती हूँ।" : "Hello Golden Films, I would like to enquire about a project.",
      (language === "hi" ? "नाम: " : "Name: ") + payload.name,
      payload.email ? (language === "hi" ? "ईमेल: " : "Email: ") + payload.email : "",
      payload.phone ? (language === "hi" ? "फोन: " : "Phone: ") + payload.phone : "",
      (language === "hi" ? "सेवा: " : "Service: ") + (language === "hi" ? ({photography:"फोटोग्राफी",videography:"वीडियोग्राफी","photo-editing":"फोटो एडिटिंग","video-editing":"वीडियो एडिटिंग"} as Record<string,string>)[service] : allowedServices.find(item => item.value === service)?.label || service),
      (language === "hi" ? "प्रोजेक्ट का विवरण: " : "Project details: ") + payload.message
    ].filter(Boolean).join("\n");
    const whatsappUrl = "https://wa.me/918949800427?text=" + encodeURIComponent(message);
    const whatsappWindow = window.open(whatsappUrl, "_blank");
    if (whatsappWindow) {
      whatsappWindow.opener = null;
      form.reset(); setService(""); setResult(language === "hi"
        ? "आपकी enquiry का मैसेज WhatsApp में तैयार है। जाँचकर WhatsApp में Send दबाएँ।"
        : "WhatsApp opened with your enquiry details. Review the message and tap Send in WhatsApp.");
    } else {
      setResult(language === "hi"
        ? "WhatsApp नहीं खुला। कृपया सीधे WhatsApp लिंक से संपर्क करें।"
        : "WhatsApp did not open. Please use the direct WhatsApp link.");
    }
    setSending(false);
  };
  return <SiteFrame eyebrow="LET'S MAKE SOMETHING MEANINGFUL" title={(language === "hi" ? content.titleHi : content.titleEn) || (language === "hi" ? "संपर्क और प्रोजेक्ट पूछताछ" : "Contact & Project Enquiry")}>
    <PublishedPageCover content={content} language={language} />
    <p className="section-subtitle">{(language === "hi" ? content.textHi : content.textEn) || (language === "hi" ? "आप क्या योजना बना रहे हैं और कौन-सी सेवा चाहिए, यह जानकारी साझा करें।" : "Tell us what you are planning and which service you need.")}</p>
    <div className="contact-editorial">

    <section id="enquiry" className="page-section enquiry-panel"><p className="eyebrow"><span/> {language === "hi" ? "प्रोजेक्ट पूछताछ · WHATSAPP" : "PROJECT ENQUIRY · WHATSAPP"}</p><h2>{language === "hi" ? "अपनी पूछताछ तैयार करें।" : "Prepare your enquiry."}</h2><form className="enquiry-form service-card" onSubmit={submit}>
      <label>{language === "hi" ? "नाम" : "Name"}<input name="name" required maxLength={120} autoComplete="name"/></label>
      <label>{language === "hi" ? "ईमेल" : "Email"}<input name="email" type="email" maxLength={254} autoComplete="email"/></label>
      <label>{language === "hi" ? "फोन / WhatsApp" : "Phone / WhatsApp"}<input name="phone" type="tel" maxLength={40} autoComplete="tel"/></label>
      <label>{language === "hi" ? "सेवा" : "Service"}<select value={service} onChange={e=>setService(e.target.value)} required><option value="">{language === "hi" ? "सेवा चुनें" : "Choose a service"}</option>{allowedServices.map(item=><option key={item.value} value={item.value}>{language === "hi" ? ({photography:"फोटोग्राफी",videography:"वीडियोग्राफी","photo-editing":"फोटो एडिटिंग","video-editing":"वीडियो एडिटिंग"} as Record<string,string>)[item.value] : item.label}</option>)}</select></label>
      <label>{language === "hi" ? "प्रोजेक्ट का विवरण" : "Project details"}<textarea name="message" required minLength={10} maxLength={3000} rows={6} placeholder={language === "hi" ? "तारीख, स्थान, प्रोजेक्ट का उद्देश्य, आवश्यक काम और बजट…" : "Date, location, project goals, deliverables and budget range…"}/></label>
      <label className="consent-row"><input type="checkbox" name="consent" required/> {language === "hi" ? "मैं सहमत हूँ कि Golden Films मेरी पूछताछ का जवाब देने के लिए इन विवरणों का उपयोग कर सकता है।" : "I agree that Golden Films may use these details to respond to my enquiry."}</label>
      <button className="button button-gold" type="submit" disabled={sending}>{sending?(language === "hi"?"भेजा जा रहा है…":"Sending enquiry…"):(language === "hi"?"WhatsApp पर जारी रखें":"Continue in WhatsApp")} <ArrowRight size={15}/></button>
      {result&&<p className="form-notice" role="status">{result}</p>}
    </form><p className="editorial-note">{language === "hi" ? "यह फॉर्म WhatsApp संदेश तैयार करता है। WhatsApp में Send दबाने से पहले कुछ नहीं भेजा जाता। पासवर्ड या कार्ड की जानकारी न डालें।" : "This form prepares a WhatsApp message. Nothing is sent until you press Send in WhatsApp. Don’t include passwords or payment details."}</p></section>
    <aside className="contact-channels" aria-label={language === "hi" ? "संपर्क विकल्प" : "Contact options"}>
      <p className="eyebrow"><span />{language === "hi" ? "सीधे बात करें" : "THE STUDIO DESK"}</p>
      <h2>{language === "hi" ? "बात शुरू करें।" : "Let’s talk."}</h2>
      <a href="tel:+918949800427"><span>{language === "hi" ? "फोन" : "Phone"}</span><strong>+91 89498 00427</strong><ArrowRight size={17}/></a>
      <a href="https://wa.me/918949800427" target="_blank" rel="noopener noreferrer"><span>WhatsApp</span><strong>{language === "hi" ? "चैट खोलें" : "Open a chat"}</strong><ArrowRight size={17}/></a>
      <a href="mailto:prem92006@gmail.com"><span>{language === "hi" ? "ईमेल" : "Email"}</span><strong>prem92006@gmail.com</strong><ArrowRight size={17}/></a>
      <a href={localizedPath(bookingPath,language)}><span>{language === "hi" ? "बुकिंग" : "Booking"}</span><strong>{language === "hi" ? "बुकिंग करें" : "Book now"}</strong><ArrowRight size={17}/></a>
      <a href={localizedPath("/services", language)}><span>{language === "hi" ? "सेवाएँ" : "Services"}</span><strong>{language === "hi" ? "सेवाओं की तुलना करें" : "Compare services"}</strong><ArrowRight size={17}/></a>
    </aside>
    </div>
  </SiteFrame>;
}

type AdminProject = {
  id: string; slug: string; category_slug: string; cover_image_url: string; status: string; is_featured: number;
  location: string | null; project_date: string | null; demo_label: string; title_en?: string; title_hi?: string;
  description_en?: string; description_hi?: string;
};
type AdminProjectCategory = { slug: string; title_en: string; title_hi: string };
type AdminProjectMedia = { id: string; project_id: string; media_type: string; preview_url: string; alt_en: string; alt_hi: string; sort_order: number; is_public: number };

function AdminPortfolioManager({ canPublish }: { canPublish: boolean }) {
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [categories, setCategories] = useState<AdminProjectCategory[]>([]);
  const [media, setMedia] = useState<AdminProjectMedia[]>([]);
  const [imageQuota, setImageQuota] = useState<{counts: Record<string, number>; limit: number} | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [replacementUrls, setReplacementUrls] = useState<Record<string, string>>({});
  const [project, setProject] = useState({
    slug: "", categorySlug: "", titleEn: "", titleHi: "", descriptionEn: "", descriptionHi: "",
    coverImageUrl: "", status: "draft", isFeatured: false, location: "", projectDate: "", demoLabel: "Portfolio"
  });
  const [mediaForm, setMediaForm] = useState({
    mediaType: "image", previewUrl: "", altEn: "", altHi: "", sortOrder: "0", isPublic: false
  });
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const uploadPhotoSize=usePhotoSize(uploadFile);
  const [projectUploadPreview, setProjectUploadPreview] = useState("");
  const [linkedProjectMedia, setLinkedProjectMedia] = useState<{ url: string; video: boolean; projectId: string } | null>(null);
  useEffect(() => {
    if (!uploadFile) { setProjectUploadPreview(""); return; }
    const url = URL.createObjectURL(uploadFile);
    setProjectUploadPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [uploadFile]);
  const [uploadAltEn, setUploadAltEn] = useState("");
  const [uploadAltHi, setUploadAltHi] = useState("");
  const [uploadIsPublic, setUploadIsPublic] = useState(false);
  const [uploadIsCover, setUploadIsCover] = useState(false);
  const [uploadAcknowledged, setUploadAcknowledged] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const firstProjectField = useRef<HTMLInputElement>(null);
  const [storage, setStorage] = useState<"checking"|"configured"|"unavailable">("checking");
  const videoUpload = uploadFile?.type.startsWith("video/") === true;
  const activeProject = projects.find(item => item.id === selectedProjectId);
  const categorySlug = activeProject?.category_slug;
  const categoryName = categories.find(item => item.slug === categorySlug)?.title_en || categorySlug;
  const categoryCount = categorySlug && imageQuota ? (imageQuota.counts[categorySlug] ?? 0) : null;
  const categoryIsFull = imageQuota !== null && categoryCount !== null && categoryCount >= imageQuota.limit;
  const linkImageBlocked = categoryIsFull && mediaForm.mediaType === "image";
  const uploadImageBlocked = categoryIsFull && !!uploadFile && !videoUpload;

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/projects", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) { window.location.replace("/login"); return; }
      if (!response.ok) throw new Error("projects_unavailable");
      const data = await response.json() as { projects: AdminProject[]; categories: AdminProjectCategory[]; media: AdminProjectMedia[]; categoryImageCounts?: Record<string, number>; categoryImageLimit?: number };
      setImageQuota(data.categoryImageCounts && data.categoryImageLimit ? {counts: data.categoryImageCounts, limit: data.categoryImageLimit} : null);
      setProjects(data.projects ?? []);
      setCategories(data.categories ?? []);
      setMedia(data.media ?? []);
      setSelectedProjectId(current => current || data.projects?.[0]?.id || "");
      setProject(current => ({ ...current, categorySlug: current.categorySlug || data.categories?.[0]?.slug || "" }));
    } catch {
      setMessage("Portfolio database is unavailable. Check the schema migration and try again.");
    } finally { setLoading(false); }
  };

  useEffect(() => {
    void load();
    if(!canPublish)return;
    const controller=new AbortController();
    fetch("/api/admin/system-status",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
      .then(async r=>r.ok?(await r.json()).mediaStorageConfigured===true:false)
      .then(configured=>{if(!controller.signal.aborted)setStorage(configured?"configured":"unavailable");})
      .catch(()=>{if(!controller.signal.aborted)setStorage("unavailable");});
    return ()=>controller.abort();
  }, []);

  const saveProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || coverUploading) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/projects/save", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(project)
      });
      const data = await response.json() as { id?: string; error?: string };
      if (!response.ok || !data.id) throw new Error(data.error || "save_failed");
      setSelectedProjectId(data.id);
      setMessage(project.status === "draft" ? "Draft saved. You can now upload project photos or videos below." : "Project saved and published.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error && error.message === "category_image_limit" ? uploadFacingError(error.message) : "Could not save project. Check the category, HTTPS cover URL and database schema.");
    } finally { setSaving(false); }
  };

  const addMedia = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProjectId) { setMessage("Save a project first, then add media."); return; }
    if (linkImageBlocked) { setMessage(uploadFacingError("category_image_limit")); return; }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/projects/media", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProjectId, mediaType: mediaForm.mediaType, previewUrl: mediaForm.previewUrl,
          altEn: mediaForm.altEn, altHi: mediaForm.altHi, sortOrder: Number(mediaForm.sortOrder), isPublic: mediaForm.isPublic
        })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null) as {error?: string} | null;
        if (data?.error === "category_image_limit") {
          setMessage(uploadFacingError(data.error));
          await load();
          return;
        }
        throw new Error("media_save_failed");
      }
      setMediaForm(current => ({ ...current, previewUrl: "", altEn: "", altHi: "", isPublic: false }));
      setMessage("Hosted media URL saved.");
      await load();
    } catch {
      setMessage("Could not add media. Use an HTTPS URL and check that the project exists.");
    } finally { setSaving(false); }
  };

  const uploadMedia = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canPublish || !selectedProjectId || !uploadFile || saving || storage !== "configured" || !uploadAcknowledged || uploadPhotoSize.invalid) return;
    if (uploadImageBlocked) { setUploadMessage(uploadFacingError("category_image_limit")); return; }
    if (!uploadFile.size || uploadFile.size > maxUploadBytes) { setUploadMessage("Choose a file no larger than 20 MiB."); return; }
    const target = event.currentTarget;
    setSaving(true);
    setUploadMessage("");
    try {
      const prepared=await createSizedPhoto(uploadFile,projectUploadPreview,uploadPhotoSize.size);
      const form = new FormData();
      form.append("file", prepared);
      form.append("projectId", selectedProjectId);
      form.append("altEn", uploadAltEn);
      form.append("altHi", uploadAltHi);
      form.append("sortOrder", "0");
      form.append("isPublic", String(uploadIsPublic));
      form.append("isCover", String(uploadIsCover && !videoUpload));
      form.append("publicAssetAcknowledged", "true");
      const response = await fetch("/api/admin/projects/media/upload", {
        method: "POST", credentials: "same-origin", body: form
      });
      const data = await response.json() as { error?: string; githubStatus?:number; previewUrl?:string; isCover?:boolean };
      if (!response.ok) {
        setUploadMessage(uploadFacingError(data.error, response.status, data.githubStatus));
        if (data.error === "category_image_limit") await load();
        return;
      }
      invalidateMediaLibrary();
      const savedSlug=projects.find(item=>item.id===selectedProjectId)?.slug;
      if(data.isCover&&data.previewUrl&&savedSlug){const cover=data.previewUrl;setProject(old=>old.slug===savedSlug?{...old,coverImageUrl:cover}:old);}
      if (data.previewUrl) setLinkedProjectMedia({ url: data.previewUrl, video: videoUpload, projectId: selectedProjectId });
      setUploadFile(null); uploadPhotoSize.clear();
      setUploadAltEn("");
      setUploadAltHi("");
      setUploadIsPublic(false);
      setUploadIsCover(false);
      setUploadAcknowledged(false);target.reset();
      setUploadMessage("Uploaded to the public media library. The project visibility setting controls whether it is listed on the website.");
      await load();
    } catch (error) {
      setUploadMessage(error instanceof PhotoSizingError ? error.message : uploadFacingError());
    } finally { setSaving(false); }
  };

  const [uploadReplacementId,setUploadReplacementId]=useState("");
  const [replacementUploading,setReplacementUploading]=useState(false);
  const replaceMedia = async (item: AdminProjectMedia) => {
    const previewUrl = replacementUrls[item.id]?.trim();
    if (!previewUrl || saving) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/projects/media/replace", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: item.id, previewUrl, altEn: item.alt_en, altHi: item.alt_hi })
      });
      if (!response.ok) throw new Error("media_replace_failed");
      setReplacementUrls(current => ({ ...current, [item.id]: "" }));
      setMessage("Media URL replaced. The old hosted file was not deleted.");
      await load();
    } catch { setMessage("Could not replace this media URL."); }
    finally { setSaving(false); }
  };

  const hideMedia = async (item: AdminProjectMedia) => {
    if (saving || !window.confirm("Hide this media from the public portfolio? The external file will not be deleted.")) return;
    setSaving(true);
    try {
      const response = await fetch("/api/admin/projects/media/hide", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: item.id })
      });
      if (!response.ok) throw new Error("media_hide_failed");
      setMessage("Media hidden from the public portfolio.");
      await load();
    } catch { setMessage("Could not hide this media."); }
    finally { setSaving(false); }
  };

  const selectedMedia = media.filter(item => item.project_id === selectedProjectId);
  return <section className="service-card" style={{ marginTop: 30 }}>
    <p className="eyebrow"><span/> PORTFOLIO MANAGEMENT</p><h2>Projects & hosted media</h2>
    <p className="section-subtitle">Save a draft first. The owner can upload an approved public file, set an image as cover, then publish the project.</p>
    {loading && <p className="section-subtitle">Loading projects…</p>}
    {!loading && <form onSubmit={saveProject}>
      <h3 id="admin-project-form" style={{ marginTop: 20 }}>Create or update project</h3>
      <div className="admin-form-grid">
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Project slug
          <input ref={firstProjectField} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} value={project.slug} onChange={e => setProject({ ...project, slug: e.target.value.toLowerCase() })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Category
          <select required value={project.categorySlug} onChange={e => setProject({ ...project, categorySlug: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }}>
            {categories.map(item => <option key={item.slug} value={item.slug}>{item.title_en}</option>)}
          </select>
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Title · English
          <input required maxLength={120} value={project.titleEn} onChange={e => setProject({ ...project, titleEn: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Title · Hindi
          <input required maxLength={120} value={project.titleHi} onChange={e => setProject({ ...project, titleHi: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Cover image HTTPS URL (required to publish)
          <input required={project.status==="published"} type="url" value={project.coverImageUrl} onChange={e => setProject({ ...project, coverImageUrl: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        {canPublish ? <details className="project-cover-picker" open={showCoverPicker} onToggle={e=>setShowCoverPicker(e.currentTarget.open)}>
          <summary onClick={e=>{if(coverUploading)e.preventDefault();}}>Upload or reuse a cover photo</summary>
          {showCoverPicker && <StudioAssetField kind="hero" label="Project cover photo" value={project.coverImageUrl}
            onChange={url=>setProject(old=>({...old,coverImageUrl:url}))} onBusy={setCoverUploading} disabled={saving} />}
        </details> : <MediaLibraryPicker kind="image" disabled={saving} onSelect={url => setProject(old => ({...old,coverImageUrl:url}))} />}
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Status
          <select disabled={!canPublish} value={project.status} onChange={e => setProject({ ...project, status: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }}><option value="draft">Draft</option><option value="published" disabled={!canPublish}>Published</option></select>
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Description · English
          <textarea maxLength={2000} rows={3} value={project.descriptionEn} onChange={e => setProject({ ...project, descriptionEn: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Description · Hindi
          <textarea maxLength={2000} rows={3} value={project.descriptionHi} onChange={e => setProject({ ...project, descriptionHi: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Location (optional)
          <input maxLength={120} value={project.location} onChange={e => setProject({ ...project, location: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Project date (optional)
          <input type="date" value={project.projectDate} onChange={e => setProject({ ...project, projectDate: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}><input type="checkbox" checked={project.isFeatured} onChange={e => setProject({ ...project, isFeatured: e.target.checked })}/> Feature this project</label>
      </div>
      <button className="button button-gold" type="submit" disabled={saving || coverUploading || categories.length === 0 || (!canPublish && project.status === "published")} style={{ marginTop: 18 }}>{saving ? "Saving…" : project.status === "draft" ? "Save project draft" : "Save and publish project"}</button>
      {message && <p className="form-notice" role="status">{message}</p>}
      {selectedProjectId && <a className="text-link" href="#project-file-upload">Go to project file upload <ArrowRight size={14}/></a>}
    </form>}
    <div style={{ marginTop: 28 }}>
      <h3>Existing projects</h3>
      {projects.length === 0 ? <p className="section-subtitle">No projects have been added yet.</p> : <div className="services-grid">{projects.map(item => <article className="service-card" key={item.id}>
        <h3>{item.title_en || item.slug}</h3><p className="section-subtitle">{item.category_slug} · {item.status}</p><p>{item.description_en}</p>
        <button className="button button-outline" type="button" disabled={saving} onClick={() => {
          setSelectedProjectId(item.id);
          setProject({ slug: item.slug, categorySlug: item.category_slug, titleEn: item.title_en || "", titleHi: item.title_hi || "", descriptionEn: item.description_en || "", descriptionHi: item.description_hi || "", coverImageUrl: item.cover_image_url, status: item.status, isFeatured: item.is_featured === 1, location: item.location || "", projectDate: item.project_date || "", demoLabel: item.demo_label || "Portfolio" });
        }}>Edit / manage media</button>
      </article>)}</div>}
    </div>
    <form onSubmit={addMedia} style={{ marginTop: 28 }}>
      <h3>Add hosted media URL</h3>
      {imageQuota && categoryCount !== null && <p className="form-notice" role="status">
        <strong>{categoryName}: {categoryCount} / {imageQuota.limit} gallery photos</strong>. Includes drafts across projects; videos and the category tile cover don’t count.
        {categoryIsFull && " Photo limit reached. Replace an existing photo or choose another category."}
      </p>}
      <p className="section-subtitle">Media is hidden by default unless you check Publish this media. The external source file is never deleted by this site.</p>
      <div className="services-grid" style={{ marginTop: 16 }}>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Project
          <select required value={selectedProjectId} onChange={e => setSelectedProjectId(e.target.value)} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }}>
            {projects.map(item => <option key={item.id} value={item.id}>{item.title_en || item.slug}</option>)}
          </select>
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Media type
          <select value={mediaForm.mediaType} onChange={e => setMediaForm({ ...mediaForm, mediaType: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }}><option value="image">Image</option><option value="video">Video</option></select>
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>HTTPS media URL
          <input required type="url" value={mediaForm.previewUrl} onChange={e => setMediaForm({ ...mediaForm, previewUrl: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Alt text · English
          <input maxLength={250} value={mediaForm.altEn} onChange={e => setMediaForm({ ...mediaForm, altEn: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Alt text · Hindi
          <input maxLength={250} value={mediaForm.altHi} onChange={e => setMediaForm({ ...mediaForm, altHi: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Sort order
          <input type="number" min="0" max="10000" value={mediaForm.sortOrder} onChange={e => setMediaForm({ ...mediaForm, sortOrder: e.target.value })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label className="admin-check-row"><input type="checkbox" disabled={!canPublish} checked={mediaForm.isPublic} onChange={e => setMediaForm({ ...mediaForm, isPublic: e.target.checked })}/><span>Publish this media</span></label>
      </div>
      <MediaLibraryPicker key={mediaForm.mediaType} kind={mediaForm.mediaType === "video" ? "video" : "image"} disabled={saving || !selectedProjectId}
        onSelect={url => setMediaForm(old => ({...old,previewUrl:url}))} />
      <button className="button button-outline" type="submit" disabled={saving || !selectedProjectId || linkImageBlocked} style={{ marginTop: 18 }}>Add media URL</button>
    </form>
    <section id="project-file-upload" className="asset-upload-card">
    <h3>Upload to the media library</h3>
    {imageQuota && categoryCount !== null && <p className="form-notice" role="status">
      <strong>{categoryName}: {categoryCount} / {imageQuota.limit} gallery photos</strong>.
      {categoryIsFull && " Photo limit reached. You can still upload videos or replace an existing photo."}
    </p>}
    <p>{selectedProjectId?("Project: "+(projects.find(item=>item.id===selectedProjectId)?.title_en||projects.find(item=>item.id===selectedProjectId)?.slug||"selected project")):"Save a draft project above, then upload its first image or video."}</p>
    {!selectedProjectId && !loading && <button className="button button-outline" type="button" onClick={()=>firstProjectField.current?.focus()}>Start a project draft</button>}
    {!canPublish&&<p>Direct public uploads are owner-only. Editors can attach approved hosted URLs to drafts.</p>}
    {canPublish&&storage==="checking"&&<p role="status">Checking the GitHub media connection…</p>}
    {canPublish&&storage==="unavailable"&&<p className="form-notice" role="status">Direct file upload is not available. Use Add media URL above for an approved public file.</p>}
    {canPublish&&storage==="configured"&&selectedProjectId&&<form onSubmit={uploadMedia}>
      <p className="form-notice"><strong>Uploaded files are public.</strong> Keeping an item in draft hides it on this website, not at its direct URL. Only upload media you have permission to publish. JPEG, PNG, WebP, GIF, MP4 or WebM; max 20 MiB.</p>
      <div className="media-workbench-layout project-media-picker">
        <figure className="media-workbench-preview">
          {projectUploadPreview || linkedProjectMedia?.projectId === selectedProjectId ? ((uploadFile ? videoUpload : linkedProjectMedia?.video) ?
            <video src={projectUploadPreview || linkedProjectMedia?.url} controls playsInline preload="none" aria-label="Project clip preview" /> :
            <img src={projectUploadPreview || linkedProjectMedia?.url} alt="Project photo preview" />) :
            <div className="media-preview-empty"><Image size={25} aria-hidden="true" /><span>Your preview will appear here</span></div>}
          <figcaption>{uploadFile ? "Selected · not uploaded" : linkedProjectMedia?.projectId === selectedProjectId ? "Uploaded to GitHub" : "No file selected"}</figcaption>
        </figure>
        <div className="media-workbench">
          <label className="media-picker"><UploadCloud size={22} aria-hidden="true" /><span>{uploadFile ? "Choose a different file" : "Choose file"}</span>
            <input type="file" disabled={saving || !selectedProjectId} accept={acceptFiles(allUploadTypes)} onChange={e => {
              const candidate=e.target.files?.[0];
              const next=candidate ? normalizeUploadFile(candidate) : null;
              const valid=next && next.size>0 && next.size<=maxUploadBytes && allUploadTypes.includes(next.type);
              setUploadFile(valid ? next : null);
              setUploadMessage(next && !valid ? uploadFacingError(next.size>maxUploadBytes ? "file_too_large" : "unsupported_media_type") : "");
              if(!valid)e.target.value="";
              uploadPhotoSize.clear();setUploadAcknowledged(false);setUploadIsCover(false);setUploadIsPublic(false);
            }} />
          </label>
          {uploadFile && <p className="media-picked">{uploadFile.name} · {(uploadFile.size / (1024 * 1024)).toFixed(2)} MiB</p>}
        </div>
      </div>
      {uploadFile && !videoUpload && <PhotoSizer file={uploadFile} source={projectUploadPreview} size={uploadPhotoSize.size} setSize={uploadPhotoSize.setSize} preset={uploadIsCover?"cover":"tile"} disabled={saving}/>}
      <div className="services-grid" style={{ marginTop: 16 }}>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Alt text · English
          <input maxLength={250} value={uploadAltEn} onChange={e => setUploadAltEn(e.target.value)} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Alt text · Hindi
          <input maxLength={250} value={uploadAltHi} onChange={e => setUploadAltHi(e.target.value)} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
      </div>
      <div className="admin-upload-options">
        <label className="admin-check-row">
          <input type="checkbox" disabled={!canPublish || !uploadFile || uploadIsCover} checked={uploadIsPublic} onChange={e => setUploadIsPublic(e.target.checked || uploadIsCover)} /><span><strong>Show in portfolio</strong><small>Leave unchecked to keep the item off the website.</small></span>
        </label>
        <label className="admin-check-row">
          <input type="checkbox" disabled={!canPublish||!uploadFile||videoUpload} checked={uploadIsCover} onChange={e => { setUploadIsCover(e.target.checked); if (e.target.checked) setUploadIsPublic(true); }} /><span><strong>Use as project cover</strong><small>Images only. This also turns on portfolio visibility.</small></span>
        </label>
        <label className="admin-check-row asset-consent"><input type="checkbox" disabled={!uploadFile} checked={uploadAcknowledged} onChange={e=>setUploadAcknowledged(e.target.checked)}/><span><strong>I have permission to publish this file</strong><small>The direct GitHub link is public, even for a website draft.</small></span></label>
      </div>
      <button className="button button-gold" type="submit" disabled={saving || !uploadFile || !selectedProjectId || !uploadAcknowledged || uploadPhotoSize.invalid || uploadImageBlocked}>{saving ? "Uploading…" : "Upload public file"}</button>
    </form>}
    {uploadMessage && <p className="form-notice" role="status">{uploadMessage}</p>}
    </section>
    <div style={{ marginTop: 28 }}>
      <h3>Media items</h3>
      {selectedMedia.length === 0 ? <p className="section-subtitle">No media URLs are attached to this project yet.</p> : selectedMedia.map(item => <article className="service-card" key={item.id} style={{ marginTop: 12 }}>
        <p className="section-subtitle">{item.media_type} · {item.is_public ? "Public" : "Hidden"} · sort {item.sort_order}</p>
        <a href={item.preview_url} target="_blank" rel="noopener noreferrer" style={{ overflowWrap: "anywhere" }}>Open current {item.media_type}</a>
        {canPublish && <button className="button button-outline" type="button" style={{marginTop:10}} disabled={saving || replacementUploading} onClick={()=>setUploadReplacementId(uploadReplacementId===item.id?"":item.id)}>{uploadReplacementId===item.id ? "Close file picker" : "Upload replacement file"}</button>}
        {canPublish && uploadReplacementId===item.id && <StudioAssetField kind={item.media_type==="video"?"reel":"hero"} photoPreset="tile" label="Replacement file" value={replacementUrls[item.id] || ""} onChange={url=>setReplacementUrls(old=>({...old,[item.id]:url}))} onBusy={setReplacementUploading} disabled={saving}/>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          <input aria-label="Replacement HTTPS media URL" type="url" placeholder="Replacement HTTPS URL" value={replacementUrls[item.id] || ""} onChange={e => setReplacementUrls(current => ({ ...current, [item.id]: e.target.value }))} style={{ flex: "1 1 280px", padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
          <button className="button button-outline" type="button" disabled={saving || replacementUploading || !replacementUrls[item.id] || (!canPublish && item.is_public === 1)} onClick={() => void replaceMedia(item)}>Apply replacement</button>
          {item.is_public === 1 && canPublish && <button className="button button-outline" type="button" disabled={saving} onClick={() => void hideMedia(item)}>Hide</button>}
        </div>
      </article>)}
    </div>
    {message && <p role="status" className="form-notice" style={{ marginTop: 16 }}>{message}</p>}
    <button className="button button-outline" type="button" onClick={() => void load()} disabled={loading || saving} style={{ marginTop: 18 }}>Refresh projects</button>
  </section>;
}

type AuditEvent = { id: string; action: string; target_type: string; target_id: string; created_at: string; admin_email: string | null };

function AdminAuditLog() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [visibleCount, setVisibleCount] = useState(8);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/audit", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) { window.location.replace("/login"); return; }
      if (!response.ok) throw new Error("audit_unavailable");
      const data = await response.json() as { events?: AuditEvent[] };
      setEvents(data.events ?? []);
      setError("");
    } catch {
      setError("Audit log is unavailable until the backend and database schema are configured.");
    } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  return <section className="service-card" style={{ marginTop: 30 }}>
    <p className="eyebrow"><span/> SECURITY & ACCOUNTABILITY</p><h2>Audit log</h2>
    <p className="section-subtitle">Recent admin logins, content changes, project publishing and media actions.</p>
    {loading && <p className="section-subtitle">Loading audit events…</p>}
    {error && <p role="status" className="form-notice">{error}</p>}
    {!loading && !error && events.length === 0 && <p className="section-subtitle">No audit events recorded yet.</p>}
    {!loading && <ol className="admin-records audit-records">
      {events.slice(0, visibleCount).map(event => <li key={event.id} className="admin-record audit-record">
        <span className="admin-event-icon"><History size={14} aria-hidden="true" /></span>
        <div><strong>{event.action.replaceAll("_", " ")}</strong><p>{event.admin_email || "System / unknown admin"}<br />{event.target_type.replaceAll("_", " ")}{event.target_id ? " · " + event.target_id : ""}</p></div>
        <AdminTimestamp value={event.created_at} />
      </li>)}
    </ol>}
    <div className="admin-list-actions">
      {visibleCount < events.length && <button type="button" className="button button-outline" onClick={() => setVisibleCount(count => count + 8)}>Show more activity</button>}
      <button type="button" className="button button-outline" onClick={() => void load()} disabled={loading}>Refresh audit log</button>
    </div>
  </section>;
}

type AdminSystemStatusData = {
  status: string;
  databaseConfigured: boolean;
  adminSetupSecretConfigured: boolean;
  adminSetupComplete: boolean;
  adminCount: number;
  adminRoleSchemaReady: boolean;
  enquirySchemaReady: boolean;
  portfolioSchemaReady: boolean;
  contentTablesReady: boolean;
  mediaStorageConfigured: boolean;
  blockers: string[];
};

function AdminSystemStatus() {
  const [data, setData] = useState<AdminSystemStatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/system-status", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) { window.location.replace("/login"); return; }
      if (!response.ok) throw new Error("status_unavailable");
      setData(await response.json() as AdminSystemStatusData);
      setError("");
    } catch { setError("System status unavailable. The Worker API may not be deployed or its D1 binding may be missing."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const checks = data ? [
    ["Database binding", data.databaseConfigured],
    ["Initial admin setup", data.adminSetupComplete],
    ["Owner/editor role schema", data.adminRoleSchemaReady],
    ["Enquiry schema + consent", data.enquirySchemaReady],
    ["Portfolio schema", data.portfolioSchemaReady],
    ["CMS tables", data.contentTablesReady],
    ["GitHub media connection configured", data.mediaStorageConfigured],
    ["Setup secret", data.adminSetupSecretConfigured],
  ] as Array<[string, boolean]> : [];
  return <section className="service-card" style={{ marginTop: 24 }}>
    <p className="eyebrow"><span/> DEPLOYMENT READINESS</p><h2>System status</h2>
    <p className="section-subtitle">Read-only checks; this panel never applies migrations or changes account configuration.</p>
    {loading && <p className="section-subtitle">Checking API and database configuration…</p>}
    {error && <p role="status" className="form-notice">{error}</p>}
    {data && <>
      <div className="admin-health-summary"><span className="admin-status-chip" data-tone={data.blockers.length ? "attention" : "ready"}>{data.blockers.length ? <CircleAlert size={13} aria-hidden="true" /> : <Check size={13} aria-hidden="true" />}{data.blockers.length ? "Review setup" : "Required services configured"}</span><span>{data.adminCount} active {data.adminCount === 1 ? "admin" : "admins"}</span></div>
      <ul className="admin-records health-records">
        {checks.map(([label, ready]) => <li className="admin-record health-record" key={label}>
          <span>{label}</span><span className="admin-status-chip" data-tone={ready ? "ready" : "neutral"}>{ready ? "Ready" : "Pending"}</span>
        </li>)}
      </ul>
      {data.blockers.length > 0 && <div style={{ marginTop: 16 }}><h3>Blockers</h3><ul>{data.blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul></div>}
    </>}
    <button type="button" className="button button-outline" onClick={() => void load()} disabled={loading} style={{ marginTop: 16 }}>Refresh system status</button>
  </section>;
}

type AdminUserRecord = { id: string; email: string; role: string; is_active: number; created_at: string; last_login_at: string | null };

function AdminUserManager() {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/users", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) { window.location.replace("/login"); return; }
      if (!response.ok) throw new Error("users_unavailable");
      const data = await response.json() as { users?: AdminUserRecord[] };
      setUsers(data.users ?? []);
      setMessage("");
    } catch { setMessage("User management requires the owner/editor role migration and backend deployment."); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const createEditor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/users/create", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      if (!response.ok) throw new Error("create_failed");
      setEmail("");
      setPassword("");
      setMessage("Editor account created.");
      await load();
    } catch { setMessage("Could not create editor. Use a valid email and a password of at least 14 characters."); }
    finally { setSaving(false); }
  };

  const disableEditor = async (user: AdminUserRecord) => {
    if (saving || user.role !== "editor" || !window.confirm("Disable this editor and revoke their active sessions?")) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/users/disable", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: user.id })
      });
      if (!response.ok) throw new Error("disable_failed");
      setMessage("Editor disabled; active sessions revoked.");
      await load();
    } catch { setMessage("Could not disable this editor."); }
    finally { setSaving(false); }
  };

  return <section className="service-card" style={{ marginTop: 30 }}>
    <p className="eyebrow"><span/> ACCESS CONTROL</p><h2>Admin users</h2>
    <p className="section-subtitle">The owner can create and disable editor accounts. Editors can save drafts but cannot publish, expose media publicly, or manage users.</p>
    <form onSubmit={createEditor} style={{ marginTop: 18 }}>
      <div className="services-grid">
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Editor email
          <input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Temporary password (14+ characters)
          <input type="password" required minLength={14} maxLength={128} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
      </div>
      <button className="button button-gold" type="submit" disabled={saving} style={{ marginTop: 16 }}>{saving ? "Working…" : "Create editor"}</button>
    </form>
    <div style={{ marginTop: 24 }}>
      <h3>Accounts</h3>
      {loading && <p className="section-subtitle">Loading admin users…</p>}
      {!loading && users.map(user => <div key={user.id} className="admin-record admin-account-row">
        <div><strong>{user.email}</strong><p className="section-subtitle">{user.role} · {user.is_active ? "active" : "disabled"}</p><div className="admin-login-time">Last login: {user.last_login_at ? <AdminTimestamp value={user.last_login_at} /> : "Never"}</div></div>
        {user.role === "editor" && user.is_active === 1 && <button className="button button-outline" type="button" disabled={saving} onClick={() => void disableEditor(user)}>Disable editor</button>}
      </div>)}
    </div>
    {message && <p role="status" className="form-notice" style={{ marginTop: 16 }}>{message}</p>}
    <button type="button" className="button button-outline" onClick={() => void load()} disabled={loading || saving} style={{ marginTop: 16 }}>Refresh users</button>
  </section>;
}

const defaultVisual: AssetReplacement = {url:"",altEn:"",altHi:""};
const sameVisual = (a: AssetReplacement | undefined, b: AssetReplacement | undefined) =>
  (a?.url || "") === (b?.url || "") && (a?.altEn || "") === (b?.altEn || "") && (a?.altHi || "") === (b?.altHi || "");

function AdminVisualAssets({canPublish}:{canPublish:boolean}) {
  const [id,setId]=useState(assetSlots[0].id);
  const [published,setPublished]=useState<AssetMap>({});
  const [saved,setSaved]=useState<AssetMap>({});
  const [edits,setEdits]=useState<AssetMap>({});
  const [loading,setLoading]=useState(true);
  const [unavailable,setUnavailable]=useState(false);
  const [busy,setBusy]=useState(false);
  const [uploading,setUploading]=useState(false);
  const [resetKey,setResetKey]=useState(0);
  const [message,setMessage]=useState("");
  const slot=assetSlots.find(s=>s.id===id) ?? assetSlots[0];
  const value=edits[id] ?? saved[id] ?? published[id] ?? defaultVisual;
  const dirty=!sameVisual(value, saved[id] ?? published[id]);
  const waiting=!!saved[id] && !sameVisual(saved[id],published[id]);
  const load=async(signal?:AbortSignal)=>{
    setLoading(true);setUnavailable(false);
    try {
      const r=await fetch("/api/admin/site-assets",{cache:"no-store",credentials:"same-origin",signal});
      if(r.status===401){window.location.replace("/login");return;}
      if(!r.ok)throw new Error("assets_load");
      const data=await r.json() as {assets?:AssetMap;drafts?:AssetMap};
      if(!signal?.aborted){setPublished(data.assets || {});setSaved(data.drafts || {});}
    }catch{if(!signal?.aborted)setUnavailable(true);}
    finally{if(!signal?.aborted)setLoading(false);}
  };
  useEffect(()=>{const c=new AbortController();void load(c.signal);return()=>c.abort();},[]);
  const update=(change:Partial<AssetReplacement>)=>{setMessage("");setEdits(old=>({...old,[id]:{...value,...change}}));};
  const mutate=async(action:"save"|"publish")=>{
    if(busy || uploading || !canPublish || unavailable) return;
    if(action==="publish" && (!waiting || dirty || !window.confirm("Publish this replacement for "+slot.label+"? Only this asset changes."))) return;
    if(action==="save" && value.url && !studioPreviewUrl(value.url,"hero")){setMessage("Upload an image or use an approved direct photography link.");return;}
    setBusy(true);setMessage("");
    try {
      const r=await fetch("/api/admin/site-assets/"+action,{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({id,asset:action==="save"?value:saved[id]})});
      if(r.status===409){setMessage("This draft changed in another tab. Reload before publishing.");return;}
      if(!r.ok)throw new Error("asset_update");
      const data=await r.json() as {asset:AssetReplacement};
      if(action==="save")setSaved(old=>({...old,[id]:data.asset}));
      else setPublished(old=>({...old,[id]:data.asset}));
      setEdits(old=>({...old,[id]:undefined}));
      setMessage(action==="save"?"Draft saved. Preview it before publishing.":"Published. Only this asset changed on the website.");
    }catch{setMessage("The asset could not be "+(action==="save"?"saved":"published")+". Please try again.");}
    finally{setBusy(false);}
  };
  const previewUrl=new URL(slot.path,window.location.origin);
  previewUrl.searchParams.set("asset-preview",id);
  const blocked=loading || busy || uploading || unavailable;
  return <section className="service-card studio-content-editor">
    <p className="eyebrow"><span/> MEDIA BY PLACEMENT</p><h2>Website assets</h2>
    <p className="section-subtitle">Pick a photo placement below to replace a category tile, sample photo, reel thumbnail, studio image, or logo. Covers and video files have their own uploaders.</p>
    {loading ? <p role="status">Loading assets…</p> : unavailable ? <div><p role="status">The asset settings are not available. Your live media has not changed.</p><button className="button button-outline" type="button" onClick={()=>void load()}>Try again</button></div> : <>
      <div className="site-asset-selector">
        <label>Choose an asset
          <select value={id} disabled={blocked} onChange={e=>{setId(e.target.value);setMessage("");}}>
            {[...new Set(assetSlots.map(item=>item.group))].map(group=><optgroup label={group} key={group}>
              {assetSlots.filter(item=>item.group===group).map(item=><option key={item.id} value={item.id}>{item.label}{edits[item.id] ? " · unsaved" : saved[item.id] && !sameVisual(saved[item.id],published[item.id]) ? " · draft" : published[item.id]?.url ? " · custom" : ""}</option>)}
            </optgroup>)}
          </select>
        </label>
        <span className="admin-status-chip" data-tone={dirty||waiting?"neutral":"ready"}>{dirty?"Unsaved changes":waiting?"Draft ready":published[id]?.url?"Custom live":"Using default"}</span>
      </div>
      {canPublish && <p className="section-subtitle">1. Choose and upload the image. 2. Save the asset draft. 3. Preview and publish it. GitHub files are public as soon as they upload.</p>}
      {slot.group==="Sample gallery cards" && <p className="section-subtitle">Sample cards stay labelled as samples. To publish a client project, use Portfolio media.</p>}
      {slot.id==="about-portrait" && <p className="section-subtitle">This replaces the default image. An About page cover published in Site pages still takes priority.</p>}
      {!canPublish && <p className="section-subtitle">Only the owner can replace and publish website assets.</p>}
      <StudioAssetField key={id+":"+resetKey} kind="hero" label={slot.label} photoTitle="Choose replacement image" photoPreset={slot.group==="Brand"?"square":slot.group==="Showreel thumbnails"?"wide":slot.group==="Studio photography"?"cover":"tile"} value={value.url}
        fallbackPreview={slot.fallback} onChange={url=>update({url})} onBusy={setUploading}
        disabled={!canPublish || busy} draftState={dirty?undefined:waiting?"saved":published[id]?.url?"live":undefined} />
      {value.url && <div className="admin-form-grid site-asset-alt">
        <label>Alt text · English<input maxLength={200} value={value.altEn} disabled={blocked||!canPublish} onChange={e=>update({altEn:e.target.value})}/></label>
        <label>Alt text · Hindi<input maxLength={200} value={value.altHi} disabled={blocked||!canPublish} onChange={e=>update({altHi:e.target.value})}/></label>
      </div>}
      <div className="admin-list-actions">
        {canPublish && <><button className="button button-outline" type="button" disabled={blocked || !dirty} onClick={()=>void mutate("save")}>Save asset draft</button>
        {saved[id] && !dirty && <a className="button button-outline" href={previewUrl.pathname+previewUrl.search+previewUrl.hash} target="_blank" rel="noopener noreferrer">Preview asset on site</a>}
        <button className="button button-gold" type="button" disabled={blocked || dirty || !waiting} onClick={()=>void mutate("publish")}>Publish this asset</button>
        {value.url && <button className="button button-outline" type="button" disabled={blocked} onClick={()=>{update(defaultVisual);setResetKey(n=>n+1);}}>Use default image</button>}</>}
      </div>
      {message && <p className="form-notice" role="status">{message}</p>}
    </>}
    <div className="site-assets-shortcuts">
      <a className="text-link" href="#admin-home-content">Homepage cover <ArrowRight size={14}/></a>
      <a className="text-link" href="#admin-page-content">Page covers <ArrowRight size={14}/></a>
      <a className="text-link" href="#admin-reels-content">Reel videos <ArrowRight size={14}/></a>
      <a className="text-link" href="#asset-upload">Project photos and videos <ArrowRight size={14}/></a>
    </div>
  </section>;
}

const adminPanels = [
  ["admin-home-content", "Homepage", "Cover & bilingual text", House],
  ["admin-page-content", "Site pages", "Portfolio, Services & more", Layers3],
  ["admin-site-assets", "Website assets", "Tiles, thumbnails & brand", Image],
  ["asset-upload", "Portfolio media", "Projects, covers & files", Film],
  ["admin-bookings", "Bookings", "Review customer requests", CalendarDays],
  ["admin-enquiries", "Enquiries", "Review project briefs", Inbox],
  ["admin-system", "Settings", "Status, access & history", Settings2],
] as const;
type AdminPanelId = (typeof adminPanels)[number][0];
function activeAdminPanel(): AdminPanelId {
  const hash = window.location.hash.slice(1);
  if (hash === "admin-reels-content" || hash === "page-draft-actions") return "admin-page-content";
  if (hash === "project-file-upload") return "asset-upload";
  return adminPanels.find(([id]) => id === hash)?.[0] ?? "admin-home-content";
}

function AdminDashboardPage() {
  const [panel, setPanel] = useState<AdminPanelId>(activeAdminPanel);
  const [visited, setVisited] = useState<AdminPanelId[]>(() => [activeAdminPanel()]);
  useEffect(() => {
    const update = () => {
      const next = activeAdminPanel();
      setPanel(next);
      setVisited(old => old.includes(next) ? old : [...old, next]);
    };
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);
    return () => { window.removeEventListener("hashchange", update); window.removeEventListener("popstate", update); };
  }, []);
  const [state, setState] = useState<"loading" | "authenticated" | "unauthenticated" | "error">("loading");
  const [email, setEmail] = useState("");
  const [adminRole, setAdminRole] = useState<"owner" | "editor">("editor");
  const [enquiries, setEnquiries] = useState<AdminEnquiry[]>([]);
  const [counts, setCounts] = useState<Array<{ status: string; count: number }>>([]);
  const [allowedStatuses, setAllowedStatuses] = useState<string[]>([]);
  const [inboxState, setInboxState] = useState<"loading" | "ready" | "error">("loading");
  const [filterStatus, setFilterStatus] = useState("all");
  const [savingId, setSavingId] = useState("");
  const [actionError, setActionError] = useState("");

  const loadInbox = async () => {
    setInboxState("loading");
    try {
      const query = filterStatus === "all" ? "" : "?status=" + encodeURIComponent(filterStatus);
      const response = await fetch("/api/admin/enquiries" + query, {
        credentials: "same-origin", cache: "no-store"
      });
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      if (!response.ok) throw new Error("inbox_unavailable");
      const data = await response.json() as {
        enquiries: AdminEnquiry[];
        counts: Array<{ status: string; count: number }>;
        allowedStatuses: string[];
      };
      setEnquiries(data.enquiries ?? []);
      setCounts(data.counts ?? []);
      setAllowedStatuses(data.allowedStatuses ?? ["new"]);
      setInboxState("ready");
      setActionError("");
    } catch {
      setInboxState("error");
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/session", { credentials: "same-origin", cache: "no-store" })
      .then(async response => {
        if (response.status === 401) return null;
        if (!response.ok) throw new Error("session_unavailable");
        return response.json() as Promise<{ authenticated: boolean; admin?: { email: string; role: "owner" | "editor" } }>;
      })
      .then(data => {
        if (!active) return;
        if (!data?.authenticated || !data.admin) {
          setState("unauthenticated");
          window.location.replace("/login");
          return;
        }
        setEmail(data.admin.email);
        setAdminRole(data.admin.role);
        setState("authenticated");
      })
      .catch(() => { if (active) setState("error"); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (state === "authenticated" && panel === "admin-enquiries") void loadInbox();
  }, [state, filterStatus, panel]);

  const updateStatus = async (enquiry: AdminEnquiry, status: string) => {
    if (status === enquiry.status || savingId) return;
    setSavingId(enquiry.id);
    setActionError("");
    try {
      const response = await fetch("/api/admin/enquiries/status", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id: enquiry.id, status })
      });
      if (!response.ok) throw new Error("status_update_failed");
      await loadInbox();
    } catch {
      setActionError("Could not update this enquiry. Please retry.");
    } finally {
      setSavingId("");
    }
  };

  const logout = async () => {
    try { await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" }); }
    finally { window.location.replace("/login"); }
  };

  return <SiteFrame eyebrow="PRIVATE WORKSPACE" title="Studio workspace">
    {state === "loading" && <p className="section-subtitle">Checking your secure session…</p>}
    {state === "unauthenticated" && <p className="section-subtitle">Redirecting to sign in…</p>}
    {state === "error" && <div className="service-card"><h2>Admin service unavailable</h2><p>We could not verify your session. Please try again later.</p><a className="button button-outline" href="/login">Return to login</a></div>}
    {state === "authenticated" && <div className="admin-studio">
      <div className="admin-session-band">
        <div><span className={adminRole === "owner" ? "admin-role is-owner" : "admin-role"}><LayoutDashboard size={15} aria-hidden="true" />{adminRole === "owner" ? "Owner" : "Editor"}</span><strong>{email.split("@", 1)[0]}</strong></div>
        <button type="button" className="button button-outline" onClick={logout}><LogOut size={15}/> Sign out</button>
      </div>
      <div className="admin-studio-layout">
      <nav className="admin-workspace-nav admin-studio-nav" aria-label="Admin workspace">
        {adminPanels.map(([key, title, subtitle, Icon]) => <a id={"nav-" + key} href={"#" + key} key={key}
          onClick={event => {
            if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (window.location.hash !== "#" + key) window.history.pushState(null, "", "#" + key);
            setPanel(key);
            setVisited(old => old.includes(key) ? old : [...old, key]);
            document.querySelector(".admin-studio-layout")?.scrollIntoView({block:"start"});
          }}
          aria-current={panel === key ? "location" : undefined}><Icon size={17} aria-hidden="true" /><span><strong>{title}</strong><small>{subtitle}</small></span></a>)}
      </nav>
      <div className="admin-studio-panels">
      {visited.includes("admin-home-content") && <section aria-labelledby="nav-admin-home-content" hidden={panel !== "admin-home-content"}><AdminHomeContentEditor canPublish={adminRole === "owner"} /></section>}
      {visited.includes("admin-page-content") && <section id="admin-page-content" aria-labelledby="nav-admin-page-content" hidden={panel !== "admin-page-content"}><AdminSecondaryContentEditor canPublish={adminRole === "owner"} /></section>}
      {visited.includes("admin-site-assets") && <section id="admin-site-assets" aria-labelledby="nav-admin-site-assets" hidden={panel !== "admin-site-assets"}><AdminVisualAssets canPublish={adminRole === "owner"} /></section>}
      {visited.includes("asset-upload") && <section id="asset-upload" aria-labelledby="nav-asset-upload" hidden={panel !== "asset-upload"}><AdminPortfolioManager canPublish={adminRole === "owner"} /></section>}
      {visited.includes("admin-bookings") && <section aria-labelledby="nav-admin-bookings" hidden={panel !== "admin-bookings"}><AdminBookingManager canManagePayments={adminRole === "owner"} /></section>}
      {visited.includes("admin-enquiries") && <section id="admin-enquiries" aria-labelledby="nav-admin-enquiries" hidden={panel !== "admin-enquiries"} className="admin-content-surface">
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div><p className="eyebrow"><span/>PRIVATE CUSTOMER DATA</p><h2 style={{ margin: 0 }}>Project Enquiries</h2></div>
          <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12 }}>
            Filter
            <select value={filterStatus} onChange={event => setFilterStatus(event.target.value)} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }}>
              <option value="all">All statuses</option>
              {Array.from(new Set([...allowedStatuses, ...counts.map(item => item.status)])).map(status => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
            </select>
          </label>
        </div>
        {counts.length > 0 && <div className="services-grid" style={{ marginTop: 20 }}>
          {counts.map(item => <article className="service-card" key={item.status}><p style={{ textTransform: "capitalize" }}>{item.status.replaceAll("_", " ")}</p><h2>{item.count}</h2></article>)}
        </div>}
        {actionError && <p role="alert" className="form-notice">{actionError}</p>}
        {inboxState === "loading" && <p className="section-subtitle">Loading private enquiries…</p>}
        {inboxState === "error" && <div className="service-card"><h3>Enquiry inbox unavailable</h3><p>The server could not load enquiries. Check database compatibility and try again.</p><button className="button button-outline" onClick={() => void loadInbox()}>Retry</button></div>}
        {inboxState === "ready" && enquiries.length === 0 && <div className="service-card" style={{ marginTop: 18 }}><h3>No enquiries found</h3><p className="section-subtitle">There are no enquiries matching this filter yet.</p></div>}
        {inboxState === "ready" && enquiries.map(enquiry => <article className="service-card" key={enquiry.id} style={{ marginTop: 18 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12 }}>
            <div><p className="eyebrow"><span/> {enquiry.service.replaceAll("-", " ")}</p><h3 style={{ margin: "0 0 6px" }}>{enquiry.name}</h3><p className="section-subtitle">{enquiry.created_at}</p></div>
            <label style={{ display: "grid", alignContent: "start", gap: 6, fontSize: 12 }}>
              Status
              <select value={enquiry.status} disabled={savingId === enquiry.id} onChange={event => void updateStatus(enquiry, event.target.value)} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }}>
                {allowedStatuses.map(status => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
              </select>
            </label>
          </div>
          <p style={{ lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{enquiry.message}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, color: "#c4c0b7", fontSize: 12 }}>
            {enquiry.email && <span>Email: {enquiry.email}</span>}
            {enquiry.phone && <span>Phone: {enquiry.phone}</span>}
            {enquiry.event_date && <span>Event date: {enquiry.event_date}</span>}
            {enquiry.budget_range && <span>Budget: {enquiry.budget_range}</span>}
          </div>
        </article>)}
      </section>}
      {visited.includes("admin-system") && <section id="admin-system" aria-labelledby="nav-admin-system" hidden={panel !== "admin-system"}>
        <AdminSystemStatus />
        {adminRole === "owner" && <AdminUserManager />}
        {adminRole === "owner" && <AdminAuditLog />}
      </section>}
      </div></div>
    </div>}
  </SiteFrame>;
}


type BookingSlot = { id: string; service_slug: string; slot_date: string; starts_at: string; ends_at: string };
type CustomerBooking = {
  id: string; service_slug: string; status: string; customer_note: string | null; admin_note: string | null;
  slot_date: string | null; starts_at: string | null; ends_at: string | null; created_at: string;
  request_kind?: "date_range" | "slot"; start_date?: string | null; end_date?: string | null;
  start_time?: string | null; end_time?: string | null;
  address?: string | null; contact_phone?: string | null; contact_email?: string | null; requires_deposit?: number;
};
function bookingServiceLabel(slug: string, language: "en" | "hi") {
  return [...bookingServices, ...specificBookingServices].find(([service]) => service === slug)?.[language === "hi" ? 2 : 1] ?? slug;
}

function bookingDateLabel(booking: CustomerBooking, language: "en" | "hi") {
  if (booking.request_kind === "date_range" && booking.start_date && booking.end_date) {
    return booking.start_time && booking.end_time
      ? bookingDateTimeRangeLabel(booking.start_date, booking.start_time, booking.end_date, booking.end_time, language)
      : bookingRangeLabel(booking.start_date, booking.end_date, language);
  }
  return booking.slot_date ? slotDateLabel(booking.slot_date, language) : (language === "hi" ? "तारीख उपलब्ध नहीं" : "Date unavailable");
}

type BookingCustomer = { full_name: string; email: string; phone?: string };

const customerBookingNoticeStyle = {marginTop:12,borderRadius:10};

function CustomerBookingPage() {
  const language = useSiteLanguage(), hi = language === "hi";
  const t = (en: string, hindi: string) => hi ? hindi : en;
  const unavailableCopy = getBookingUnavailableCopy(language);
  const [mode,setMode] = useState<"login"|"register">("login");
  const [customer,setCustomer] = useState<BookingCustomer|null>(null);
  const [name,setName] = useState("");
  const [email,setEmail] = useState("");
  const [phone,setPhone] = useState("");
  const [password,setPassword] = useState("");
  const [service,setService] = useState("photography");
  const [expandedServices,setExpandedServices] = useState(false);
  const [bookingPaymentsReady,setBookingPaymentsReady]=useState(false);
  const [duration,setDuration] = useState<"one"|"multiple">("one");
  const [requestSent,setRequestSent] = useState(false);
  const [startDate,setStartDate] = useState("");
  const [endDate,setEndDate] = useState("");
  const [startTime,setStartTime] = useState("");
  const [endTime,setEndTime] = useState("");
  const [address,setAddress] = useState("");
  const [contactPhone,setContactPhone] = useState("");
  const [contactEmail,setContactEmail] = useState("");
  const [bookings,setBookings] = useState<CustomerBooking[]>([]);
  const [bookingNotice,setBookingNotice] = useState("");
  const [accountNotice,setAccountNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [checkingSession,setCheckingSession] = useState(true);
  const [bookingState,setBookingState] = useState<"loading"|"ready"|"unavailable">("loading");
  const [readinessVersion,setReadinessVersion] = useState(0);
  const [historyState,setHistoryState] = useState<"loading"|"ready"|"error">("loading");
  const accountEmailRef = useRef<HTMLInputElement>(null);
  const today = studioDate();
  const loadBookings = async (signal?: AbortSignal) => {
    setHistoryState("loading");
    try{
      const r = await fetch("/api/customer/bookings",{credentials:"same-origin",cache:"no-store",signal});
      if(!r.ok)throw new Error();
      const d=await r.json() as {bookings:CustomerBooking[]};
      if(!signal?.aborted){setBookings(d.bookings||[]);setHistoryState("ready");}
    }catch{if(!signal?.aborted)setHistoryState("error");}
  };
  const useCustomer = (next: BookingCustomer) => {
    setCustomer(next);
    setContactPhone(value => value || next.phone || "");
    setContactEmail(value => value || next.email);
  };
  useEffect(()=>{
    const controller=new AbortController();
    const timeout=window.setTimeout(()=>{setCheckingSession(false);controller.abort();},12000);
    fetch("/api/customer/session",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
      .then(async r=>r.ok?r.json():null).then(d=>{
        if(d?.customer&&!controller.signal.aborted){useCustomer(d.customer);void loadBookings(controller.signal);}
      }).catch(()=>undefined).finally(()=>{
        window.clearTimeout(timeout);
        if(!controller.signal.aborted)setCheckingSession(false);
      });
    return ()=>{window.clearTimeout(timeout);controller.abort();};
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    const timeout=window.setTimeout(()=>{controller.abort();setBookingState("unavailable");},12000);
    setBookingState("loading");
    fetch("/api/ready",{cache:"no-store",signal:controller.signal})
      .then(async r=>r.ok?await r.json():null)
      .then(d=>{if(!controller.signal.aborted){setBookingState(d?.capabilities?.bookingDateRange===true?"ready":"unavailable");setExpandedServices(d?.capabilities?.bookingServiceOptions===true);setBookingPaymentsReady(d?.capabilities?.bookingPayments===true);}})
      .catch(()=>{if(!controller.signal.aborted)setBookingState("unavailable");})
      .finally(()=>window.clearTimeout(timeout));
    return ()=>{window.clearTimeout(timeout);controller.abort();};
  },[readinessVersion]);
  const failText=(code:string)=>code==="invalid_credentials"?t("Email or password is incorrect.","ईमेल या पासवर्ड सही नहीं है।")
    :code==="email_already_registered"?t("This email already has an account. Sign in instead.","इस ईमेल का खाता पहले से है। साइन इन करें।")
    :code==="customer_login_required"?t("Your session expired. Sign in again. Your details are still here.","सेशन समाप्त हो गया। फिर साइन इन करें। आपकी जानकारी सुरक्षित है।")
    :code==="booking_already_requested"?t("You already sent this request. Check Booking status below.","यह अनुरोध पहले ही भेजा जा चुका है। नीचे बुकिंग की स्थिति देखें।")
    :code==="validation_failed"?t("Check the dates, times and contact details and try again.","तारीखें, समय और संपर्क की जानकारी जाँचकर फिर कोशिश करें।")
    :t("Could not finish right now. Please try again.","अभी पूरा नहीं हो सका। फिर कोशिश करें।");
  const auth = async (e:FormEvent<HTMLFormElement>) => {
    e.preventDefault();if(busy||checkingSession)return;setBusy(true);setAccountNotice("");
    try{
      const r=await fetch("/api/customer/"+mode,{method:"POST",headers:{"content-type":"application/json"},credentials:"same-origin",body:JSON.stringify({fullName:name,email,phone,password})});
      const d=await r.json();if(!r.ok||!d.customer)throw new Error(d.error||"account_failed");
      useCustomer(d.customer);setPassword("");setBookingNotice("");
      setAccountNotice(t("You’re signed in. You can send your booking request when ready.","साइन इन हो गया। तैयार होने पर बुकिंग का अनुरोध भेजें।"));
      void loadBookings();
    }catch(e){setPassword("");setAccountNotice(failText(e instanceof Error?e.message:"account_failed"));}
    finally{setBusy(false);}
  };
  const requestDates = async (e:FormEvent<HTMLFormElement>) => {
    e.preventDefault();if(busy||checkingSession||bookingState!=="ready")return;setBookingNotice("");setRequestSent(false);
    if(!customer){
      setEmail(current=>current||contactEmail);
      setPhone(current=>current||contactPhone);
      accountEmailRef.current?.focus();
      return;
    }
    const finishDate = duration==="one" ? startDate : endDate;
    if(!startDate||!finishDate||!startTime||!endTime||startDate<today||finishDate<startDate||(startDate===finishDate&&endTime<=startTime)){
      setBookingNotice(t("Choose today or a future date. The event must end after it starts.","आज या आगे की तारीख चुनें। इवेंट खत्म होने का समय शुरू होने के बाद होना चाहिए।"));return;
    }
    const digits=contactPhone.replace(/\D/g,"");
    if(address.trim().length<5||!/^[+()\d .-]+$/.test(contactPhone.trim())||digits.length<7||digits.length>15){
      setBookingNotice(t("Enter the event address and a valid mobile number.","इवेंट का पता और सही मोबाइल नंबर दर्ज करें।"));return;
    }
    setBusy(true);
    try{
      const r=await fetch("/api/bookings",{method:"POST",headers:{"content-type":"application/json"},credentials:"same-origin",body:JSON.stringify({startDate,endDate:finishDate,startTime,endTime,serviceSlug:service,address:address.trim(),contactPhone:contactPhone.trim(),contactEmail:contactEmail.trim()})});
      const d=await r.json();
      if(r.status===401)throw new Error("customer_login_required");
      if(!r.ok||d.booking?.status!=="pending")throw new Error(d.error||"booking_failed");
      setRequestSent(true);
      setStartDate("");setEndDate("");setStartTime("");setEndTime("");setAddress("");void loadBookings();
    }catch(e){
      const code=e instanceof Error?e.message:"booking_failed";setBookingNotice(failText(code));
      if(code==="customer_login_required"){setCustomer(null);setBookings([]);setMode("login");setEmail(contactEmail);}
    }finally{setBusy(false);}
  };
  const logout=async()=>{
    if(busy)return;setBusy(true);
    try{
      const r=await fetch("/api/customer/logout",{method:"POST",credentials:"same-origin"});
      if(!r.ok)throw new Error();
      setCustomer(null);setBookings([]);setName("");setEmail("");setPhone("");setPassword("");
      setStartDate("");setEndDate("");setStartTime("");setEndTime("");setAddress("");setContactPhone("");setContactEmail("");setBookingNotice("");setRequestSent(false);setDuration("one");
      setAccountNotice(t("Signed out.","साइन आउट हो गया।"));
    }catch{setAccountNotice(t("Sign out failed. Try again.","साइन आउट नहीं हुआ। फिर कोशिश करें।"));}finally{setBusy(false);}
  };
  return <SiteFrame eyebrow={t("THE GOLDEN FILMS BOOKING DESK","गोल्डन फिल्म्स बुकिंग")} title={t("Book a service","बुकिंग करें")}>
    <p className="booking-intro">{t("Pick your date and time, add your contact details, and send. Your booking is confirmed only after we approve it.","तारीख और समय चुनें। अपना पता और नंबर दें, फिर रिक्वेस्ट भेजें। हमारी मंज़ूरी के बाद ही बुकिंग पक्की होगी।")}</p>
    <p><a className="text-link" href={localizedPath(availabilityPath,language)}>{t("Need help? Contact us","मदद चाहिए? हमसे बात करें")} <ArrowRight size={15} aria-hidden="true"/></a></p>
    <div className="booking-layout">
      <section className="service-card booking-card" aria-labelledby="booking-details-heading">
        <p className="eyebrow">01 · {t("Date, time and contact","तारीख, समय और संपर्क")}</p><h2 id="booking-details-heading">{t("When and where?","कार्यक्रम कब और कहाँ है?")}</h2>
        <form className="enquiry-form" onSubmit={requestDates}>
          <label>{t("Service","सेवा")}<select name="serviceSlug" disabled={busy} value={service} onChange={e=>setService(e.target.value)}>{expandedServices?<>
            {bookingServices.slice(0,2).map(([id,en,local])=><optgroup key={id} label={t(en,local)}>
              <option value={id}>{t(en+" (general)",local+" (सामान्य)")}</option>
              {specificBookingServices.filter(([, , ,parent])=>parent===id).map(([slug,title,titleHi])=><option key={slug} value={slug}>{t(title,titleHi)}</option>)}
            </optgroup>)}
            <optgroup label={t("Editing","एडिटिंग")}>{bookingServices.slice(2).map(([id,en,local])=><option key={id} value={id}>{t(en,local)}</option>)}</optgroup>
          </>:bookingServices.map(([id,en,local])=><option key={id} value={id}>{t(en,local)}</option>)}</select></label>
          <fieldset style={{minInlineSize:0,margin:0,padding:0,border:0}}>
            <legend style={{marginBottom:7,padding:0,fontWeight:600}}>{t("How many days?","कितने दिन?")}</legend>
            <div className="filter-row" style={{margin:0}}>
              <button type="button" className={"filter-chip "+(duration==="one"?"active":"")} aria-pressed={duration==="one"} disabled={busy} onClick={()=>setDuration("one")}>{t("One day","एक दिन")}</button>
              <button type="button" className={"filter-chip "+(duration==="multiple"?"active":"")} aria-pressed={duration==="multiple"} disabled={busy} onClick={()=>setDuration("multiple")}>{t("Multiple days","कई दिन")}</button>
            </div>
          </fieldset>
          <fieldset style={{minInlineSize:0,margin:0,padding:0,border:0}}>
            <legend style={{marginBottom:7,padding:0,fontWeight:600}}>{duration==="one"?t("Date and start time","तारीख और शुरू होने का समय"):t("Starts","शुरू होगा")}</legend>
            <div className="booking-filters">
              <label>{duration==="one"?t("Date","तारीख"):t("Start date","पहली तारीख")}<input required disabled={busy} name="startDate" type="date" min={today} value={startDate} onChange={e=>{const next=e.target.value;setStartDate(next);setEndDate(previous=>!previous||previous===startDate||previous<next?next:previous);}} aria-describedby="booking-date-hint"/></label>
              <label>{t("Start time","शुरू होने का समय")}<input required disabled={busy} name="startTime" type="time" value={startTime} onChange={e=>setStartTime(e.target.value)}/></label>
            </div>
          </fieldset>
          <fieldset style={{minInlineSize:0,margin:0,padding:0,border:0}}>
            <legend style={{marginBottom:7,padding:0,fontWeight:600}}>{duration==="one"?t("End time","खत्म होने का समय"):t("Ends","खत्म होगा")}</legend>
            <div className="booking-filters">
              {duration==="multiple"&&<label>{t("End date","आखिरी तारीख")}<input required disabled={busy} name="endDate" type="date" min={startDate||today} value={endDate} onChange={e=>setEndDate(e.target.value)} aria-describedby="booking-date-hint"/></label>}
              <label>{t("End time","खत्म होने का समय")}<input required disabled={busy} name="endTime" type="time" value={endTime} onChange={e=>setEndTime(e.target.value)}/></label>
            </div>
          </fieldset>
          <small id="booking-date-hint">{t("Times are in India time (IST).","समय भारत का है (IST)।")}</small>
          <label>{t("Event address","कार्यक्रम का पता")}<textarea required disabled={busy} name="address" rows={3} minLength={5} maxLength={500} value={address} onChange={e=>setAddress(e.target.value)}/></label>
          <label>{t("Mobile number","मोबाइल नंबर")}<input required disabled={busy} name="contactPhone" type="tel" autoComplete="tel" maxLength={30} value={contactPhone} onChange={e=>setContactPhone(e.target.value)}/></label>
          <label>{t("Email","ईमेल")}<input required disabled={busy} name="contactEmail" type="email" autoComplete="email" maxLength={254} value={contactEmail} onChange={e=>setContactEmail(e.target.value)}/></label>
          <button className="button button-gold" disabled={busy||checkingSession||bookingState!=="ready"} formNoValidate={!customer}>{busy?t("Please wait…","कृपया रुकें…"):customer?t("Send booking request","बुकिंग भेजें"):t("Sign in to send","भेजने के लिए लॉगिन करें")}</button>
        </form>
        {bookingState==="loading"&&<div className="booking-progress" role="status"><span aria-hidden="true"/>{t("Checking booking service…","बुकिंग सेवा जाँची जा रही है…")}</div>}
        {bookingState==="unavailable"&&<div className="booking-empty" role="status"><p>{unavailableCopy.description}</p><a className="text-link" href={localizedPath(availabilityPath,language)}>{t("Contact Golden Films","Golden Films से संपर्क करें")} <ArrowRight size={15}/></a><button type="button" className="button button-outline" onClick={()=>setReadinessVersion(n=>n+1)}>{t("Retry","फिर कोशिश करें")}</button></div>}
        {requestSent&&<p className="form-notice" role="status" style={customerBookingNoticeStyle}><strong>{t("Request sent","रिक्वेस्ट भेज दी गई")}</strong><br/>{bookingPaymentsReady?t("Not confirmed yet. Wait for the advance amount under Booking status before paying.","बुकिंग अभी पक्की नहीं है। नीचे बुकिंग की स्थिति में रकम दिखे, तभी एडवांस भेजें।"):t("Not confirmed yet. Check Booking status for our reply.","बुकिंग अभी पक्की नहीं है। जवाब नीचे बुकिंग की स्थिति में देखें।")}</p>}
        {bookingNotice&&<p className="form-notice" role="status" style={customerBookingNoticeStyle}>{bookingNotice}</p>}
      </section>
      <section className="service-card booking-card" id="booking-account" aria-labelledby="account-heading">
        <p className="eyebrow">02 · {t("Your account","आपका खाता")}</p>
        {checkingSession?<><h2 id="account-heading">{t("Your booking account","आपका बुकिंग खाता")}</h2><div className="booking-progress" role="status"><span aria-hidden="true"/>{t("Checking your session…","सेशन जाँचा जा रहा है…")}</div></>:!customer?<><h2 id="account-heading">{t("Sign in to book","बुकिंग के लिए लॉगिन करें")}</h2>
          <div className="filter-row" role="group" aria-label={t("Account options","खाते के विकल्प")}>
            <button type="button" className={"filter-chip "+(mode==="login"?"active":"")} aria-pressed={mode==="login"} disabled={busy} onClick={()=>{setMode("login");setPassword("");setAccountNotice("");}}>{t("Sign in","लॉगिन करें")}</button>
            <button type="button" className={"filter-chip "+(mode==="register"?"active":"")} aria-pressed={mode==="register"} disabled={busy} onClick={()=>{setMode("register");setPassword("");setAccountNotice("");}}>{t("Create account","नया खाता बनाएँ")}</button>
          </div>
          <form className="enquiry-form" onSubmit={auth}>
            {mode==="register"&&<><label>{t("Full name","पूरा नाम")}<input required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>{t("Phone","फोन")}<input required type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)}/></label></>}
            <label>{t("Account email","खाते का ईमेल")}<input ref={accountEmailRef} required type="email" autoComplete="username" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>
            <label>{t("Password","पासवर्ड")}<input required type="password" autoComplete={mode==="register"?"new-password":"current-password"} minLength={CUSTOMER_PASSWORD_MIN_LENGTH} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/>{mode==="register"&&<small>{t(`Use at least ${CUSTOMER_PASSWORD_MIN_LENGTH} characters. No special symbol needed.`,`कम से कम ${CUSTOMER_PASSWORD_MIN_LENGTH} अक्षर या अंक रखें। स्पेशल कैरेक्टर ज़रूरी नहीं।`)}</small>}</label>
            <button className="button button-gold" disabled={busy}>{busy?t("Please wait…","कृपया रुकें…"):mode==="register"?t("Create account","नया खाता बनाएँ"):t("Sign in","लॉगिन करें")}</button>
          </form>
        </>:<><div className="booking-account-heading"><h2 id="account-heading">{customer.full_name}</h2><button type="button" className="button button-outline" disabled={busy} onClick={logout}>{t("Sign out","साइन आउट")}</button></div>
          <p className="section-subtitle">{t("Signed in. You can edit the phone and email for this event before submitting.","साइन इन है। भेजने से पहले इस इवेंट का मोबाइल नंबर और ईमेल बदल सकते हैं।")}</p>
        </>}
        {bookingPaymentsReady&&<small>{t("Your account details and payment screenshot are not public.","आपके खाते की जानकारी और पेमेंट स्क्रीनशॉट सार्वजनिक नहीं हैं।")}</small>}
        {accountNotice&&<p className="form-notice" role="status" style={customerBookingNoticeStyle}>{accountNotice}</p>}
      </section>
    </div>
    {customer&&<section className="page-section" aria-labelledby="booking-history-heading"><p className="eyebrow">03 · {t("YOUR REQUESTS","आपके अनुरोध")}</p>
      <h2 id="booking-history-heading">{t("Booking status","बुकिंग की स्थिति")}</h2>
      {historyState==="error"?<p role="status">{t("Could not refresh requests.","अनुरोध लोड नहीं हुए।")} <button className="button button-outline" type="button" onClick={()=>void loadBookings()}>{t("Retry","फिर कोशिश करें")}</button></p>
      :historyState==="loading"?<p role="status">{t("Loading your requests…","आपके अनुरोध लोड हो रहे हैं…")}</p>
      :bookings.length===0?<p>{t("You have not sent a booking request yet.","आपने अभी कोई बुकिंग अनुरोध नहीं भेजा है।")}</p>
      :<div className="services-grid">{bookings.map(b=><article className="service-card booking-admin-row" style={{overflowWrap:"anywhere"}} key={b.id}>
        <span className={"booking-status status-"+b.status}>{bookingStatus[b.status]?.[hi?1:0]??b.status}</span><h3>{bookingDateLabel(b,language)}</h3><p>{bookingServiceLabel(b.service_slug,language)}</p>
        {b.request_kind==="date_range"?<p>{b.address}</p>:b.starts_at&&b.ends_at&&<p>{slotTimeLabel(b.starts_at,b.ends_at,language)}</p>}
        {b.admin_note&&<p>{b.admin_note}</p>}
        {bookingPaymentsReady&&b.requires_deposit===1&&["pending","confirmed","completed"].includes(b.status)&&<CustomerBookingPayment id={b.id} bookingStatus={b.status} language={language}/>}
      </article>)}</div>}
    </section>}
  </SiteFrame>;
}

function AdminBookingManager({canManagePayments}:{canManagePayments:boolean}) {
  const language=useSiteLanguage(), hi=language==="hi";
  const t=(en:string,hindi:string)=>hi?hindi:en;
  const [bookings,setBookings]=useState<Array<CustomerBooking & {full_name:string;email:string;phone:string}>>([]);
  const [slots,setSlots]=useState<Array<BookingSlot & {status:string;active_requests:number}>>([]);
  const [service,setService]=useState("photography"), [date,setDate]=useState(()=>studioDate(1));
  const [start,setStart]=useState("10:00"), [end,setEnd]=useState("11:00");
  const [notes,setNotes]=useState<Record<string,string>>({});
  const [message,setMessage]=useState(""), [active,setActive]=useState("");
  const [setup,setSetup]=useState<"checking"|"ready"|"pending"|"unavailable">("checking");
  const [view,setView]=useState<"pending"|"all">("pending");
  const [legacyOpen,setLegacyOpen]=useState(false);
  const [bookingPaymentsReady,setBookingPaymentsReady]=useState(false);
  const [legacyState,setLegacyState]=useState<"loading"|"ready"|"error">("loading");
  const appendError=(code:string)=>({
    booking_state_conflict:t("This request changed. Refresh and review it again.","यह अनुरोध बदल गया है। रिफ्रेश करके फिर देखें।"),
    booking_not_pending:t("This request is no longer pending.","इस अनुरोध की समीक्षा हो चुकी है।"),
    slot_has_active_booking:t("You cannot block a slot with an active request.","सक्रिय अनुरोध वाला स्लॉट बंद नहीं कर सकते।"),
    slot_exists:t("A slot already uses these details.","इन विवरणों वाला स्लॉट पहले से मौजूद है।"),
    validation_failed:t("Check the details and try again.","जानकारी जाँचकर फिर कोशिश करें।"),
  })[code as "booking_state_conflict"] || t("Could not complete the update. Refresh to check the latest status.","अपडेट नहीं हुआ। नई स्थिति देखने के लिए रिफ्रेश करें।");
  const reload=async(signal?:AbortSignal)=>{
    const response=await fetch("/api/admin/bookings",{credentials:"same-origin",cache:"no-store",signal});
    if(!response.ok)throw new Error("booking_load_failed");
    const data=await response.json();
    if(!signal?.aborted)setBookings(data.bookings||[]);
  };
  const reloadLegacy=async(signal?:AbortSignal)=>{
    setLegacyState("loading");
    try{
      const response=await fetch("/api/admin/slots",{credentials:"same-origin",cache:"no-store",signal});
      if(!response.ok)throw new Error();
      const data=await response.json();
      if(!signal?.aborted){setSlots(data.slots||[]);setLegacyState("ready");}
    }catch{if(!signal?.aborted)setLegacyState("error");}
  };
  const check=async(signal?:AbortSignal)=>{
    setSetup("checking");
    try{
      const r=await fetch("/api/ready",{cache:"no-store",signal});
      if(!r.ok)throw new Error();
      const data=await r.json() as {readiness?:string;capabilities?:{customerBooking?:boolean;bookingDateRange?:boolean;bookingPayments?:boolean}};
      if(data.readiness!=="ready")throw new Error();
      if(signal?.aborted)return;
      setBookingPaymentsReady(data.capabilities?.bookingPayments===true);
      if(data.capabilities?.customerBooking!==true&&data.capabilities?.bookingDateRange!==true){setSetup("pending");return;}
      await reload(signal);
      if(!signal?.aborted)setSetup("ready");
    }catch{if(!signal?.aborted)setSetup("unavailable");}
  };
  useEffect(()=>{const c=new AbortController();void check(c.signal);return ()=>c.abort();},[]);
  useEffect(()=>{
    if(!legacyOpen)return;
    const c=new AbortController();void reloadLegacy(c.signal);return ()=>c.abort();
  },[legacyOpen]);
  const mutate=async(key:string,url:string,body:Record<string,string>,success:string)=>{
    if(active)return false;
    setActive(key);setMessage("");
    try{
      const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},credentials:"same-origin",body:JSON.stringify(body)});
      const data=await r.json();
      if(!r.ok){setMessage(appendError(data.error));return false;}
      try{
        await reload();
        if(legacyOpen)await reloadLegacy();
        setMessage(success);
      }catch{setMessage(success+" "+t("The list could not refresh. Refresh before acting again.","सूची ताज़ा नहीं हुई। फिर बदलाव करने से पहले रिफ्रेश करें।"));setSetup("unavailable");}
      return true;
    }catch{setMessage(t("Could not verify the update. Refresh before trying again.","अपडेट की पुष्टि नहीं हुई। दोबारा कोशिश से पहले रिफ्रेश करें।"));setSetup("unavailable");return false;}
    finally{setActive("");}
  };
  const addSlot=(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();
    if(end<=start||date<studioDate()){setMessage(t("Choose today or a future date, with an end time after the start.","आज या आगे की तारीख चुनें। खत्म होने का समय शुरू होने के बाद रखें।"));return;}
    void mutate("add","/api/admin/slots",{serviceSlug:service,date,startsAt:start,endsAt:end},t("Slot added.","स्लॉट जोड़ दिया।"));
  };
  const change=async(id:string,status:string)=>{
    if(["rejected","cancelled"].includes(status)&&!window.confirm(status==="rejected"?t("Decline this booking request?","इस बुकिंग अनुरोध को अस्वीकार करें?"):t("Cancel this confirmed booking?","इस पक्की बुकिंग को रद्द करें?")))return;
    const ok=await mutate(id,"/api/admin/bookings/status",{id,status,adminNote:notes[id]||""},t("Booking updated.","बुकिंग की स्थिति अपडेट हो गई।"));
    if(ok)setNotes(previous=>({...previous,[id]:""}));
  };
  const block=(id:string,status:string)=>void mutate(id,"/api/admin/slots/status",{id,status},status==="blocked"?t("Slot blocked.","स्लॉट बंद कर दिया।"):t("Slot opened.","स्लॉट खोल दिया।"));
  const pending=bookings.filter(row=>row.status==="pending");
  const shown=view==="pending"?pending:bookings;
  const label=(id:string)=>bookingServiceLabel(id,language);
  return <section id="admin-bookings" className="page-section">
    <p className="eyebrow">{t("OWNER WORKSPACE","स्टूडियो प्रबंधन")}</p><h2>{t("Customer bookings","ग्राहकों की बुकिंग")}</h2>
    {message&&<p className="form-notice" role="status">{message}</p>}
    {setup!=="ready"?<article className="service-card" role="status"><h3>{setup==="checking"?t("Loading booking requests","बुकिंग अनुरोध लोड हो रहे हैं"):setup==="pending"?t("Booking is not enabled here","यहाँ बुकिंग चालू नहीं है"):t("Could not load booking requests","बुकिंग अनुरोध लोड नहीं हुए")}</h3>
      {setup!=="checking"&&<button className="button button-outline" type="button" onClick={()=>void check()}>{t("Reload bookings","बुकिंग फिर लोड करें")}</button>}</article>:<>
      <article className="service-card booking-admin-row">
        <h3>{hi?pending.length+" अनुरोधों की समीक्षा बाकी":pending.length+" pending "+(pending.length===1?"request":"requests")}</h3>
        <p className="section-subtitle">{t("A request is not a confirmed booking until you approve it.","आपकी मंज़ूरी मिलने पर ही बुकिंग पक्की होगी।")}</p>
        <a className="text-link" href={localizedPath(bookingPath,language)}>{t("View customer page","ग्राहक पेज देखें")} <ArrowRight size={15}/></a>
      </article>
      <div className="section-heading"><h3>{t("Requests","अनुरोध")}</h3><div className="filter-row" role="group" aria-label={t("Filter booking requests","बुकिंग अनुरोध फ़िल्टर करें")}>
        <button type="button" className={"filter-chip "+(view==="pending"?"active":"")} aria-pressed={view==="pending"} onClick={()=>setView("pending")}>{t("Pending","समीक्षा बाकी")}</button>
        <button type="button" className={"filter-chip "+(view==="all"?"active":"")} aria-pressed={view==="all"} onClick={()=>setView("all")}>{t("All requests","सभी अनुरोध")}</button>
        <button type="button" className="filter-chip" disabled={!!active} onClick={()=>void check()}>{t("Refresh","रिफ्रेश")}</button></div></div>
      {shown.length===0?<p className="booking-empty">{view==="pending"?t("No pending booking requests.","कोई अनुरोध समीक्षा के लिए बाकी नहीं है।"):t("No booking requests.","कोई बुकिंग अनुरोध नहीं है।")}</p>:shown.map(b=><article className="service-card booking-admin-row" style={{overflowWrap:"anywhere"}} key={b.id}>
        <span className={"booking-status status-"+b.status}>{bookingStatus[b.status]?.[hi?1:0]??b.status}</span><h3>{b.full_name}</h3>
        <p>{label(b.service_slug)} · {bookingDateLabel(b,language)}{b.request_kind!=="date_range"&&b.starts_at&&b.ends_at?" · "+slotTimeLabel(b.starts_at,b.ends_at,language):""}</p>
        {b.request_kind==="date_range"&&<p><strong>{t("Event address","इवेंट का पता")}: </strong>{b.address}</p>}
        <p><strong>{t("Email","ईमेल")}: </strong>{b.contact_email||b.email}<br/><strong>{t("Mobile","मोबाइल")}: </strong>{b.contact_phone||b.phone}</p>
        {b.customer_note&&<p>{b.customer_note}</p>}
        {b.admin_note&&<p><strong>{t("Previous response","पिछला जवाब")}: </strong>{b.admin_note}</p>}
        {bookingPaymentsReady&&b.requires_deposit===1&&b.status==="pending"&&!canManagePayments&&<p>{t("The owner must verify the advance before confirming.","बुकिंग पक्की करने से पहले मालिक एडवांस की जाँच करेंगे।")}</p>}
        {bookingPaymentsReady&&b.requires_deposit===1&&canManagePayments&&["pending","confirmed","completed"].includes(b.status)&&<AdminBookingPayment id={b.id} bookingStatus={b.status} language={language} onVerified={async()=>{await reload();setView("all");setMessage(t("Payment verified and booking confirmed.","पेमेंट की जाँच हो गई। बुकिंग पक्की है।"));}}/>}
        {["pending","confirmed"].includes(b.status)&&<><label className="enquiry-form">{t("Customer-visible response","ग्राहक को दिखने वाला जवाब")}<input disabled={!!active} value={notes[b.id]??""} onChange={e=>{const value=e.target.value;setNotes(previous=>({...previous,[b.id]:value}));}} maxLength={1000} placeholder={t("Optional note","वैकल्पिक नोट")}/></label>
        <div className="filter-row">{b.status==="pending"?<>{b.requires_deposit!==1&&<button type="button" className="button button-gold" disabled={!!active} onClick={()=>void change(b.id,"confirmed")}>{t("Approve booking","बुकिंग मंज़ूर करें")}</button>}<button type="button" className="button button-outline" disabled={!!active} onClick={()=>void change(b.id,"rejected")}>{t("Decline","अस्वीकार करें")}</button></>:<><button type="button" className="button button-outline" disabled={!!active} onClick={()=>void change(b.id,"completed")}>{t("Mark complete","पूरी हुई चिह्नित करें")}</button><button type="button" className="button button-outline" disabled={!!active} onClick={()=>void change(b.id,"cancelled")}>{t("Cancel booking","बुकिंग रद्द करें")}</button></>}</div></>}
      </article>)}
      <details className="service-card booking-admin-row" open={legacyOpen} onToggle={e=>setLegacyOpen(e.currentTarget.open)}>
        <summary>{t("Legacy time slots","पुराने टाइम स्लॉट")}</summary>
        {legacyOpen&&<>
          <p>{t("Customers no longer choose time slots. These controls are only for the old slot system.","ग्राहक अब टाइम स्लॉट नहीं चुनते। ये विकल्प सिर्फ़ पुराने स्लॉट सिस्टम के लिए हैं।")}</p>
          {legacyState==="loading"?<p role="status">{t("Loading legacy slots…","पुराने स्लॉट लोड हो रहे हैं…")}</p>
          :legacyState==="error"?<button type="button" className="button button-outline" onClick={()=>void reloadLegacy()}>{t("Reload legacy slots","पुराने स्लॉट फिर लोड करें")}</button>:<>
            <form className="enquiry-form" onSubmit={addSlot}>
              <label>{t("Service","सेवा")}<select disabled={!!active} value={service} onChange={e=>setService(e.target.value)}>{bookingServices.map(([v,en,local])=><option key={v} value={v}>{t(en,local)}</option>)}</select></label>
              <label>{t("Date","तारीख")}<input disabled={!!active} type="date" required min={studioDate()} value={date} onChange={e=>setDate(e.target.value)}/></label>
              <div className="booking-filters"><label>{t("Starts at (IST)","शुरू होने का समय (IST)")}<input disabled={!!active} type="time" required value={start} onChange={e=>setStart(e.target.value)}/></label><label>{t("Ends at (IST)","खत्म होने का समय (IST)")}<input disabled={!!active} type="time" required value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
              <button className="button button-gold" disabled={!!active}>{active==="add"?t("Saving…","सेव हो रहा है…"):t("Open legacy slot","पुराना स्लॉट खोलें")}</button>
            </form>
            {slots.length===0&&<p className="booking-empty">{t("No legacy slots.","कोई पुराना स्लॉट नहीं है।")}</p>}
            {slots.map(s=><article className="service-card booking-admin-row" key={s.id}><p>{label(s.service_slug)} · {slotDateLabel(s.slot_date,language)} · {slotTimeLabel(s.starts_at,s.ends_at,language)}</p>
              <p className="section-subtitle">{s.status==="available"?t("Open","खुला"):t("Blocked","बंद")} · {s.active_requests} {t("active requests","सक्रिय अनुरोध")}</p>
              <button type="button" className="button button-outline" disabled={!!active||(s.status==="available"&&s.active_requests>0)} onClick={()=>block(s.id,s.status==="available"?"blocked":"available")}>{s.status==="available"?t("Block slot","स्लॉट बंद करें"):t("Open slot","स्लॉट खोलें")}</button>
            </article>)}
          </>}
        </>}
      </details>
    </>}
  </section>;
}

type PublicProject = {
  id: string; slug: string; category_slug: string; cover_image_url: string; status: string; is_featured: number;
  location: string | null; project_date: string | null; title_en?: string; title_hi?: string;
  description_en?: string; description_hi?: string;
};
type PublicProjectMedia = { id: string; project_id: string; media_type: string; preview_url: string; alt_en: string; alt_hi: string; sort_order: number };

function PortfolioPageContent() {
  const language = useSiteLanguage();
  const content = usePublishedPageContent("portfolio") ?? {};
  const visualAssets=usePendingSiteAssets();
  const [liveProjects, setLiveProjects] = useState<PublicProject[]>([]);
  const [liveMedia, setLiveMedia] = useState<PublicProjectMedia[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const requested = new URLSearchParams(window.location.search).get("category");
  const selected = categories.find(item => item.id === requested);
  const [group, setGroup] = useState(selected?.group ?? "all");
  useEffect(() => {
    if (window.location.hash !== "#portfolio-projects") return;
    const frame = requestAnimationFrame(() => document.getElementById("portfolio-projects")?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, []);
  const groupLabels: Record<string, string> = language === "hi"
    ? { photography: "फोटोग्राफी", videography: "वीडियोग्राफी", editing: "एडिटिंग" }
    : { photography: "Photography", videography: "Videography", editing: "Editing" };
  useEffect(() => {
    let active = true;
    fetch("/api/projects?limit=48", { cache: "no-store" })
      .then(async response => { if (!response.ok) throw new Error("portfolio_unavailable"); return response.json() as Promise<{ projects?: PublicProject[]; media?: PublicProjectMedia[] }>; })
      .then(data => {
        if (!active || !data) return;
        setLiveProjects(data.projects ?? []);
        setLiveMedia(data.media ?? []);
        setLoadState("ready");
      })
      .catch(() => { if (active) setLoadState("error"); });
    return () => { active = false; };
  }, []);
  const visibleProjects = selected ? liveProjects.filter(project => categoryMatches(selected.id, project.category_slug)) : liveProjects;
  const publishedImages = new Set(visibleProjects.map(project => project.cover_image_url));
  const sampleProjects = projects.filter(project => !(publishedImages.has(project.image) && !visualAssets?.["sample-"+project.id]?.url) && (selected ? project.category.en === selected.title.en : project.featured));
  const categoryTitle = (slug: string) => {
    const category = categories.find(item => categoryMatches(item.id, slug));
    return category ? category.title[language] : slug.replaceAll("-", " ");
  };
  return <SiteFrame eyebrow="SELECTED STORIES" title={(language === "hi" ? content.titleHi : content.titleEn) || (language === "hi" ? "पोर्टफोलियो" : "Portfolio")}>
    <PublishedPageCover content={content} language={language} />
    <p className="section-subtitle">{(language === "hi" ? content.textHi : content.textEn) || (language === "hi" ? "पोर्टफोलियो की कैटेगरी और प्रकाशित प्रोजेक्ट देखें। नमूना कार्ड डेमो के रूप में चिह्नित हैं।" : "Browse portfolio categories and published projects. Sample cards are labelled as demos.")}</p>
    <div className="portfolio-filter" role="group" aria-label={language === "hi" ? "कैटेगरी फ़िल्टर" : "Filter categories"}>
      {["all", "photography", "videography", "editing"].map(key => <button type="button" key={key} className={group === key ? "filter-chip active" : "filter-chip"} aria-pressed={group === key} onClick={() => setGroup(key)}>{key === "all" ? (language === "hi" ? "सभी" : "All categories") : groupLabels[key]}</button>)}
    </div>
    <div className="category-grid edition-gallery">{categories.filter(item => group === "all" || item.group === group).map(item => <article className="category-card" key={item.id}>
      <div className="category-image gallery-link" data-photo-frame><img {...assetPhoto(visualAssets,"category-"+item.id,item.image,item.imageAlt[language],language)} loading="lazy" />{visualAssets && !visualAssets["category-"+item.id]?.url && <span className="demo-tag">{language === "hi" ? "डेमो" : "DEMO"}</span>}<PhotoTrigger language={language}/></div>
      <div className="category-card-copy"><h3><a className="photo-card-link" href={portfolioCategoryPath(item.id, language)} aria-current={selected?.id === item.id ? "location" : undefined}>{item.title[language]}</a></h3><p>{groupLabels[item.group]}</p></div>
    </article>)}</div>
    <section id="portfolio-projects" className="page-section gallery-results" aria-labelledby="gallery-heading">
      <div className="section-heading">
        <div><p className="eyebrow">{language === "hi" ? "गैलरी" : "THE GALLERY"}</p>
        <h2 id="gallery-heading">{selected?.title[language] ?? (language === "hi" ? "सभी प्रोजेक्ट" : "All projects")}</h2></div>
        {selected && <a className="button button-outline" href={localizedPath("/portfolio/#portfolio-projects", language)}>{language === "hi" ? "सभी कैटेगरी" : "All categories"} <ArrowRight size={15}/></a>}
      </div>
      {loadState === "loading" && <p role="status">{language === "hi" ? "प्रकाशित प्रोजेक्ट लोड हो रहे हैं…" : "Loading published work…"}</p>}
      {loadState === "error" && <p role="status">{language === "hi" ? "प्रकाशित काम अभी लोड नहीं हुआ। नमूने नीचे हैं।" : "Published work could not load. Any available samples are shown below."}</p>}
      {loadState === "ready" && visibleProjects.length === 0 && sampleProjects.length === 0 && <p className="section-subtitle">{language === "hi" ? "इस कैटेगरी में अभी कोई प्रकाशित प्रोजेक्ट नहीं है।" : "There are no published projects in this selection yet."}</p>}
      {visibleProjects.length > 0 && <h3>{language === "hi" ? "प्रकाशित प्रोजेक्ट" : "Published projects"}</h3>}
      <div className="portfolio-published-list" style={{display:"grid",gap:24}}> {visibleProjects.map(project => {
        const title = (language === "hi" ? project.title_hi : project.title_en) || project.title_en || project.slug;
        const description = language === "hi" ? project.description_hi : project.description_en;
        const projectMedia = liveMedia.filter(item => item.project_id === project.id);
        const galleryPhotos = projectMedia.filter(item => item.media_type === "image" && item.preview_url !== project.cover_image_url);
        const videos = projectMedia.filter(item => item.media_type !== "image");
        return <article className="project-card portfolio-published-project" key={project.id}>
          <div className="portfolio-project-summary" style={{display:"grid",gap:20}}>
            <div className="project-image" data-photo-frame><img src={project.cover_image_url} alt={title} loading="lazy" decoding="async" /><PhotoTrigger language={language}/></div>
            <div className="project-card-copy">
              <h4>{title}</h4><p>{categoryTitle(project.category_slug)}{project.location ? " · " + project.location : ""}</p>
              {description && <p className="section-subtitle" style={{fontSize:"inherit",lineHeight:1.6,textTransform:"none",letterSpacing:"normal",overflowWrap:"anywhere"}}>{description}</p>}
              {videos.map(item => <p key={item.id}><a className="text-link" href={item.preview_url} target="_blank" rel="noopener noreferrer">{language === "hi" ? "वीडियो देखें" : "Watch video"} <ArrowRight size={15}/></a></p>)}
            </div>
          </div>
          {galleryPhotos.length > 0 && <ul className="portfolio-project-gallery" style={{display:"grid",gap:10,margin:"16px 0 0",padding:0}} aria-label={language === "hi" ? "प्रोजेक्ट की तस्वीरें" : "Project photos"}>
            {galleryPhotos.map(item => <li key={item.id} className="category-image portfolio-project-photo" data-photo-frame>
              <img src={item.preview_url} alt={(language === "hi" ? item.alt_hi : item.alt_en) || item.alt_en || title} loading="lazy" decoding="async" /><PhotoTrigger language={language}/>
            </li>)}
          </ul>}
        </article>;
      })}</div>
      {sampleProjects.length > 0 && <section className="page-section">
        <h3>{language === "hi" ? "नमूना गैलरी" : "Sample gallery"}</h3>
        <p className="section-subtitle">{language === "hi" ? "ये डेमो तस्वीरें हैं, सत्यापित क्लाइंट प्रोजेक्ट नहीं।" : "These are demo visuals, not verified client projects."}</p>
        <div className="featured-grid">{sampleProjects.map(p => <article className="project-card" key={p.id}>
          <div className="project-image" data-photo-frame><img {...assetPhoto(visualAssets,"sample-"+p.id,p.image,p.imageAlt[language],language)} loading="lazy" /><span className="demo-tag">{language === "hi" ? "डेमो" : "DEMO"}</span><PhotoTrigger language={language}/></div>
          <div className="project-card-copy"><h4>{p.title[language]}</h4><p>{p.category[language]}</p></div>
        </article>)}</div>
      </section>}
    </section>
  </SiteFrame>;
}

export default function Pages() {
  const path = window.location.pathname.replace(/\/$/, "") || "/";
  const language = useSiteLanguage();
  useEffect(() => { applySeoMetadata(path, language); }, [path, language]);
  if (path === "/book") return <CustomerBookingPage />;
  if (path === "/portfolio") return <PortfolioPageContent />;
  if (path === "/services") return <ServicesContentPage />;
  if (path === "/about") return <AboutContentPage />;
  if (path === "/showreel") return <ShowreelContentPage />;
  if (path === "/contact") return <ContactContentPage />;
  if (path === "/login") return <AdminLoginPage />;
  if (path === "/register") return <SiteFrame eyebrow="ADMIN AREA" title="Initial Admin Setup">
    <div className="service-card" style={{ maxWidth: 620 }}>
      <ShieldCheck size={30}/><h2>Public registration is disabled</h2>
      <p>The first owner account can only be created after a server-side setup secret is configured. This page never asks you to expose that secret in the browser.</p>
      <a className="text-link" href="/login">Go to admin login <ArrowRight size={15}/></a>
    </div>
  </SiteFrame>;
  if (path === "/admin") return <AdminDashboardPage />;
  return <SiteFrame eyebrow="PAGE NOT FOUND" title="404 — Page not found"><p className="section-subtitle">The page you requested does not exist.</p><a href={localizedPath("/", language)} className="button button-gold">Go Home</a></SiteFrame>;
}
