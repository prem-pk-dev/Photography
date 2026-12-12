import { useEffect, useState, type FormEvent } from "react";
import { Aperture, ArrowLeft, ArrowRight, Camera, Clapperboard, Film, Image, LockKeyhole, ShieldCheck, WandSparkles, LogOut, LayoutDashboard, Menu, X } from "lucide-react";
import { categories, projects } from "./data";
import { applySeoMetadata, getBookingUnavailableCopy } from "./seo";
import { availabilityPath, categoryMatches, localizedPath, portfolioCategoryPath } from "./publicRoutes";
import { bookingPath, bookingStatus, slotDateLabel, slotTimeLabel, studioDate } from "./bookingUi";

const nav = [
  ["Home", "/"], ["Portfolio", "/portfolio/"], ["Services", "/services/"],
  ["About", "/about/"], ["Showreel", "/showreel/"], ["Contact", "/contact/"], ["Booking", bookingPath]
];

function getSiteLanguage(): "en" | "hi" {
  return new URLSearchParams(window.location.search).get("lang") === "hi" ? "hi" : "en";
}

function SiteFrame({ title, eyebrow, children }: { title: string; eyebrow: string; children: React.ReactNode }) {
  const language = getSiteLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const params = new URLSearchParams(window.location.search);
  const nextParams = new URLSearchParams(params);
  nextParams.set("lang", language === "en" ? "hi" : "en");
  const languageHref = window.location.pathname + "?" + nextParams.toString();
  const labels: Record<string, string> = language === "hi"
    ? { Home: "होम", Portfolio: "पोर्टफोलियो", Services: "सेवाएँ", About: "परिचय", Showreel: "शो-रील", Contact: "संपर्क", Booking: "बुकिंग" }
    : {};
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
  return <div className={publicPage ? "site-shell public-shell" : "site-shell admin-shell"}>
    <a className="skip-link" href="#main-content">{language === "hi" ? "मुख्य सामग्री पर जाएँ" : "Skip to content"}</a>
    <header className="site-header">
      <a className="brand" href={localizedPath("/", language)} aria-label={language === "hi" ? "गोल्डन फिल्म्स होम" : "Golden Films home"}>
        <span className="brand-mark"><Aperture size={28} strokeWidth={1.6} /></span>
        <span className="brand-copy"><strong>GOLDEN <em>FILMS</em></strong><small>PHOTOGRAPHY · FILMS · EDITING</small></span>
      </a>
      <button
        className="mobile-menu-toggle"
        type="button"
        aria-label={menuOpen ? (language === "hi" ? "मेन्यू बंद करें" : "Close navigation") : (language === "hi" ? "मेन्यू खोलें" : "Open navigation")}
        aria-expanded={menuOpen}
        aria-controls="site-navigation"
        onClick={() => setMenuOpen(open => !open)}
      >
        {menuOpen ? <X size={22} /> : <Menu size={22} />}
      </button>
      <nav id="site-navigation" className={`main-nav ${menuOpen ? "is-open" : ""}`} aria-label={language === "hi" ? "मुख्य नेविगेशन" : "Main navigation"}>
        {nav.map(([label, href]) => <a key={href} href={localizedPath(href, language)} aria-current={current === (href.replace(/\/$/, "") || "/") ? "page" : undefined} onClick={() => setMenuOpen(false)}>{labels[label] || label}</a>)}
      </nav>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <a className="button button-outline" href={languageHref} lang={language === "en" ? "hi" : "en"} aria-label={language === "en" ? "हिंदी में देखें" : "View in English"}>{language === "en" ? "हिंदी" : "English"}</a>
        <a className="button button-gold header-cta" href={localizedPath(availabilityPath, language)}>{language === "hi" ? "उपलब्धता पूछें" : "Check availability"} <ArrowRight size={15} /></a>
      </div>
    </header>
    {params.get("preview") === "1" && <div className="demo-banner">{language === "hi" ? "ड्राफ़्ट प्रीव्यू — अप्रकाशित पेज सामग्री" : "Draft preview — unpublished page content"}</div>}
    <main id="main-content" tabIndex={-1} className="section-wrap inner-page">
      <p className="eyebrow"><span />{translatedEyebrow}</p><h1>{title}</h1>{children}
      <p style={{ marginTop: 48 }}><a className="button button-outline" href={localizedPath("/", language)}><ArrowLeft size={16} />{language === "hi" ? "होम पर वापस जाएँ" : "Back to Home"}</a></p>
    </main>
    <footer className="section-wrap" style={{ paddingTop: 24, paddingBottom: 24 }}>GOLDEN FILMS · {language === "hi" ? "फोटोग्राफी · फिल्में · एडिटिंग" : "Photography · Films · Editing"}</footer>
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
    <div className="service-card" style={{ maxWidth: 520 }}>
      <LockKeyhole size={30}/><h2>Sign in to Golden Films</h2>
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
  heroTitleEn: "Moments into timeless stories.",
  heroTitleHi: "पलों को यादगार कहानियों में बदलें।",
  heroTextEn: "Photography, cinematic films and thoughtful editing for the moments and brands that matter.",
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

  return <div style={{ marginTop: 24 }}>
    <h3>Revision history · {page}</h3>
    {loading && <p className="section-subtitle">Loading revisions…</p>}
    {!loading && revisions.length === 0 && <p className="section-subtitle">No saved revisions yet.</p>}
    {revisions.map(revision => <div key={revision.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 0", borderTop: "1px solid #333" }}>
      <div><strong>{revision.revision_status}</strong><p className="section-subtitle">{revision.created_at}</p></div>
      <button className="button button-outline" type="button" disabled={Boolean(busyId)} onClick={() => void restore(revision)}>{busyId === revision.id ? "Restoring…" : "Restore as draft"}</button>
    </div>)}
    {message && <p role="status" className="form-notice">{message}</p>}
  </div>;
}

function AdminHomeContentEditor({ canPublish }: { canPublish: boolean }) {
  const [values, setValues] = useState<Record<string, string>>(defaultHomeContent);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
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
            setSaved(false);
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
    setMessage("");
  };

  const saveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content/save", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page: "home", content: values })
      });
      if (!response.ok) throw new Error("save_failed");
      setSaved(true);
      setMessage("Draft saved. Publish it when you are ready.");
    } catch {
      setMessage("Could not save the draft. Check the database migration and try again.");
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!saved || saving) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content/publish", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page: "home" })
      });
      if (!response.ok) throw new Error("publish_failed");
      setMessage("Homepage content published.");
    } catch {
      setMessage("Could not publish. Save the draft and check the database migration.");
    } finally {
      setSaving(false);
    }
  };

  return <section className="service-card" style={{ marginTop: 30 }}>
    <p className="eyebrow"><span/> CONTENT MANAGEMENT</p>
    <h2>Homepage content editor</h2>
    <p className="section-subtitle">Edit plain text in English and Hindi. Save a draft first, then publish explicitly. HTML and scripts are not accepted.</p>
    {loading && <p className="section-subtitle">Loading saved content…</p>}
    {!loading && <form onSubmit={saveDraft}>
      <div className="services-grid" style={{ marginTop: 20 }}>
        {homeContentFields.map(field => <label key={field.key} style={{ display: "grid", gap: 8, alignContent: "start", fontSize: 12 }}>
          <span>{field.label}</span>
          {("multiline" in field && field.multiline)
            ? <textarea value={values[field.key]} maxLength={field.max} rows={3} onChange={event => updateValue(field.key, event.target.value)} required style={{ width: "100%", resize: "vertical", padding: 12, color: "#eee", background: "#111416", border: "1px solid #45413a" }} />
            : <input value={values[field.key]} maxLength={field.max} onChange={event => updateValue(field.key, event.target.value)} required style={{ width: "100%", padding: 12, color: "#eee", background: "#111416", border: "1px solid #45413a" }} />}
        </label>)}
      </div>
      {message && <p role="status" className="form-notice" style={{ marginTop: 16 }}>{message}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 20 }}>
        <button className="button button-outline" type="submit" disabled={saving}>{saving ? "Saving…" : "Save draft"}</button>
        <button className="button button-outline" type="button" disabled={!saved || saving} onClick={() => window.open("/?preview=1", "_blank", "noopener,noreferrer")}>Preview draft</button>
        <button className="button button-gold" type="button" disabled={!canPublish || !saved || saving} onClick={publish}>{saving ? "Working…" : canPublish ? "Publish homepage" : "Owner only"}</button>
      </div>
    </form>}
    <AdminContentRevisionHistory page="home" onRestored={content => {
      const merged = { ...defaultHomeContent, ...content };
      setValues(merged);
      setSaved(true);
      setMessage("Revision restored as a draft. Review it before publishing.");
    }} />
  </section>;
}

type EditablePage = "about" | "services" | "showreel" | "contact";
type PageContentFields = Record<string, { label: string; max: number; multiline?: boolean; url?: boolean }>;
const secondaryPageFields: Record<EditablePage, PageContentFields> = {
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
    videoUrl: { label: "Approved YouTube/Vimeo URL (optional)", max: 500, url: true },
  },
  contact: {
    titleEn: { label: "Page title · English", max: 120 }, titleHi: { label: "Page title · Hindi", max: 120 },
    textEn: { label: "Description · English", max: 700, multiline: true }, textHi: { label: "Description · Hindi", max: 700, multiline: true },
  },
};
const defaultSecondaryContent: Record<EditablePage, Record<string, string>> = {
  about: { titleEn: "About Golden Films", titleHi: "Golden Films के बारे में", textEn: "Golden Films is a photography, videography, photo-editing and video-editing portfolio.", textHi: "Golden Films फोटोग्राफी, वीडियोग्राफी, फोटो एडिटिंग और वीडियो एडिटिंग का पोर्टफोलियो है।" },
  services: { titleEn: "Creative Services", titleHi: "क्रिएटिव सेवाएँ", introEn: "Photography, filmmaking and editing for meaningful moments and brands.", introHi: "खास पलों और ब्रांड्स के लिए फोटोग्राफी, फिल्ममेकिंग और एडिटिंग।" },
  showreel: { titleEn: "Showreel", titleHi: "शो-रील", textEn: "Approved video links can be added here.", textHi: "यहाँ मंजूर किए गए वीडियो लिंक जोड़े जा सकते हैं।", videoUrl: "" },
  contact: { titleEn: "Contact & Project Enquiry", titleHi: "संपर्क और प्रोजेक्ट पूछताछ", textEn: "Tell us about your project and preferred contact details.", textHi: "अपने प्रोजेक्ट और संपर्क विवरण के बारे में बताएँ।" },
};

function AdminSecondaryContentEditor({ canPublish }: { canPublish: boolean }) {
  const [page, setPage] = useState<EditablePage>("about");
  const [values, setValues] = useState<Record<string, string>>(defaultSecondaryContent.about);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSaved(false);
    setMessage("");
    fetch("/api/admin/content", { credentials: "same-origin", cache: "no-store" })
      .then(async response => {
        if (response.status === 401) { window.location.replace("/login"); return null; }
        if (!response.ok) throw new Error("content_unavailable");
        return response.json() as Promise<{ pages?: Array<{ page_slug: string; draft_json: string }> }>;
      })
      .then(data => {
        if (!active) return;
        let next = { ...defaultSecondaryContent[page] };
        const row = data?.pages?.find(item => item.page_slug === page);
        if (row) {
          try {
            const draft = JSON.parse(row.draft_json) as Record<string, unknown>;
            for (const key of Object.keys(next)) if (typeof draft[key] === "string") next[key] = draft[key] as string;
          } catch { /* Keep defaults if stored content is invalid. */ }
        }
        setValues(next);
      })
      .catch(() => { if (active) setMessage("Content storage is not available yet. Check the database migration."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page]);

  const saveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content/save", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page, content: values })
      });
      if (!response.ok) throw new Error("save_failed");
      setSaved(true);
      setMessage("Draft saved. Publish it when you are ready.");
    } catch { setMessage("Could not save the draft. Check the database migration and try again."); }
    finally { setSaving(false); }
  };

  const publish = async () => {
    if (!saved || saving) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content/publish", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page })
      });
      if (!response.ok) throw new Error("publish_failed");
      setMessage("Page content published.");
    } catch { setMessage("Could not publish. Save the draft and check the database migration."); }
    finally { setSaving(false); }
  };

  return <section className="service-card" style={{ marginTop: 24 }}>
    <p className="eyebrow"><span/> CONTENT MANAGEMENT</p><h2>Other page content</h2>
    <label style={{ display: "grid", gap: 8, maxWidth: 320, marginTop: 16, fontSize: 12 }}>
      Choose page
      <select value={page} onChange={event => setPage(event.target.value as EditablePage)} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }}>
        <option value="about">About</option><option value="services">Services</option><option value="showreel">Showreel</option><option value="contact">Contact</option>
      </select>
    </label>
    {loading ? <p className="section-subtitle">Loading saved content…</p> : <form onSubmit={saveDraft}>
      <div className="services-grid" style={{ marginTop: 20 }}>
        {Object.entries(secondaryPageFields[page]).map(([key, field]) => <label key={key} style={{ display: "grid", gap: 8, alignContent: "start", fontSize: 12 }}>
          <span>{field.label}</span>
          {field.multiline
            ? <textarea value={values[key] ?? ""} maxLength={field.max} rows={3} required onChange={event => { setValues(current => ({ ...current, [key]: event.target.value })); setSaved(false); }} style={{ width: "100%", resize: "vertical", padding: 12, color: "#eee", background: "#111416", border: "1px solid #45413a" }} />
            : <input type={field.url ? "url" : "text"} value={values[key] ?? ""} maxLength={field.max} required={!field.url} onChange={event => { setValues(current => ({ ...current, [key]: event.target.value })); setSaved(false); }} style={{ width: "100%", padding: 12, color: "#eee", background: "#111416", border: "1px solid #45413a" }} />}
        </label>)}
      </div>
      {message && <p role="status" className="form-notice" style={{ marginTop: 16 }}>{message}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 20 }}>
        <button className="button button-outline" type="submit" disabled={saving}>{saving ? "Saving…" : "Save draft"}</button>
        <button className="button button-outline" type="button" disabled={!saved || saving} onClick={() => window.open("/" + page + "?preview=1", "_blank", "noopener,noreferrer")}>Preview draft</button>
        <button className="button button-gold" type="button" disabled={!canPublish || !saved || saving} onClick={publish}>{saving ? "Working…" : canPublish ? "Publish page" : "Owner only"}</button>
      </div>
    </form>}
    <AdminContentRevisionHistory page={page} onRestored={content => {
      const merged = { ...defaultSecondaryContent[page], ...content };
      setValues(merged);
      setSaved(true);
      setMessage("Revision restored as a draft. Review it before publishing.");
    }} />
  </section>;
}

function usePublishedPageContent(page: EditablePage) {
  const [content, setContent] = useState<Record<string, string>>({});
  const isDraftPreview = new URLSearchParams(window.location.search).get("preview") === "1";
  useEffect(() => {
    let active = true;
    const endpoint = isDraftPreview
      ? "/api/admin/content/preview?page=" + encodeURIComponent(page)
      : "/api/content?page=" + encodeURIComponent(page);
    fetch(endpoint, { cache: "no-store", credentials: "same-origin" })
      .then(async response => {
        if (isDraftPreview && response.status === 401) { window.location.replace("/login"); return null; }
        return response.ok ? response.json() as Promise<{ content?: Record<string, string> }> : null;
      })
      .then(data => { if (active && data?.content) setContent(data.content); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [page, isDraftPreview]);
  return content;
}

function AboutContentPage() {
  const content = usePublishedPageContent("about");
  const language = getSiteLanguage();
  const values = [
    ["01", ...(language === "hi" ? ["कहानी, दिखावे से पहले", "हम केवल शॉट लिस्ट नहीं, बल्कि हर प्रोजेक्ट की भावना, लोगों और उद्देश्य से शुरुआत करते हैं।"] : ["Story before spectacle", "We start with the feeling, people and purpose behind each brief—not just a shot list."])],
    ["02", ...(language === "hi" ? ["सोची-समझी प्रक्रिया", "योजना, शूटिंग, चयन और अंतिम एडिटिंग को एक जुड़ी हुई रचनात्मक प्रक्रिया माना जाता है।"] : ["A considered process", "Planning, capture, selection and finishing are treated as one connected creative process."])],
    ["03", ...(language === "hi" ? ["ईमानदार प्रस्तुति", "पोर्टफोलियो के नमूनों पर स्पष्ट लेबल हैं। क्लाइंट की कहानियाँ और प्रमाण केवल अनुमति के बाद जोड़े जाते हैं।"] : ["Honest presentation", "Portfolio placeholders are clearly labelled. Client stories and credentials are only added after approval."])]
  ];
  return <SiteFrame eyebrow="THE CREATIVE BEHIND THE LENS" title={(language === "hi" ? content.titleHi : content.titleEn) || (language === "hi" ? "गोल्डन फिल्म्स के बारे में" : "About Golden Films")}>
    <p className="section-subtitle">{(language === "hi" ? content.textHi : content.textEn) || (language === "hi" ? "Golden Films एक विज़ुअल स्टोरीटेलिंग स्टूडियो है जो फोटोग्राफी, सिनेमैटिक वीडियोग्राफी, फोटो रीटचिंग और वीडियो एडिटिंग को एक साथ लाता है। इसका उद्देश्य लोगों, समारोहों और ब्रांड्स की कहानियों को साफ़, भावनात्मक और यादगार विज़ुअल्स में बदलना है।" : "Golden Films is a visual storytelling studio bringing photography, cinematic videography, photo retouching and video editing together. Its focus is to shape stories about people, celebrations and brands into clear, thoughtful and memorable visuals.")}</p>
    <div className="categories-footnote"><Image size={16}/> {language === "hi" ? "पोर्टफोलियो में नमूना/डेमो तस्वीरें हैं, सत्यापित क्लाइंट कार्य नहीं।" : "Portfolio visuals currently contain sample/demo images, not verified client work."}</div>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "हमारा नज़रिया" : "OUR POINT OF VIEW"}</p><h2>{language === "hi" ? "अच्छे विज़ुअल सिर्फ सुंदर नहीं होते।" : "Good visuals do more than look beautiful."}</h2><p className="section-subtitle">{language === "hi" ? "वे यादों को संजोते हैं, उत्पाद को समझाते हैं और लोगों को कहानी से जोड़ते हैं।" : "They help people remember a moment, understand a product and feel connected to a story."}</p><div className="services-grid">{values.map(([n,t,d])=><article className="service-card" key={n}><span className="service-icon large">{n}</span><h3>{t}</h3><p>{d}</p></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "हमारी सेवाएँ" : "WHAT WE BRING TOGETHER"}</p><h2>{language === "hi" ? "शूट से अंतिम डिलीवरी तक एक पूरी विज़ुअल कहानी।" : "One visual story, from capture to finish."}</h2><div className="services-grid">{(language === "hi" ? [{i:"01",t:"फोटोग्राफी",d:"लोगों, समारोहों, उत्पादों और ब्रांड्स के लिए तस्वीरें।"},{i:"02",t:"वीडियोग्राफी",d:"माहौल, गतिविधि और कहानी को दिखाते वीडियो।"},{i:"03",t:"फोटो एडिटिंग",d:"सावधानीपूर्वक रीटचिंग और रंगों में एकरूपता।"},{i:"04",t:"वीडियो एडिटिंग",d:"दर्शकों के अनुसार गति, ध्वनि, रंग और फॉर्मेट।"}] : [{i:"01",t:"Photography",d:"Still images for people, celebrations, products and brands."},{i:"02",t:"Videography",d:"Moving images shaped around atmosphere, action and story."},{i:"03",t:"Photo editing",d:"Careful retouching and consistent colour treatment."},{i:"04",t:"Video editing",d:"Pacing, sound, colour and formats suited to the intended audience."}]).map(x=><article className="service-card" key={x.i}><p className="eyebrow">{x.i}</p><h3>{x.t}</h3><p>{x.d}</p></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "हम कैसे काम करते हैं" : "HOW WE WORK"}</p><h2>{language === "hi" ? "पूछताछ से डिलीवरी तक स्पष्ट प्रक्रिया।" : "A clear path from brief to delivery."}</h2><div className="services-grid">{(language === "hi" ? ["आपके लक्ष्य समझना","कवरेज की योजना","निर्माण और शूटिंग","एडिटिंग और समीक्षा","स्वीकृत फाइलें देना"] : ["Listen to your goals","Plan the coverage","Create and capture","Edit and review","Deliver approved files"]).map((t,i)=><article className="service-card" key={t}><span className="service-icon large">{String(i+1).padStart(2,"0")}</span><h3>{t}</h3><p>{(language === "hi" ? ["कार्यक्रम, दर्शकों और प्राथमिकताओं को समझना।","समय, शैली और डिलीवरी तय करना।","तय ब्रीफ के अनुसार काम और शूटिंग करना।","चुने गए काम में आवश्यक सुधार करना।","तय उपयोग के लिए अंतिम फाइलें तैयार करना।"] : ["Understand the occasion, audience and priorities.","Agree the schedule, style and deliverables.","Work to the agreed brief and shot priorities.","Refine the selected work with focused feedback.","Prepare final files for the agreed use."])[i]}</p></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "हमारी प्रतिबद्धता" : "OUR COMMITMENT"}</p><h2>{language === "hi" ? "हर चरण में स्पष्टता ज़रूरी है।" : "Clarity matters at every step."}</h2><p className="section-subtitle">{language === "hi" ? "काम का दायरा, समय, डिलीवरी फॉर्मेट और संशोधन काम शुरू होने से पहले तय होने चाहिए। किसी क्लाइंट की पहचान या कहानी केवल अनुमति से प्रकाशित होगी।" : "Scope, timing, delivery format and revisions should be agreed before work begins. Any published project story or client identity will be used only with permission."}</p></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "पोर्टफोलियो की पारदर्शिता" : "PORTFOLIO TRANSPARENCY"}</p><h2>{language === "hi" ? "डेमो विज़ुअल को स्पष्ट रूप से चिह्नित किया गया है।" : "Demo visuals are labelled honestly."}</h2><p className="section-subtitle">{language === "hi" ? "वेबसाइट पर लेआउट दिखाने के लिए नमूना तस्वीरें हैं। इन्हें सत्यापित क्लाइंट कार्य, पुरस्कार या प्रशंसापत्र न समझें। स्वीकृत वास्तविक काम मिलने पर इन्हें बदला जा सकता है।" : "The current website uses sample imagery to demonstrate the layout. It does not represent verified client work, awards or customer testimonials. Approved work can replace these samples when supplied."}</p><a className="text-link" href={localizedPath("/portfolio", language)}>{language === "hi" ? "पोर्टफोलियो कैटेगरी देखें" : "Explore portfolio categories"} <ArrowRight size={15}/></a></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "बातचीत शुरू करें" : "START A CONVERSATION"}</p><h2>{language === "hi" ? "बताएँ कि आप क्या बनवाना चाहते हैं।" : "Tell us what you want to create."}</h2><p className="section-subtitle">{language === "hi" ? "कार्यक्रम, उपयोग, तारीख और अंतिम काम से आपकी अपेक्षा साझा करें।" : "Share the occasion, intended use, dates and the feeling you want the final work to convey."}</p><a className="button button-gold" href={localizedPath("/contact", language)}>{language === "hi" ? "प्रोजेक्ट पर चर्चा करें" : "Discuss a project"} <ArrowRight size={15}/></a></section>
  </SiteFrame>;
}

function ServicesContentPage() {
  const content = usePublishedPageContent("services");
  const language = getSiteLanguage();
  const offers = language === "hi" ? [
    { Icon: Camera, title: "फोटोग्राफी", description: "शादी, प्री-वेडिंग, पोर्ट्रेट, कार्यक्रम, फैशन और उत्पादों की फोटोग्राफी।", details: ["कहानी के अनुसार कवरेज और शॉट प्लानिंग","पोर्ट्रेट, बारीकियाँ और स्वाभाविक पल","संपादित हाई-रिज़ॉल्यूशन तस्वीरों का चयन"], fit:"लोग, समारोह, उत्पाद और ब्रांड" },
    { Icon: Film, title: "वीडियोग्राफी", description: "सिनेमैटिक वेडिंग फिल्में, कार्यक्रम और ब्रांड की कहानियाँ।", details: ["कवरेज प्लान और महत्वपूर्ण पल","कहानी पर केंद्रित वीडियो रिकॉर्डिंग","एडिटिंग के लिए व्यवस्थित मीडिया"], fit:"कार्यक्रम, समारोह और प्रचार सामग्री" },
    { Icon: WandSparkles, title: "फोटो एडिटिंग", description: "रीटचिंग, रंग सुधार और क्रिएटिव फिनिशिंग।", details: ["एक्सपोज़र और रंगों में एकरूपता","ध्यानपूर्वक पोर्ट्रेट रीटचिंग","उपयोग के अनुसार एक्सपोर्ट आकार"], fit:"फोटोग्राफर, क्रिएटर और व्यवसाय" },
    { Icon: Clapperboard, title: "वीडियो एडिटिंग", description: "सिनेमैटिक कट, कलर ग्रेडिंग, रील्स और छोटे वीडियो।", details: ["कहानी के अनुसार कट और गति","रंग और ऑडियो में सुधार","सोशल मीडिया, वेब और प्रेज़ेंटेशन के लिए एक्सपोर्ट"], fit:"क्रिएटर, कार्यक्रम और ब्रांड संचार" }
  ] : [
    { Icon: Camera, title: "Photography", description: "Weddings, pre-weddings, portraits, events, fashion and products.", details: ["Story-led coverage and shot planning","Portraits, details and candid moments","Edited high-resolution image selection"], fit:"People, celebrations, products and brands" },
    { Icon: Film, title: "Videography", description: "Cinematic wedding films, events and brand stories.", details: ["Coverage plan and key moments","Story-focused footage capture","Edit-ready organised media"], fit:"Events, celebrations and promotional stories" },
    { Icon: WandSparkles, title: "Photo editing", description: "Retouching, colour correction and creative finishing.", details: ["Exposure and colour consistency","Careful portrait retouching","Export sizes matched to usage"], fit:"Photographers, creators and businesses" },
    { Icon: Clapperboard, title: "Video editing", description: "Cinematic cuts, colour grading, reels and short-form edits.", details: ["Story assembly and pacing","Colour and audio refinement","Social, web and presentation exports"], fit:"Creators, events and brand communications" }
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
  const contactHref = "/contact" + (language === "hi" ? "?lang=hi" : "");
  return <SiteFrame eyebrow="WHAT WE CREATE" title={(language === "hi" ? content.titleHi : content.titleEn) || (language === "hi" ? "हमारी क्रिएटिव सेवाएँ" : "Creative Services")}>
    <p className="section-subtitle">{(language === "hi" ? content.introHi : content.introEn) || (language === "hi" ? "खास पलों और ब्रांड्स के लिए फोटोग्राफी, फिल्ममेकिंग और एडिटिंग। हर सेवा के दायरे, प्रक्रिया और डिलीवरी के बारे में जानें।" : "Photography, filmmaking and editing for meaningful moments and brands. Explore the scope, process and deliverables for each service.")}</p>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "सेवाओं की सूची" : "SERVICE MENU"}</p><h2>{language === "hi" ? "आप किस तरह की कहानी बनाना चाहते हैं?" : "Choose the kind of story you need."}</h2><div className="services-grid">{offers.map(({Icon,title,description,details,fit})=><article className="service-card" key={title}><span className="service-icon large"><Icon size={25}/></span><h2>{title}</h2><p>{description}</p><p><strong>{language === "hi" ? "उपयुक्त:" : "Best for:"}</strong> {fit}</p><ul>{details.map(d=><li key={d}>{d}</li>)}</ul><a className="text-link" href={localizedPath("/contact?service=" + encodeURIComponent(title), language)}>{language === "hi" ? "इस सेवा के बारे में पूछें" : "Ask about this service"} <ArrowRight size={15}/></a></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "हमारी प्रक्रिया" : "OUR PROCESS"}</p><h2>{language === "hi" ? "सरल, सहयोगी और स्पष्ट।" : "Simple, collaborative and clear."}</h2><div className="services-grid">{process.map(([n,t,d])=><article className="service-card" key={n}><p className="eyebrow">{n}</p><h3>{t}</h3><p>{d}</p></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "आपको क्या मिलेगा" : "DELIVERABLES"}</p><h2>{language === "hi" ? "काम शुरू करने से पहले डिलीवरी स्पष्ट रखें।" : "Know what you are commissioning."}</h2><div className="services-grid">{deliverables.map(([t,d])=><article className="service-card" key={t}><h3>{t}</h3><p>{d}</p></article>)}</div><p className="section-subtitle">{language === "hi" ? "काम शुरू होने से पहले प्रोजेक्ट कोट में मात्रा, समय-सीमा, उपयोग के अधिकार और संशोधन के दौर स्पष्ट किए जाएँगे।" : "Exact quantities, turnaround, usage rights and revision rounds are confirmed in the project quote before work begins."}</p></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "अपने काम की जानकारी तैयार करें" : "PREPARING YOUR BRIEF"}</p><h2>{language === "hi" ? "बेहतर योजना के लिए ये विवरण साझा करें।" : "Details that help us plan well."}</h2><div className="categories-footnote">{language === "hi" ? "तारीख और स्थान, कार्यक्रम का समय, संदर्भ तस्वीरें, दर्शक, डिलीवरी की समय-सीमा, पसंदीदा फ़ॉर्मेट और अनुमानित बजट बताएँ। केवल एडिटिंग के लिए उपलब्ध सोर्स फाइलों और अंतिम प्लेटफ़ॉर्म की जानकारी दें।" : "Share the date and location, event schedule, reference images, intended audience, delivery deadline, preferred formats and approximate budget. For editing-only work, explain what source files are available and the intended final platform."}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "गुणवत्ता की जाँच" : "QUALITY CHECKS"}</p><h2>{language === "hi" ? "फिनिशिंग भी रचनात्मक काम का हिस्सा है।" : "Finishing is part of the craft."}</h2><p className="section-subtitle">{language === "hi" ? "डिलीवरी से पहले फोकस, एक्सपोज़र, रंगों की एकरूपता, ऑडियो की स्पष्टता, ग्राफ़िक्स की वर्तनी, एक्सपोर्ट सेटिंग्स और चुने गए प्लेटफ़ॉर्म के अनुसार गुणवत्ता जाँची जानी चाहिए।" : "Before delivery, work should be checked for focus, exposure, colour consistency, audio clarity, spelling in graphics, export settings and suitability for the intended platform."}</p></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "आम सवाल" : "COMMON QUESTIONS"}</p><div className="services-grid">{faqs.map(([q,a])=><article className="service-card" key={q}><h3>{q}</h3><p>{a}</p></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "जब आप तैयार हों" : "READY WHEN YOU ARE"}</p><h2>{language === "hi" ? "आइए आपके प्रोजेक्ट की योजना बनाएँ।" : "Let's plan your project."}</h2><p className="section-subtitle">{language === "hi" ? "अपनी ज़रूरत की बुनियादी जानकारी भेजें, ताकि सही सेवा, समय-सारणी और डिलीवरी तय की जा सके।" : "Send the basics and we can clarify the right service, schedule and deliverables."}</p><a className="button button-gold" href={contactHref}>{language === "hi" ? "पूछताछ शुरू करें" : "Start an enquiry"} <ArrowRight size={15}/></a></section>
  </SiteFrame>;
}

function ShowreelContentPage() {
  const content = usePublishedPageContent("showreel");
  const language = getSiteLanguage();
  const chapters = language === "hi" ? [["01","माहौल","स्थान, रोशनी और वातावरण को दिखाने वाले शुरुआती दृश्य।"],["02","लोग","भावनाएँ, बातचीत और पोज़ के बीच के छोटे पल।"],["03","बारीकियाँ","टेक्सचर, वस्तुएँ, स्टाइलिंग और ध्यान से देखे गए विवरण।"],["04","गतिशीलता","एक्शन, ट्रांज़िशन और कहानी आगे बढ़ाने वाले दृश्य।"],["05","अंतिम रूप","कहानी के अनुरूप गति, रंग, ध्वनि और अंतिम वीडियो।"]] : [["01","The atmosphere","Establishing shots, spaces, light and the feeling of a place."],["02","The people","Expressions, interactions and the small moments between poses."],["03","The details","Textures, objects, styling and carefully observed details."],["04","The movement","Action, transitions and sequences that carry a story."],["05","The finish","Pacing, colour, sound and a final export suited to its audience."]];
  return <SiteFrame eyebrow="A MOVING PICTURE" title={(language === "hi" ? content.titleHi : content.titleEn) || (language === "hi" ? "शो-रील" : "Showreel")}>
    <p className="section-subtitle">{(language === "hi" ? content.textHi : content.textEn) || (language === "hi" ? "यहाँ MEDIA-ASSETS में रजिस्टर्ड एक AI-generated वीडियो नमूना दिखाया गया है। यह केवल डेमो क्लिप है, वास्तविक क्लाइंट प्रोजेक्ट या शूट किया गया असाइनमेंट नहीं।" : "This page features one AI-generated video sample registered in MEDIA-ASSETS. It is a demonstration clip, not a client commission or recorded photography assignment.")}</p>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "डेमो शो-रील" : "DEMO SHOWREEL"}</p><h2>{language === "hi" ? "एक सिनेमैटिक वीडियो क्लिप" : "One cinematic video clip"}</h2><p className="section-subtitle">{language === "hi" ? "यह MEDIA-ASSETS में रजिस्टर्ड एक AI-generated नमूना वीडियो है, वास्तविक क्लाइंट प्रोजेक्ट नहीं।" : "This is one registered AI-generated sample video from MEDIA-ASSETS, not a verified client project."}</p><div className="services-grid"><article className="service-card"><p className="eyebrow">AI-GENERATED DEMO</p><h3>{language === "hi" ? "सिनेमैटिक फोटोग्राफी शोकेस" : "Cinematic Photography Showcase"}</h3><video controls preload="metadata" playsInline poster={categories[7].image} style={{width:"100%",borderRadius:8,background:"#111",aspectRatio:"16/9"}}><source src="https://media-assets-4sb.pages.dev/videos/photography/photography-cinematic-showcase.mp4" type="video/mp4"/>{language === "hi" ? "आपका ब्राउज़र वीडियो चलाने में सक्षम नहीं है।" : "Your browser does not support video playback."}</video><p className="section-subtitle">{language === "hi" ? "MEDIA-ASSETS · Google Gemini से बना AI डेमो — वास्तविक क्लाइंट शूट नहीं।" : "MEDIA-ASSETS · AI-generated Google Gemini demo — not a client shoot."}</p></article></div><p className="categories-footnote"><Film size={18}/> {language === "hi" ? "यह वीडियो MEDIA-ASSETS के पब्लिक CDN से लोड होता है। यह AI-generated डेमो है, क्लाइंट शूट का प्रमाण नहीं।" : "This video loads from the MEDIA-ASSETS public CDN. It is an AI-generated demo, not evidence of a client shoot."}</p></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "रील में क्या दिख सकता है" : "WHAT A REEL CAN SHOW"}</p><h2>{language === "hi" ? "पाँच हिस्से, एक दृश्य शैली।" : "Five chapters, one visual language."}</h2><div className="services-grid">{chapters.map(([n,t,d])=><article className="service-card" key={n}><p className="eyebrow">{n}</p><h3>{t}</h3><p>{d}</p></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "फोटोग्राफी" : "STILL PHOTOGRAPHY"}</p><h2>{language === "hi" ? "ऐसे फ्रेम जिन्हें ठहरकर देखा जाए।" : "Frames worth pausing for."}</h2><div className="category-grid">{categories.filter(c=>c.group==="photography").slice(0,6).map(c=><article className="category-card" key={c.id}><a className="category-image" href={localizedPath("/portfolio", language)}><img src={c.image} alt={language === "hi" ? c.imageAlt.hi : c.imageAlt.en} loading="lazy"/><span className="demo-tag">DEMO</span></a><div className="category-card-copy"><h3>{language === "hi" ? c.title.hi : c.title.en}</h3><p>{language === "hi" ? "नमूना दृश्य · सत्यापित क्लाइंट कार्य नहीं" : "Sample visual · not verified client work"}</p></div></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "वीडियो और एडिटिंग" : "MOTION & EDITING"}</p><h2>{language === "hi" ? "फुटेज से तैयार फिल्म तक।" : "From footage to finished film."}</h2><div className="services-grid">{(language === "hi" ? [["सिनेमैटिक फिल्में","लोगों और स्थानों के इर्द-गिर्द बुनी गई कहानी।"],["इवेंट हाइलाइट्स","महत्वपूर्ण पलों और माहौल की संक्षिप्त झलक।"],["ब्रांड स्टोरीज़","उत्पाद, सेवा या टीम पर आधारित दृश्य संचार।"],["छोटे वीडियो एडिट","ज़रूरत के अनुसार सोशल प्लेटफ़ॉर्म के लिए वर्टिकल वीडियो।"]] : [["Cinematic films","A narrative flow shaped around people and place."],["Event highlights","A concise recap of key moments and atmosphere."],["Brand stories","Visual communication built around a product, service or team."],["Short-form edits","Vertical versions for social platforms when requested."]]).map(([t,d])=><article className="service-card" key={t}><h3>{t}</h3><p>{d}</p></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "एडिटिंग नोट्स" : "EDITING NOTES"}</p><h2>{language === "hi" ? "फिनिशिंग के विकल्प अनुभव को आकार देते हैं।" : "Finishing choices shape the feeling."}</h2><p className="section-subtitle">{language === "hi" ? "गति, रंग, ट्रांज़िशन, ऑडियो स्तर, टाइटल और आस्पेक्ट रेशियो कहानी को बेहतर बनाएँ, उससे ध्यान न हटाएँ।" : "Rhythm, colour, transitions, audio levels, titles and aspect ratio should support the story rather than distract from it."}</p></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "पारदर्शिता" : "TRANSPARENCY"}</p><h2>{language === "hi" ? "वास्तविक काम को सही तरीके से चिह्नित किया जाएगा।" : "Real work will be labelled accurately."}</h2><p className="section-subtitle">{language === "hi" ? "ये AI-generated नमूना क्लिप केवल प्रेरणा के लिए हैं। स्वीकृत वास्तविक क्लाइंट शो-रील उपलब्ध होने पर उसे अलग से दिखाया जाएगा।" : "These AI-generated sample clips are for inspiration only. An approved client showreel will be featured separately when available."}</p></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "अपने प्रोजेक्ट की जानकारी दें" : "SHARE YOUR BRIEF"}</p><h2>{language === "hi" ? "क्या आपके मन में कोई फिल्म है?" : "Have a film in mind?"}</h2><p className="section-subtitle">{language === "hi" ? "बताएँ कि फिल्म क्या संदेश दे, कहाँ दिखाई जाएगी और कब तक चाहिए।" : "Tell us what the film should communicate, where it will be shown and when you need it."}</p><a className="button button-gold" href={localizedPath("/contact", language)}>{language === "hi" ? "फिल्म पर चर्चा करें" : "Discuss a film"} <ArrowRight size={15}/></a></section>
  </SiteFrame>;
}

function ContactContentPage() {
  const content = usePublishedPageContent("contact");
  const language = getSiteLanguage();
  const allowedServices = [{ value: "photography", label: "Photography" }, { value: "videography", label: "Videography" }, { value: "photo-editing", label: "Photo editing" }, { value: "video-editing", label: "Video editing" }];
  const requestedService = new URLSearchParams(window.location.search).get("service") || "";
  const normalizedRequestedService = requestedService.trim().toLowerCase();
  const [service, setService] = useState(allowedServices.find(item => item.value === normalizedRequestedService || item.label.toLowerCase() === normalizedRequestedService)?.value || "");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (sending) return;
    const form = event.currentTarget; const data = new FormData(form);
    const payload = { name:String(data.get("name")||"").trim(), email:String(data.get("email")||"").trim(), phone:String(data.get("phone")||"").trim(), service, message:String(data.get("message")||"").trim(), consent:data.get("consent")==="on" };
    if (!payload.email && !payload.phone) { setResult("Please provide an email address or phone number."); return; }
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
        ? "WhatsApp नहीं खुला। कृपया ऊपर दिए गए WhatsApp लिंक से सीधे संपर्क करें।"
        : "WhatsApp did not open. Please use the direct WhatsApp link above.");
    }
    setSending(false);
  };
  return <SiteFrame eyebrow="LET'S MAKE SOMETHING MEANINGFUL" title={(language === "hi" ? content.titleHi : content.titleEn) || (language === "hi" ? "संपर्क और प्रोजेक्ट पूछताछ" : "Contact & Project Enquiry")}>
    <p className="section-subtitle">{(language === "hi" ? content.textHi : content.textEn) || (language === "hi" ? "आप क्या योजना बना रहे हैं और कौन-सी सेवा चाहिए, यह जानकारी साझा करें।" : "Tell us what you are planning and which service you need.")}</p>
    <div className="services-grid" aria-label={language === "hi" ? "संपर्क विकल्प" : "Contact options"}>
      <article className="service-card"><h3>{language === "hi" ? "फोन" : "Phone"}</h3><a className="text-link" href="tel:+918949800427">+91 89498 00427</a></article>
      <article className="service-card"><h3>WhatsApp</h3><a className="text-link" href="https://wa.me/918949800427" target="_blank" rel="noopener noreferrer">+91 89498 00427</a></article>
      <article className="service-card"><h3>{language === "hi" ? "ईमेल" : "Email"}</h3><a className="text-link" href="mailto:prem92006@gmail.com">prem92006@gmail.com</a></article>
    </div>
    <section id="enquiry" className="page-section enquiry-panel"><p className="eyebrow"><span/> {language === "hi" ? "प्रोजेक्ट पूछताछ · WHATSAPP" : "PROJECT ENQUIRY · WHATSAPP"}</p><h2>{language === "hi" ? "अपनी पूछताछ तैयार करें।" : "Prepare your enquiry."}</h2><form className="enquiry-form service-card" onSubmit={submit}>
      <label>{language === "hi" ? "नाम" : "Name"}<input name="name" required maxLength={120} autoComplete="name"/></label>
      <label>{language === "hi" ? "ईमेल" : "Email"}<input name="email" type="email" maxLength={254} autoComplete="email"/></label>
      <label>{language === "hi" ? "फोन / WhatsApp" : "Phone / WhatsApp"}<input name="phone" type="tel" maxLength={40} autoComplete="tel"/></label>
      <label>{language === "hi" ? "सेवा" : "Service"}<select value={service} onChange={e=>setService(e.target.value)} required><option value="">{language === "hi" ? "सेवा चुनें" : "Choose a service"}</option>{allowedServices.map(item=><option key={item.value} value={item.value}>{language === "hi" ? ({photography:"फोटोग्राफी",videography:"वीडियोग्राफी","photo-editing":"फोटो एडिटिंग","video-editing":"वीडियो एडिटिंग"} as Record<string,string>)[item.value] : item.label}</option>)}</select></label>
      <label>{language === "hi" ? "प्रोजेक्ट का विवरण" : "Project details"}<textarea name="message" required minLength={10} maxLength={3000} rows={6} placeholder={language === "hi" ? "तारीख, स्थान, प्रोजेक्ट का उद्देश्य, आवश्यक काम और बजट…" : "Date, location, project goals, deliverables and budget range…"}/></label>
      <label className="consent-row"><input type="checkbox" name="consent" required/> {language === "hi" ? "मैं सहमत हूँ कि Golden Films मेरी पूछताछ का जवाब देने के लिए इन विवरणों का उपयोग कर सकता है।" : "I agree that Golden Films may use these details to respond to my enquiry."}</label>
      <button className="button button-gold" type="submit" disabled={sending}>{sending?(language === "hi"?"भेजा जा रहा है…":"Sending enquiry…"):(language === "hi"?"WhatsApp पर जारी रखें":"Continue in WhatsApp")} <ArrowRight size={15}/></button>
      {result&&<p className="form-notice" role="status">{result}</p>}
    </form></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "आगे क्या होगा" : "WHAT HAPPENS NEXT"}</p><div className="services-grid">{[...(language === "hi" ? [["01","हम आपकी ज़रूरत समझेंगे","आपके विवरण का उपयोग केवल आपकी पूछताछ समझने और जवाब देने के लिए होगा।"],["02","काम का दायरा तय करेंगे","तारीख, स्थान, डिलीवरी और शेड्यूल किसी भी प्रतिबद्धता से पहले तय किए जा सकते हैं।"],["03","अगला कदम तय करेंगे","बुकिंग से पहले उपलब्धता, कीमत और डिलीवरी की पुष्टि आवश्यक है।"]] : [["01","We review the brief","We use your details only to understand and respond to the request."],["02","We clarify the scope","Date, location, deliverables and schedule can be confirmed before any commitment."],["03","We agree the next step","Availability, quote and delivery expectations need confirmation before booking."]])].map(([n,t,d])=><article className="service-card" key={n}><p className="eyebrow">{n}</p><h3>{t}</h3><p>{d}</p></article>)}</div></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "भेजने से पहले" : "BEFORE YOU SEND"}</p><h2>{language === "hi" ? "ये जानकारी शामिल करें।" : "Helpful details to include."}</h2><p className="section-subtitle">{language === "hi" ? "कार्यक्रम की तारीख, स्थान, अनुमानित समय, पसंदीदा शैली, डेडलाइन, उपयोग (व्यक्तिगत या व्यावसायिक) और आवश्यक फॉर्मेट शामिल करें।" : "Include your event date, venue or location, approximate hours, desired style, deadline, usage (personal or commercial) and the formats you need."}</p></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "सीधे संपर्क करें" : "DIRECT CONTACT"}</p><h2>{language === "hi" ? "Golden Films से संपर्क करें" : "Contact Golden Films"}</h2><div className="services-grid"><a className="service-card" href="tel:+918949800427"><h3>{language === "hi" ? "फोन करें" : "Call us"}</h3><p>+91 89498 00427</p></a><a className="service-card" href="https://wa.me/918949800427" target="_blank" rel="noopener noreferrer"><h3>WhatsApp</h3><p>+91 89498 00427</p></a><a className="service-card" href="mailto:prem92006@gmail.com"><h3>{language === "hi" ? "ईमेल" : "Email"}</h3><p>prem92006@gmail.com</p><small>{language === "hi" ? "अस्थायी ईमेल — बाद में बदला जा सकता है।" : "Temporary email — can be changed later."}</small></a></div><p className="section-subtitle">{language === "hi" ? "Instagram, Facebook और YouTube के लिंक फिलहाल डेमो/प्लेसहोल्डर नहीं बनाए गए हैं, ताकि किसी गलत अकाउंट पर उपयोगकर्ता न जाएँ। एडमिन पैनल तैयार होने पर सही लिंक जोड़ें।" : "Instagram, Facebook and YouTube links are not fabricated. Add the correct profiles from the admin panel when available."}</p></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "गोपनीयता" : "PRIVACY"}</p><h2>{language === "hi" ? "आपकी पूछताछ की जानकारी सावधानी से संभालें।" : "Your enquiry should be handled carefully."}</h2><p className="section-subtitle">{language === "hi" ? "पासवर्ड, कार्ड की जानकारी या असंबंधित संवेदनशील विवरण साझा न करें। फॉर्म WhatsApp संदेश तैयार करता है; आपकी पूछताछ तभी भेजी जाएगी जब आप WhatsApp में जाँचकर Send दबाएँगे।" : "Please do not submit passwords, payment card information or unrelated sensitive details. The form prepares a WhatsApp message; it is not submitted until you review and tap Send in WhatsApp."}</p></section>
    <section className="page-section"><p className="eyebrow"><span/> {language === "hi" ? "अन्य पेज देखें" : "OTHER WAYS TO EXPLORE"}</p><div className="services-grid"><a className="service-card" href={localizedPath("/services", language)}><h3>{language === "hi" ? "सेवाएँ देखें" : "Explore services"} <ArrowRight size={15}/></h3><p>{language === "hi" ? "फोटोग्राफी, वीडियो और एडिटिंग सेवाओं की जानकारी देखें।" : "Compare photography, video and editing options."}</p></a><a className="service-card" href={localizedPath("/portfolio", language)}><h3>{language === "hi" ? "पोर्टफोलियो देखें" : "Browse portfolio"} <ArrowRight size={15}/></h3><p>{language === "hi" ? "कैटेगरी और डेमो के रूप में चिह्नित नमूना विज़ुअल देखें।" : "See categories and sample visuals, clearly labelled as demos."}</p></a></div></section>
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
  const [uploadAltEn, setUploadAltEn] = useState("");
  const [uploadAltHi, setUploadAltHi] = useState("");
  const [uploadIsPublic, setUploadIsPublic] = useState(false);
  const [uploadIsCover, setUploadIsCover] = useState(false);
  const [uploadAcknowledged, setUploadAcknowledged] = useState(false);
  const [storage, setStorage] = useState<"checking"|"configured"|"unavailable">("checking");
  const videoUpload = uploadFile?.type.startsWith("video/") === true;

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/projects", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) { window.location.replace("/login"); return; }
      if (!response.ok) throw new Error("projects_unavailable");
      const data = await response.json() as { projects: AdminProject[]; categories: AdminProjectCategory[]; media: AdminProjectMedia[] };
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
      setMessage("Project saved. Public visitors see it only when status is Published.");
      await load();
    } catch {
      setMessage("Could not save project. Check the category, HTTPS cover URL and database schema.");
    } finally { setSaving(false); }
  };

  const addMedia = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProjectId) { setMessage("Save a project first, then add media."); return; }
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
      if (!response.ok) throw new Error("media_save_failed");
      setMediaForm(current => ({ ...current, previewUrl: "", altEn: "", altHi: "", isPublic: false }));
      setMessage("Hosted media URL saved.");
      await load();
    } catch {
      setMessage("Could not add media. Use an HTTPS URL and check that the project exists.");
    } finally { setSaving(false); }
  };

  const uploadMedia = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canPublish || !selectedProjectId || !uploadFile || saving || storage !== "configured" || !uploadAcknowledged) return;
    if (!uploadFile.size || uploadFile.size > 20 * 1024 * 1024) { setMessage("Choose a file no larger than 20 MiB."); return; }
    const target = event.currentTarget;
    setSaving(true);
    setMessage("");
    try {
      const form = new FormData();
      form.append("file", uploadFile);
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
      const data = await response.json() as { error?: string; previewUrl?:string; isCover?:boolean };
      if (!response.ok) {
        if (data.error === "media_storage_not_configured") throw new Error("storage_not_configured");
        throw new Error(data.error || "upload_failed");
      }
      const savedSlug=projects.find(item=>item.id===selectedProjectId)?.slug;
      if(data.isCover&&data.previewUrl&&savedSlug){const cover=data.previewUrl;setProject(old=>old.slug===savedSlug?{...old,coverImageUrl:cover}:old);}
      setUploadFile(null);
      setUploadAltEn("");
      setUploadAltHi("");
      setUploadIsPublic(false);
      setUploadIsCover(false);
      setUploadAcknowledged(false);target.reset();
      setMessage("Uploaded to the public media library. The project visibility setting controls whether it is listed on the website.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error && error.message === "storage_not_configured"
        ? "Direct upload needs a configured GitHub media connection. You can still attach an approved HTTPS media URL."
        : "Upload failed. Check the file type, size, and media connection. No upload was confirmed.");
    } finally { setSaving(false); }
  };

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
      <h3 style={{ marginTop: 20 }}>Create or update project</h3>
      <div className="services-grid" style={{ marginTop: 16 }}>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Project slug
          <input required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} value={project.slug} onChange={e => setProject({ ...project, slug: e.target.value.toLowerCase() })} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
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
      <button className="button button-gold" type="submit" disabled={saving || categories.length === 0 || (!canPublish && project.status === "published")} style={{ marginTop: 18 }}>{saving ? "Saving…" : "Save project"}</button>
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
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}><input type="checkbox" disabled={!canPublish} checked={mediaForm.isPublic} onChange={e => setMediaForm({ ...mediaForm, isPublic: e.target.checked })}/> Publish this media</label>
      </div>
      <button className="button button-outline" type="submit" disabled={saving || !selectedProjectId} style={{ marginTop: 18 }}>Add media URL</button>
    </form>
    <section id="asset-upload" className="asset-upload-card">
    <h3>Upload to the media library</h3>
    <p>{selectedProjectId?("Project: "+(projects.find(item=>item.id===selectedProjectId)?.title_en||projects.find(item=>item.id===selectedProjectId)?.slug||"selected project")):"Save a draft project above, then upload its first image or video."}</p>
    {!canPublish&&<p>Direct public uploads are owner-only. Editors can attach approved hosted URLs to drafts.</p>}
    {canPublish&&storage==="checking"&&<p role="status">Checking the GitHub media connection…</p>}
    {canPublish&&storage==="unavailable"&&<p className="form-notice" role="status">Direct file upload is not available. Use Add media URL above for an approved public file.</p>}
    {canPublish&&storage==="configured"&&<form onSubmit={uploadMedia}>
      <p className="form-notice"><strong>Uploaded files are public.</strong> Keeping an item in draft hides it on this website, not at its direct URL. Only upload media you have permission to publish. JPEG, PNG, WebP, GIF, MP4 or WebM; max 20 MiB.</p>
      <div className="services-grid" style={{ marginTop: 16 }}>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Choose file
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={e => {setUploadFile(e.target.files?.[0] ?? null);setUploadAcknowledged(false);setUploadIsCover(false);}} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Alt text · English
          <input maxLength={250} value={uploadAltEn} onChange={e => setUploadAltEn(e.target.value)} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "grid", gap: 8, fontSize: 12 }}>Alt text · Hindi
          <input maxLength={250} value={uploadAltHi} onChange={e => setUploadAltHi(e.target.value)} style={{ padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
          <input type="checkbox" disabled={!canPublish} checked={uploadIsPublic} onChange={e => setUploadIsPublic(e.target.checked || uploadIsCover)} /> Publish this media
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
          <input type="checkbox" disabled={!canPublish||videoUpload} checked={uploadIsCover} onChange={e => { setUploadIsCover(e.target.checked); if (e.target.checked) setUploadIsPublic(true); }} /> Use as project cover (image only)
        </label>
      </div>
      <label className="asset-consent"><input type="checkbox" checked={uploadAcknowledged} onChange={e=>setUploadAcknowledged(e.target.checked)}/> I have permission to publish this file and understand it will be publicly accessible.</label>
      <button className="button button-gold" type="submit" disabled={saving || !uploadFile || !selectedProjectId || !uploadAcknowledged}>{saving ? "Uploading…" : "Upload public file"}</button>
    </form>}
    </section>
    <div style={{ marginTop: 28 }}>
      <h3>Media items</h3>
      {selectedMedia.length === 0 ? <p className="section-subtitle">No media URLs are attached to this project yet.</p> : selectedMedia.map(item => <article className="service-card" key={item.id} style={{ marginTop: 12 }}>
        <p className="section-subtitle">{item.media_type} · {item.is_public ? "Public" : "Hidden"} · sort {item.sort_order}</p>
        <a href={item.preview_url} target="_blank" rel="noopener noreferrer" style={{ overflowWrap: "anywhere" }}>{item.preview_url}</a>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          <input aria-label="Replacement HTTPS media URL" type="url" placeholder="Replacement HTTPS URL" value={replacementUrls[item.id] || ""} onChange={e => setReplacementUrls(current => ({ ...current, [item.id]: e.target.value }))} style={{ flex: "1 1 280px", padding: 10, background: "#111416", color: "#eee", border: "1px solid #45413a" }} />
          <button className="button button-outline" type="button" disabled={saving || !replacementUrls[item.id] || (!canPublish && item.is_public === 1)} onClick={() => void replaceMedia(item)}>Replace URL</button>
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
    {!loading && events.map(event => <div key={event.id} style={{ padding: "12px 0", borderTop: "1px solid #333" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
        <strong>{event.action.replaceAll("_", " ")}</strong><span className="section-subtitle">{event.created_at}</span>
      </div>
      <p className="section-subtitle">{event.admin_email || "System / unknown admin"} · {event.target_type}{event.target_id ? " · " + event.target_id : ""}</p>
    </div>)}
    <button type="button" className="button button-outline" onClick={() => void load()} disabled={loading} style={{ marginTop: 16 }}>Refresh audit log</button>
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
      <div className="services-grid" style={{ marginTop: 16 }}>
        {checks.map(([label, ready]) => <article className="service-card" key={label}>
          <p>{label}</p><h3>{ready ? "Ready" : "Pending"}</h3>
        </article>)}
      </div>
      <p className="section-subtitle">Active admin accounts: {data.adminCount}</p>
      {data.blockers.length > 0 && <div style={{ marginTop: 16 }}><h3>Blockers</h3><ul>{data.blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul></div>}
      {data.blockers.length === 0 && <p className="form-notice">Required services are configured.</p>}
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
      {!loading && users.map(user => <div key={user.id} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, padding: "12px 0", borderTop: "1px solid #333" }}>
        <div><strong>{user.email}</strong><p className="section-subtitle">{user.role} · {user.is_active ? "active" : "disabled"} · last login: {user.last_login_at || "never"}</p></div>
        {user.role === "editor" && user.is_active === 1 && <button className="button button-outline" type="button" disabled={saving} onClick={() => void disableEditor(user)}>Disable editor</button>}
      </div>)}
    </div>
    {message && <p role="status" className="form-notice" style={{ marginTop: 16 }}>{message}</p>}
    <button type="button" className="button button-outline" onClick={() => void load()} disabled={loading || saving} style={{ marginTop: 16 }}>Refresh users</button>
  </section>;
}

function AdminDashboardPage() {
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
    if (state === "authenticated") void loadInbox();
  }, [state, filterStatus]);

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

  return <SiteFrame eyebrow="PRIVATE WORKSPACE" title="Admin Dashboard">
    {state === "loading" && <p className="section-subtitle">Checking your secure session…</p>}
    {state === "unauthenticated" && <p className="section-subtitle">Redirecting to sign in…</p>}
    {state === "error" && <div className="service-card"><h2>Admin service unavailable</h2><p>We could not verify your session. Please try again later.</p><a className="button button-outline" href="/login">Return to login</a></div>}
    {state === "authenticated" && <div>
      <div className="service-card" style={{ maxWidth: 900 }}>
        <LayoutDashboard size={28}/><h2>Welcome to your private workspace</h2>
        <p>Signed in as <strong>{email}</strong></p>
        <p className="section-subtitle">Role: {adminRole}. Editors can save drafts; only the owner can publish or manage admin accounts.</p>
        <button type="button" className="button button-outline" onClick={logout}><LogOut size={15}/> Sign out</button>
      </div>
      <nav className="admin-workspace-nav" aria-label="Admin workspace">
        <a href="#admin-bookings">Bookings</a><a href="#asset-upload">Asset upload</a><a href="#admin-enquiries">Enquiries</a><a href="#admin-system">System status</a>
      </nav>
      <AdminBookingManager />
      <section id="admin-enquiries" style={{ marginTop: 32 }}>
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
      </section>
      <div id="admin-system"><AdminSystemStatus /></div>
      <AdminHomeContentEditor canPublish={adminRole === "owner"} />
      <AdminSecondaryContentEditor canPublish={adminRole === "owner"} />
      <AdminPortfolioManager canPublish={adminRole === "owner"} />
      {adminRole === "owner" && <AdminUserManager />}
      {adminRole === "owner" && <AdminAuditLog />}
      <div className="services-grid" style={{ marginTop: 30 }}>
        <article className="service-card"><h2>Page Content</h2><p>Homepage and other page draft/publish editors are available above.</p></article>
      </div>
    </div>}
  </SiteFrame>;
}


type BookingSlot = { id: string; service_slug: string; slot_date: string; starts_at: string; ends_at: string };
type CustomerBooking = { id: string; service_slug: string; status: string; customer_note: string; admin_note: string; slot_date: string; starts_at: string; ends_at: string; created_at: string };
const bookingServices = [
  ["photography","Photography","फोटोग्राफी"],["videography","Videography","वीडियोग्राफी"],["photo-editing","Photo editing","फोटो एडिटिंग"],["video-editing","Video editing","वीडियो एडिटिंग"]
] as const;

function CustomerBookingPage() {
  const language = getSiteLanguage(), hi = language === "hi";
  const t = (en: string, hindi: string) => hi ? hindi : en;
  const unavailableCopy = getBookingUnavailableCopy(language);
  const [mode,setMode] = useState<"login"|"register">("register");
  const [customer,setCustomer] = useState<{full_name:string;email:string}|null>(null);
  const [name,setName] = useState("");
  const [email,setEmail] = useState("");
  const [phone,setPhone] = useState("");
  const [password,setPassword] = useState("");
  const [service,setService] = useState("photography");
  const [from,setFrom] = useState(() => studioDate());
  const [slots,setSlots] = useState<BookingSlot[]>([]);
  const [slotId,setSlotId] = useState("");
  const [note,setNote] = useState("");
  const [bookings,setBookings] = useState<CustomerBooking[]>([]);
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [serviceReady,setServiceReady] = useState(false);
  const [readinessChecked,setReadinessChecked] = useState(false);
  const [checkingSession,setCheckingSession] = useState(true);
  const [slotState,setSlotState] = useState<"loading"|"ready"|"error">("loading");
  const [slotsVersion,setSlotsVersion] = useState(0);
  const [historyError,setHistoryError] = useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/ready",{cache:"no-store",signal:controller.signal}).then(async r=>{
      if(!r.ok)return false;
      const d=await r.json() as {readiness?:string;capabilities?:{customerBooking?:boolean}};
      return d.readiness==="ready"&&d.capabilities?.customerBooking===true;
    }).then(ready=>{if(!controller.signal.aborted)setServiceReady(ready);}).catch(()=>undefined)
      .finally(()=>{if(!controller.signal.aborted)setReadinessChecked(true);});
    return ()=>controller.abort();
  },[]);
  const loadBookings = async (signal?: AbortSignal) => {
    try{
      const r = await fetch("/api/customer/bookings",{credentials:"same-origin",cache:"no-store",signal});
      if(!r.ok)throw new Error();
      const d=await r.json() as {bookings:CustomerBooking[]};
      if(!signal?.aborted){setBookings(d.bookings||[]);setHistoryError(false);}
    }catch{if(!signal?.aborted)setHistoryError(true);}
  };
  useEffect(()=>{
    if(!serviceReady)return;
    const controller=new AbortController();
    fetch("/api/customer/session",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
      .then(async r=>r.ok?r.json():null).then(d=>{
        if(d?.customer&&!controller.signal.aborted){setCustomer(d.customer);void loadBookings(controller.signal);}
      }).catch(()=>undefined).finally(()=>{if(!controller.signal.aborted)setCheckingSession(false);});
    return ()=>controller.abort();
  },[serviceReady]);
  useEffect(()=>{
    if(!serviceReady||!from)return;
    const controller=new AbortController();
    setSlotState("loading");
    const until = new Date(from+"T00:00:00Z");
    if(Number.isNaN(until.getTime())){setSlotState("error");return;}
    until.setUTCDate(until.getUTCDate()+60);
    const params = new URLSearchParams({service,from,to:until.toISOString().slice(0,10)});
    fetch("/api/booking/slots?"+params.toString(),{cache:"no-store",signal:controller.signal})
      .then(async r=>{if(!r.ok)throw new Error();return r.json() as Promise<{slots:BookingSlot[]}>;})
      .then(d=>{if(!controller.signal.aborted){const list=d.slots??[];setSlots(list);setSlotId(p=>list.some(s=>s.id===p)?p:"");setSlotState("ready");}})
      .catch(()=>{if(!controller.signal.aborted){setSlots([]);setSlotId("");setSlotState("error");}});
    return ()=>controller.abort();
  },[serviceReady,service,from,slotsVersion]);
  const failText=(code:string)=>code==="invalid_credentials"?t("Email or password is incorrect.","ईमेल या पासवर्ड सही नहीं है।")
    :code==="email_already_registered"?t("This email already has an account. Sign in instead.","इस ईमेल का खाता पहले से है। साइन इन करें।")
    :code==="slot_unavailable"||code==="slot_already_requested"?t("That time is no longer available. Choose another slot.","यह समय अब उपलब्ध नहीं है। दूसरा स्लॉट चुनें।")
    :code==="customer_login_required"?t("Your session expired. Sign in again.","सेशन समाप्त हो गया। फिर साइन इन करें।")
    :code==="validation_failed"?t("Check the details you entered and try again.","दी गई जानकारी जाँचकर फिर कोशिश करें।")
    :t("Could not finish right now. Please try again.","अभी पूरा नहीं हो सका। फिर कोशिश करें।");
  const auth = async (e:FormEvent<HTMLFormElement>) => {
    e.preventDefault();if(busy)return;setBusy(true);setNotice("");
    try{
      const r=await fetch("/api/customer/"+mode,{method:"POST",headers:{"content-type":"application/json"},credentials:"same-origin",body:JSON.stringify({fullName:name,email,phone,password})});
      const d=await r.json();if(!r.ok)throw new Error(d.error||"account_failed");
      setCustomer(d.customer);setPassword("");setNotice(t("You’re signed in. Choose a time and send a request.","साइन इन हो गया। समय चुनकर अनुरोध भेजें।"));void loadBookings();
    }catch(e){setPassword("");setNotice(failText(e instanceof Error?e.message:"account_failed"));}
    finally{setBusy(false);}
  };
  const requestSlot = async (e:FormEvent<HTMLFormElement>) => {
    e.preventDefault();if(busy||!customer||!slotId||slotState!=="ready")return;setBusy(true);setNotice("");
    const requestedSlot=slotId;
    try{
      const r=await fetch("/api/bookings",{method:"POST",headers:{"content-type":"application/json"},credentials:"same-origin",body:JSON.stringify({slotId:requestedSlot,note})});
      const d=await r.json();if(!r.ok)throw new Error(d.error||"booking_failed");
      setNotice(t("Request sent. It is pending until Golden Films confirms it.","अनुरोध भेज दिया। Golden Films की पुष्टि अभी बाकी है।"));
      setNote("");setSlotId("");setSlots(old=>old.filter(s=>s.id!==requestedSlot));void loadBookings();
    }catch(e){
      const code=e instanceof Error?e.message:"booking_failed";setNotice(failText(code));
      if(code==="customer_login_required"){setCustomer(null);setMode("login");}
      if(code==="slot_unavailable"||code==="slot_already_requested")setSlotsVersion(n=>n+1);
    }finally{setBusy(false);}
  };
  const logout=async()=>{
    if(busy)return;setBusy(true);
    try{
      const r=await fetch("/api/customer/logout",{method:"POST",credentials:"same-origin"});
      if(!r.ok)throw new Error();
      setCustomer(null);setBookings([]);setName("");setEmail("");setPhone("");setPassword("");setNote("");setNotice(t("Signed out.","साइन आउट हो गया।"));
    }catch{setNotice(t("Sign out failed. Try again.","साइन आउट नहीं हुआ। फिर कोशिश करें।"));}finally{setBusy(false);}
  };
  const heading=t("Request a photography slot","फोटोग्राफी स्लॉट का अनुरोध करें");
  if(!readinessChecked)return <SiteFrame eyebrow={t("CUSTOMER BOOKING","ग्राहक बुकिंग")} title={t("Booking availability","बुकिंग की उपलब्धता")}><p role="status">{t("Checking booking service availability…","बुकिंग सेवा की उपलब्धता जाँची जा रही है…")}</p></SiteFrame>;
  if(!serviceReady)return <SiteFrame eyebrow={unavailableCopy.eyebrow} title={unavailableCopy.title}><div className="service-card"><p>{unavailableCopy.description}</p><a className="button button-gold" href={localizedPath(availabilityPath,language)}>{t("Check availability","उपलब्धता पूछें")} <ArrowRight size={15}/></a></div></SiteFrame>;
  return <SiteFrame eyebrow={t("THE GOLDEN FILMS BOOKING DESK","गोल्डन फिल्म्स बुकिंग")} title={heading}>
    <p className="booking-intro">{t("Choose a time, sign in, and send your request. Golden Films confirms it manually. No online payment.","समय चुनें, साइन इन करें और अनुरोध भेजें। Golden Films पुष्टि करेगा। कोई ऑनलाइन पेमेंट नहीं।")}</p>
    <div className="booking-layout">
      <section className="service-card booking-card" aria-labelledby="slots-heading">
        <p className="eyebrow">01 · {t("Availability","उपलब्धता")}</p><h2 id="slots-heading">{t("Choose your time","अपना समय चुनें")}</h2>
        <div className="booking-filters">
          <label>{t("Service","सेवा")}<select disabled={busy} value={service} onChange={e=>{setService(e.target.value);setSlotId("");}}>{bookingServices.map(([id,en,local])=><option key={id} value={id}>{t(en,local)}</option>)}</select></label>
          <label>{t("Starting from","इस तारीख से")}<input disabled={busy} type="date" min={studioDate()} value={from} onChange={e=>{if(e.target.value){setFrom(e.target.value);setSlotId("");}}}/></label>
        </div>
        {slotState==="loading"&&<p role="status">{t("Loading slots…","स्लॉट लोड हो रहे हैं…")}</p>}
        {slotState==="error"&&<div role="status"><p>{t("Could not load availability.","उपलब्धता लोड नहीं हुई।")}</p><button type="button" className="button button-outline" onClick={()=>setSlotsVersion(n=>n+1)}>{t("Retry","फिर कोशिश करें")}</button></div>}
        {slotState==="ready"&&slots.length===0&&<p className="booking-empty">{t("No slots for this selection. Try a different service or date.","इस विकल्प के लिए कोई स्लॉट नहीं है। दूसरी सेवा या तारीख चुनें।")}</p>}
        {slotState==="ready"&&slots.length>0&&<fieldset className="booking-slot-list"><legend>{t("Available slots · IST","उपलब्ध स्लॉट · IST")}</legend>{slots.map(s=><label className="booking-slot" key={s.id}>
          <input type="radio" name="booking-slot-choice" disabled={busy} checked={slotId===s.id} onChange={()=>setSlotId(s.id)}/>
          <span><strong>{slotDateLabel(s.slot_date,language)}</strong><small>{slotTimeLabel(s.starts_at,s.ends_at,language)}</small></span>
        </label>)}</fieldset>}
      </section>
      <section className="service-card booking-card" id="booking-account" aria-labelledby="account-heading">
        <p className="eyebrow">02 · {t(customer?"Booking request":"Your account",customer?"बुकिंग अनुरोध":"आपका खाता")}</p>
        {checkingSession?<p role="status">{t("Checking your session…","सेशन जाँचा जा रहा है…")}</p>:!customer?<><h2 id="account-heading">{t("Continue with an account","खाते से आगे बढ़ें")}</h2>
          <div className="filter-row" role="group" aria-label={t("Account options","खाते के विकल्प")}>
            <button type="button" className={"filter-chip "+(mode==="register"?"active":"")} aria-pressed={mode==="register"} disabled={busy} onClick={()=>{setMode("register");setPassword("");setNotice("");}}>{t("Create account","खाता बनाएँ")}</button>
            <button type="button" className={"filter-chip "+(mode==="login"?"active":"")} aria-pressed={mode==="login"} disabled={busy} onClick={()=>{setMode("login");setPassword("");setNotice("");}}>{t("Sign in","साइन इन")}</button>
          </div>
          <form className="enquiry-form" onSubmit={auth}>
            {mode==="register"&&<><label>{t("Full name","पूरा नाम")}<input required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>{t("Phone","फोन")}<input required type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)}/></label></>}
            <label>{t("Email","ईमेल")}<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>
            <label>{t("Password","पासवर्ड")}<input required type="password" autoComplete={mode==="register"?"new-password":"current-password"} minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/>{mode==="register"&&<small>{t("At least 12 characters.","कम से कम 12 अक्षर।")}</small>}</label>
            <button className="button button-gold" disabled={busy}>{busy?t("Please wait…","कृपया रुकें…"):mode==="register"?t("Create account","खाता बनाएँ"):t("Sign in","साइन इन")}</button>
          </form>
        </>:<><div className="booking-account-heading"><h2 id="account-heading">{customer.full_name}</h2><button type="button" className="button button-outline" disabled={busy} onClick={logout}>{t("Sign out","साइन आउट")}</button></div>
          <p className="section-subtitle">{t("Choose an available slot, then send your request.","उपलब्ध स्लॉट चुनें, फिर अनुरोध भेजें।")}</p>
          <form className="enquiry-form" onSubmit={requestSlot}>
            <label>{t("Event details (optional)","इवेंट की जानकारी (वैकल्पिक)")}<textarea rows={3} maxLength={1000} value={note} onChange={e=>setNote(e.target.value)} placeholder={t("Venue or special requirements","स्थान या खास ज़रूरतें")}/></label>
            <button className="button button-gold" disabled={busy||!slotId||slotState!=="ready"}>{busy?t("Sending…","भेज रहे हैं…"):t("Send booking request","बुकिंग का अनुरोध भेजें")}</button>
          </form>
        </>}
        {notice&&<p className="form-notice" role="status">{notice}</p>}
      </section>
    </div>
    {customer&&<section className="page-section" aria-labelledby="booking-history-heading"><p className="eyebrow">03 · {t("YOUR REQUESTS","आपके अनुरोध")}</p>
      <h2 id="booking-history-heading">{t("Booking status","बुकिंग की स्थिति")}</h2>
      {historyError?<p role="status">{t("Could not refresh requests.","अनुरोध लोड नहीं हुए।")} <button className="button button-outline" type="button" onClick={()=>void loadBookings()}>{t("Retry","फिर कोशिश करें")}</button></p>
      :bookings.length===0?<p>{t("You have not sent a booking request yet.","आपने अभी कोई बुकिंग अनुरोध नहीं भेजा है।")}</p>
      :<div className="services-grid">{bookings.map(b=><article className="service-card" key={b.id}><span className={"booking-status status-"+b.status}>{bookingStatus[b.status]?.[hi?1:0]??b.status}</span><h3>{slotDateLabel(b.slot_date,language)}</h3><p>{slotTimeLabel(b.starts_at,b.ends_at,language)}</p>{b.admin_note&&<p>{b.admin_note}</p>}</article>)}</div>}
    </section>}
  </SiteFrame>;
}

function AdminBookingManager() {
  const [bookings,setBookings]=useState<Array<CustomerBooking & {full_name:string;email:string;phone:string}>>([]);
  const [slots,setSlots]=useState<Array<BookingSlot & {status:string;active_requests:number}>>([]);
  const [service,setService]=useState("photography"), [date,setDate]=useState(()=>studioDate(1));
  const [start,setStart]=useState("10:00"), [end,setEnd]=useState("11:00");
  const [notes,setNotes]=useState<Record<string,string>>({});
  const [message,setMessage]=useState(""), [active,setActive]=useState("");
  const [setup,setSetup]=useState<"checking"|"ready"|"pending"|"unavailable">("checking");
  const [view,setView]=useState<"pending"|"all">("pending");
  const appendError=(code:string)=>({
    booking_state_conflict:"This request changed since it was loaded. Refresh and review it before trying again.",
    booking_not_pending:"This request is no longer pending.",
    slot_has_active_booking:"You cannot block a slot with an active request.",
    slot_exists:"A slot already uses these details.",
    validation_failed:"Check the date, time, and service and try again.",
  })[code as "booking_state_conflict"] || "Could not complete the update. Refresh to check the latest status.";
  const reload=async(signal?:AbortSignal)=>{
    const opts={credentials:"same-origin" as const,cache:"no-store" as const,signal};
    const [b,s]=await Promise.all([fetch("/api/admin/bookings",opts),fetch("/api/admin/slots",opts)]);
    if(!b.ok||!s.ok)throw new Error("Booking data could not load.");
    const [bd,sd]=await Promise.all([b.json(),s.json()]);
    if(!signal?.aborted){setBookings(bd.bookings||[]);setSlots(sd.slots||[]);}
  };
  const check=async(signal?:AbortSignal)=>{
    setSetup("checking");
    try{
      const r=await fetch("/api/ready",{cache:"no-store",signal});
      if(!r.ok)throw new Error();
      const data=await r.json() as {readiness?:string;capabilities?:{customerBooking?:boolean}};
      if(data.readiness!=="ready")throw new Error();
      if(signal?.aborted)return;
      if(data.capabilities?.customerBooking!==true){setSetup("pending");return;}
      await reload(signal);
      if(!signal?.aborted)setSetup("ready");
    }catch{if(!signal?.aborted)setSetup("unavailable");}
  };
  useEffect(()=>{const c=new AbortController();void check(c.signal);return ()=>c.abort();},[]);
  const mutate=async(key:string,url:string,body:Record<string,string>,success:string)=>{
    if(active)return false;
    setActive(key);setMessage("");
    try{
      const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},credentials:"same-origin",body:JSON.stringify(body)});
      const data=await r.json();
      if(!r.ok){setMessage(appendError(data.error));return false;}
      try{await reload();setMessage(success);}catch{setMessage(success+" The list could not refresh. Refresh this page before acting again.");setSetup("unavailable");}
      return true;
    }catch{setMessage("Could not verify whether that update finished. Refresh before trying again.");setSetup("unavailable");return false;}
    finally{setActive("");}
  };
  const addSlot=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();if(end<=start||date<studioDate()){setMessage("Choose a future date or today, and an end time after the start.");return;}void mutate("add","/api/admin/slots",{serviceSlug:service,date,startsAt:start,endsAt:end},"Slot added.");};
  const change=async(id:string,status:string)=>{
    if(["rejected","cancelled"].includes(status)&&!window.confirm(status==="rejected"?"Decline this booking request?":"Cancel this confirmed booking?"))return;
    const ok=await mutate(id,"/api/admin/bookings/status",{id,status,adminNote:notes[id]||""},"Booking marked "+status+".");
    if(ok)setNotes(previous=>({...previous,[id]:""}));
  };
  const block=(id:string,status:string)=>void mutate(id,"/api/admin/slots/status",{id,status},status==="blocked"?"Slot blocked.":"Slot opened.");
  const pending=bookings.filter(row=>row.status==="pending");
  const shown=view==="pending"?pending:bookings;
  const label=(id:string)=>bookingServices.find(([key])=>key===id)?.[1]??id;
  return <section id="admin-bookings" className="page-section">
    <p className="eyebrow">OWNER WORKSPACE</p><h2>Customer bookings</h2>
    {message&&<p className="form-notice" role="status">{message}</p>}
    {setup!=="ready"?<article className="service-card" role="status"><h3>{setup==="checking"?"Checking booking setup":setup==="pending"?"Online booking is not enabled here":"Could not load booking management"}</h3>
      {setup==="pending"&&<p>The current environment has no booking schema. Other admin features still work.</p>}
      {setup==="unavailable"&&<button className="button button-outline" type="button" onClick={()=>void check()}>Reload bookings</button>}</article>:<>
      <div className="booking-layout">
        <article className="service-card booking-card"><p className="eyebrow">TIME ZONE · IST</p><h3>Open a slot</h3><form className="enquiry-form" onSubmit={addSlot}>
          <label>Service<select disabled={!!active} value={service} onChange={e=>setService(e.target.value)}>{bookingServices.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label>Date<input disabled={!!active} type="date" required min={studioDate()} value={date} onChange={e=>setDate(e.target.value)}/></label>
          <div className="booking-filters"><label>Starts at<input disabled={!!active} type="time" required value={start} onChange={e=>setStart(e.target.value)}/></label><label>Ends at<input disabled={!!active} type="time" required value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
          <button className="button button-gold" disabled={!!active}>{active==="add"?"Saving…":"Open slot"}</button>
        </form></article>
        <article className="service-card booking-card"><p className="eyebrow">AT A GLANCE</p><h3>{pending.length} pending {pending.length===1?"request":"requests"}</h3>
          <p className="section-subtitle">A customer’s request is not a confirmed booking until you approve it. Online payments are not enabled.</p>
          <p>{slots.filter(row=>row.status==="available"&&row.slot_date>=studioDate()&&row.active_requests===0).length} upcoming open slots</p><a className="button button-outline" href={bookingPath}>View customer page <ArrowRight size={15}/></a>
        </article>
      </div>
      <div className="section-heading"><h3>Requests</h3><div className="filter-row" role="group" aria-label="Filter booking requests">
        <button type="button" className={"filter-chip "+(view==="pending"?"active":"")} aria-pressed={view==="pending"} onClick={()=>setView("pending")}>Pending</button>
        <button type="button" className={"filter-chip "+(view==="all"?"active":"")} aria-pressed={view==="all"} onClick={()=>setView("all")}>All requests</button></div></div>
      {shown.length===0?<p className="booking-empty">No {view==="pending"?"pending ":""}booking requests.</p>:shown.map(b=><article className="service-card booking-admin-row" key={b.id}>
        <span className={"booking-status status-"+b.status}>{bookingStatus[b.status]?.[0]??b.status}</span><h3>{b.full_name}</h3><p>{label(b.service_slug)} · {slotDateLabel(b.slot_date,"en")} · {slotTimeLabel(b.starts_at,b.ends_at,"en")}</p>
        <p>{b.email} · {b.phone}</p>{b.customer_note&&<p>{b.customer_note}</p>}
        {["pending","confirmed"].includes(b.status)&&<><label className="enquiry-form">Customer-visible response<input disabled={!!active} value={notes[b.id]??""} onChange={e=>{const value=e.target.value;setNotes(previous=>({...previous,[b.id]:value}));}} maxLength={1000} placeholder="Optional note"/></label>
        <div className="filter-row">{b.status==="pending"?<><button type="button" className="button button-gold" disabled={!!active} onClick={()=>void change(b.id,"confirmed")}>Approve booking</button><button type="button" className="button button-outline" disabled={!!active} onClick={()=>void change(b.id,"rejected")}>Decline</button></>:<><button type="button" className="button button-outline" disabled={!!active} onClick={()=>void change(b.id,"completed")}>Mark complete</button><button type="button" className="button button-outline" disabled={!!active} onClick={()=>void change(b.id,"cancelled")}>Cancel booking</button></>}</div></>}
      </article>)}
      <h3>Manage slots</h3>
      {slots.length===0&&<p className="booking-empty">No slots have been created yet.</p>}
      {slots.map(s=><article className="service-card booking-admin-row" key={s.id}><p>{label(s.service_slug)} · {slotDateLabel(s.slot_date,"en")} · {slotTimeLabel(s.starts_at,s.ends_at,"en")}</p>
        <p className="section-subtitle">{s.status} · {s.active_requests} active {s.active_requests===1?"request":"requests"}</p>
        <button type="button" className="button button-outline" disabled={!!active||(s.status==="available"&&s.active_requests>0)} onClick={()=>block(s.id,s.status==="available"?"blocked":"available")}>{s.status==="available"?"Block slot":"Open slot"}</button>
      </article>)}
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
  const language = getSiteLanguage();
  const [liveProjects, setLiveProjects] = useState<PublicProject[]>([]);
  const [liveMedia, setLiveMedia] = useState<PublicProjectMedia[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const requested = new URLSearchParams(window.location.search).get("category");
  const selected = categories.find(item => item.id === requested);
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
  const sampleProjects = projects.filter(project => !publishedImages.has(project.image) && (selected ? project.category.en === selected.title.en : project.featured));
  const categoryTitle = (slug: string) => {
    const category = categories.find(item => categoryMatches(item.id, slug));
    return category ? category.title[language] : slug.replaceAll("-", " ");
  };
  return <SiteFrame eyebrow="SELECTED STORIES" title={language === "hi" ? "पोर्टफोलियो" : "Portfolio"}>
    <p className="section-subtitle">{language === "hi" ? "पोर्टफोलियो की कैटेगरी और प्रकाशित प्रोजेक्ट देखें। स्वीकृत वास्तविक काम से बदले जाने तक नमूना कार्ड को डेमो के रूप में चिह्नित रखा गया है।" : "Browse portfolio categories and published projects. Sample cards remain labelled demo content until replaced by approved work."}</p>
    <div className="category-grid">{categories.map(item => <article className="category-card" key={item.id}>
      <a className="category-image gallery-link" href={portfolioCategoryPath(item.id, language)} aria-label={item.title[language]} aria-current={selected?.id === item.id ? "location" : undefined}><img src={item.image} alt={item.imageAlt[language]} loading="lazy" /><span className="demo-tag">{language === "hi" ? "डेमो" : "DEMO"}</span><span className="category-open" aria-hidden="true"><ArrowRight size={17}/></span></a>
      <div className="category-card-copy"><h3>{item.title[language]}</h3><p>{groupLabels[item.group]}</p></div>
    </article>)}</div>
    <section id="portfolio-projects" className="page-section gallery-results" aria-labelledby="gallery-heading">
      <div className="section-heading">
        <div><p className="eyebrow">{language === "hi" ? "गैलरी" : "THE GALLERY"}</p>
        <h2 id="gallery-heading">{selected?.title[language] ?? (language === "hi" ? "सभी प्रोजेक्ट" : "All projects")}</h2></div>
        {selected && <a className="button button-outline" href={localizedPath("/portfolio/#portfolio-projects", language)}>{language === "hi" ? "सभी कैटेगरी" : "All categories"} <ArrowRight size={15}/></a>}
      </div>
      {loadState === "loading" && <p role="status">{language === "hi" ? "प्रकाशित प्रोजेक्ट लोड हो रहे हैं…" : "Loading published work…"}</p>}
      {loadState === "error" && <p role="status">{language === "hi" ? "प्रकाशित काम अभी लोड नहीं हुआ। नमूने नीचे हैं।" : "Published work could not load. Any available samples are shown below."}</p>}
      {loadState === "ready" && visibleProjects.length === 0 && <p className="section-subtitle">{language === "hi" ? "इस कैटेगरी में अभी कोई प्रकाशित प्रोजेक्ट नहीं है।" : "There are no published projects in this selection yet."}</p>}
      {visibleProjects.length > 0 && <h3>{language === "hi" ? "प्रकाशित प्रोजेक्ट" : "Published projects"}</h3>}
      <div className="featured-grid">{visibleProjects.map(project => {
        const title = (language === "hi" ? project.title_hi : project.title_en) || project.title_en || project.slug;
        const description = language === "hi" ? project.description_hi : project.description_en;
        return <article className="project-card" key={project.id}>
          <div className="project-image"><img src={project.cover_image_url} alt={title} loading="lazy" /></div>
          <div className="project-card-copy"><h3>{title}</h3><p>{categoryTitle(project.category_slug)}{project.location ? " · " + project.location : ""}</p>{description && <p className="section-subtitle">{description}</p>}
            {liveMedia.filter(item => item.project_id === project.id).map(item => item.media_type === "image"
              ? <a key={item.id} className="category-image" href={item.preview_url} target="_blank" rel="noopener noreferrer" style={{ marginTop: 10 }}><img src={item.preview_url} alt={(language === "hi" ? item.alt_hi : item.alt_en) || item.alt_en || title} loading="lazy" /></a>
              : <p key={item.id} style={{ marginTop: 10 }}><a className="text-link" href={item.preview_url} target="_blank" rel="noopener noreferrer">{language === "hi" ? "वीडियो देखें" : "Watch video"} <ArrowRight size={15}/></a></p>)}
          </div>
        </article>;
      })}</div>
      {sampleProjects.length > 0 && <section className="page-section">
        <h3>{language === "hi" ? "नमूना गैलरी" : "Sample gallery"}</h3>
        <p className="section-subtitle">{language === "hi" ? "ये डेमो तस्वीरें हैं, सत्यापित क्लाइंट प्रोजेक्ट नहीं।" : "These are demo visuals, not verified client projects."}</p>
        <div className="featured-grid">{sampleProjects.map(p => <article className="project-card" key={p.id}>
          <div className="project-image"><img src={p.image} alt={p.imageAlt[language]} loading="lazy" /><span className="demo-tag">{language === "hi" ? "डेमो" : "DEMO"}</span></div>
          <div className="project-card-copy"><h4>{p.title[language]}</h4><p>{p.category[language]}</p></div>
        </article>)}</div>
      </section>}
    </section>
  </SiteFrame>;
}

export default function Pages() {
  const path = window.location.pathname.replace(/\/$/, "") || "/";
  const language = getSiteLanguage();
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
  return <SiteFrame eyebrow="PAGE NOT FOUND" title="404 — Page not found"><p className="section-subtitle">The page you requested does not exist.</p><a href={localizedPath("/", getSiteLanguage())} className="button button-gold">Go Home</a></SiteFrame>;
}
