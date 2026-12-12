import { useEffect, useMemo, useState } from "react";
import {
  Aperture, ArrowDownRight, ArrowRight, CalendarDays, Camera, Check, Clapperboard, Play,
  Film, Image as ImageIcon, Languages, Menu, MessageCircle, Send, Sparkles,
  WandSparkles, X
} from "lucide-react";
import { categories, heroImage, projects, type Language, type PortfolioGroup } from "./data";
import { applySeoMetadata } from "./seo";
import { availabilityPath, categoryMatches, localizedPath, portfolioCategoryPath } from "./publicRoutes";
import { bookingPath } from "./bookingUi";

const copy = {
  en: {
    nav: ["Home", "Portfolio", "Services", "About", "Showreel", "Contact", "Book a slot"],
    eyebrow: "PHOTOGRAPHY · FILMMAKING · EDITING",
    heroTitle: "Moments into timeless stories.",
    heroText: "Photography, cinematic films and thoughtful editing for the moments and brands that matter.",
    viewPortfolio: "Explore portfolio",
    contactSunil: "Contact the studio",
    demo: "DEMO PORTFOLIO",
    sampleNotice: "Sample visuals are for layout preview only — they are not Sunil's real client work.",
    categoriesEyebrow: "EXPLORE OUR WORK",
    categoriesTitle: "Portfolio categories",
    categoriesText: "A place for every story, from intimate portraits to cinematic celebrations.",
    filters: ["All work", "Photography", "Videography", "Editing"],
    featuredEyebrow: "SELECTED STORIES",
    featuredTitle: "Featured portfolio",
    featuredText: "A small preview of how your work will be presented.",
    servicesEyebrow: "WHAT WE CREATE",
    servicesTitle: "Creative services",
    servicesText: "One creative partner for capturing, shaping and finishing your visuals.",
    learnMore: "Explore category",
    aboutEyebrow: "THE CREATIVE BEHIND THE LENS",
    aboutTitle: "A story-led approach.",
    aboutText: "Golden Films brings photography, filmmaking and editing together. From the first brief to the final frame, the focus is on the people, details and atmosphere that make the story yours.",
    aboutPlaceholder: "Personal bio to be added",
    showreelEyebrow: "A MOVING PICTURE",
    showreelTitle: "Showreel preview",
    showreelText: "These AI-generated videos are visual samples created with Google Gemini, not client commissions or recorded photography assignments.",
    showreelDemo: "AI-GENERATED DEMO",
    previewOnly: "Preview only",
    contactEyebrow: "LET'S MAKE SOMETHING MEANINGFUL",
    contactTitle: "Tell us about your story.",
    contactText: "Prepare your project enquiry in WhatsApp, or contact us directly by phone or email.",
    formName: "Your name",
    formEmail: "Email address",
    formPhone: "Phone / WhatsApp",
    formService: "Service you need",
    formChoose: "Choose a service",
    formDate: "Event date (optional)",
    formBudget: "Budget range (optional)",
    formMessage: "Tell us a little about the project",
    formSubmit: "Continue in WhatsApp",
    formSending: "Sending…",
    formHeading: "PROJECT ENQUIRY",
    formConnected: "WhatsApp enquiry",
    formNotice: "WhatsApp opened with your enquiry details. Review the message and tap Send in WhatsApp.",
    formError: "We could not send your enquiry. Please try again later or contact us another way.",
    formRequiredContact: "Please enter an email address or phone number.",
    consentRequired: "Please confirm that we may use these details to respond to your enquiry.",
    consentLabel: "I agree that Golden Films may use the details above to respond to my enquiry.",
    contactDetails: "Call or WhatsApp: +91 89498 00427 · Email: prem92006@gmail.com",
    footerLine: "Capturing moments. Crafting memories.",
    quickLinks: "Explore",
    services: "Services",
    contact: "Contact",
    demoLabel: "Demo image",
    allRights: "All sample projects and images are for demonstration only."
  },
  hi: {
    nav: ["होम", "पोर्टफोलियो", "सेवाएँ", "परिचय", "शो-रील", "संपर्क", "स्लॉट बुक करें"],
    eyebrow: "फोटोग्राफी · फिल्ममेकिंग · एडिटिंग",
    heroTitle: "पलों को यादगार कहानियों में बदलें।",
    heroText: "खास पलों और ब्रांड्स के लिए फोटोग्राफी, सिनेमैटिक फिल्में और बेहतरीन एडिटिंग।",
    viewPortfolio: "पोर्टफोलियो देखें",
    contactSunil: "स्टूडियो से संपर्क करें",
    demo: "डेमो पोर्टफोलियो",
    sampleNotice: "ये नमूना तस्वीरें केवल वेबसाइट के प्रीव्यू के लिए हैं — ये सुनील के वास्तविक क्लाइंट प्रोजेक्ट नहीं हैं।",
    categoriesEyebrow: "हमारा काम देखें",
    categoriesTitle: "पोर्टफोलियो कैटेगरी",
    categoriesText: "पोर्ट्रेट से लेकर सिनेमैटिक समारोहों तक, हर कहानी के लिए एक जगह।",
    filters: ["सभी काम", "फोटोग्राफी", "वीडियोग्राफी", "एडिटिंग"],
    featuredEyebrow: "चुनी हुई कहानियाँ",
    featuredTitle: "फीचर्ड पोर्टफोलियो",
    featuredText: "यह आपके काम को दिखाने के तरीके का एक छोटा प्रीव्यू है।",
    servicesEyebrow: "हम क्या बनाते हैं",
    servicesTitle: "क्रिएटिव सेवाएँ",
    servicesText: "आपके विजुअल्स को शूट करने, सँवारने और पूरा करने के लिए एक क्रिएटिव पार्टनर।",
    learnMore: "कैटेगरी देखें",
    aboutEyebrow: "कैमरे के पीछे की रचनात्मकता",
    aboutTitle: "हर कहानी को समझकर बनाया गया काम।",
    aboutText: "गोल्डन फिल्म्स फोटोग्राफी, फिल्ममेकिंग और एडिटिंग को साथ लाता है। पहली बातचीत से आखिरी फ्रेम तक हम उन चेहरों, बारीकियों और माहौल पर ध्यान देते हैं जो कहानी को आपका बनाते हैं।",
    aboutPlaceholder: "व्यक्तिगत परिचय बाद में जोड़ा जाएगा",
    showreelEyebrow: "चलती तस्वीरों की कहानी",
    showreelTitle: "शो-रील प्रीव्यू",
    showreelText: "ये Google Gemini से बनाए गए AI वीडियो नमूने हैं, वास्तविक क्लाइंट प्रोजेक्ट या शूट किए गए असाइनमेंट नहीं।",
    showreelDemo: "AI से बना डेमो",
    previewOnly: "केवल प्रीव्यू",
    contactEyebrow: "आइए कुछ खास बनाएँ",
    contactTitle: "अपनी कहानी के बारे में बताएँ।",
    contactText: "अपने प्रोजेक्ट की जानकारी WhatsApp पर तैयार करें या फोन अथवा ईमेल से सीधे संपर्क करें।",
    formName: "आपका नाम",
    formEmail: "ईमेल पता",
    formPhone: "फोन / WhatsApp",
    formService: "आपको कौन-सी सेवा चाहिए?",
    formChoose: "सेवा चुनें",
    formDate: "कार्यक्रम की तारीख (वैकल्पिक)",
    formBudget: "बजट सीमा (वैकल्पिक)",
    formMessage: "अपने प्रोजेक्ट के बारे में बताएँ",
    formSubmit: "WhatsApp पर भेजें",
    formSending: "भेज रहे हैं…",
    formHeading: "प्रोजेक्ट की पूछताछ",
    formConnected: "WhatsApp enquiry",
    formNotice: "आपकी enquiry का मैसेज WhatsApp में तैयार है। जाँचकर WhatsApp में Send दबाएँ।",
    formError: "Enquiry नहीं भेजी जा सकी। कृपया फिर कोशिश करें या दूसरे तरीके से संपर्क करें।",
    formRequiredContact: "कृपया ईमेल पता या फोन नंबर दर्ज करें।",
    consentRequired: "कृपया पुष्टि करें कि हम आपकी enquiry का जवाब देने के लिए इन विवरणों का उपयोग कर सकते हैं।",
    consentLabel: "मैं सहमत हूँ कि Golden Films मेरी enquiry का जवाब देने के लिए ऊपर दिए गए विवरणों का उपयोग कर सकता है।",
    contactDetails: "फोन या WhatsApp: +91 89498 00427 · ईमेल: prem92006@gmail.com",
    footerLine: "पलों को सँजोना। यादें बनाना।",
    quickLinks: "लिंक",
    services: "सेवाएँ",
    contact: "संपर्क",
    demoLabel: "डेमो इमेज",
    allRights: "सभी नमूना प्रोजेक्ट और तस्वीरें केवल प्रदर्शन के लिए हैं।"
  }
} as const;

type HomepageProject = {
  id: string; slug: string; category_slug: string; cover_image_url: string;
  title_en?: string; title_hi?: string;
};

const groupForFilter: Array<PortfolioGroup | "all"> = ["all", "photography", "videography", "editing"];
const services = [
  { id: "photography", icon: Camera, title: { en: "Photography", hi: "फोटोग्राफी" }, detail: { en: "Weddings, pre-weddings, portraits, events, fashion and products.", hi: "शादी, प्री-वेडिंग, पोर्ट्रेट, इवेंट, फैशन और प्रोडक्ट शूट।" } },
  { id: "videography", icon: Film, title: { en: "Videography", hi: "वीडियोग्राफी" }, detail: { en: "Cinematic wedding films, events, travel and brand stories.", hi: "सिनेमैटिक वेडिंग फिल्में, इवेंट, ट्रैवल और ब्रांड स्टोरीज़।" } },
  { id: "photo-editing", icon: WandSparkles, title: { en: "Photo editing", hi: "फोटो एडिटिंग" }, detail: { en: "Retouching, color correction and creative finishing.", hi: "रीटचिंग, कलर करेक्शन और क्रिएटिव फिनिशिंग।" } },
  { id: "video-editing", icon: Clapperboard, title: { en: "Video editing", hi: "वीडियो एडिटिंग" }, detail: { en: "Cinematic cuts, color grading, reels and short-form edits.", hi: "सिनेमैटिक कट्स, कलर ग्रेडिंग, रील्स और शॉर्ट एडिट्स।" } }
];
const filterKeys = ["all", "photography", "videography", "editing"] as const;
const showreelVideos = [
  { id: "cinematic-showcase", title: { en: "Cinematic Photography Showcase", hi: "सिनेमैटिक फोटोग्राफी शोकेस" }, url: "https://media-assets-4sb.pages.dev/videos/photography/photography-cinematic-showcase.mp4" }
];

export default function App() {
  const [language, setLanguage] = useState<Language>(() => new URLSearchParams(window.location.search).get("lang") === "hi" ? "hi" : "en");
  const [activeFilter, setActiveFilter] = useState<PortfolioGroup | "all">("all");
  const [menuOpen, setMenuOpen] = useState(false);
  const [published, setPublished] = useState<HomepageProject[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/projects?limit=3", { signal: controller.signal })
      .then(async response => response.ok ? await response.json() as { projects?: HomepageProject[] } : null)
      .then(data => {
        if (!controller.signal.aborted && Array.isArray(data?.projects)) {
          setPublished(data.projects.filter(item => item.cover_image_url).slice(0, 3));
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const [siteContent, setSiteContent] = useState<Record<string, string>>({});
  const isDraftPreview = new URLSearchParams(window.location.search).get("preview") === "1";
  useEffect(() => { applySeoMetadata("/", language); }, [language]);
  useEffect(() => {
    let active = true;
    const endpoint = isDraftPreview ? "/api/admin/content/preview?page=home" : "/api/content?page=home";
    fetch(endpoint, { cache: "no-store", credentials: "same-origin" })
      .then(async response => {
        if (isDraftPreview && response.status === 401) { window.location.replace("/login"); return null; }
        return response.ok ? response.json() as Promise<{ content?: Record<string, string> }> : null;
      })
      .then(data => { if (active && data?.content) setSiteContent(data.content); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [isDraftPreview]);
  const contentKeys = language === "en"
    ? { heroTitle: "heroTitleEn", heroText: "heroTextEn", aboutTitle: "aboutTitleEn", aboutText: "aboutTextEn", contactTitle: "contactTitleEn", contactText: "contactTextEn" }
    : { heroTitle: "heroTitleHi", heroText: "heroTextHi", aboutTitle: "aboutTitleHi", aboutText: "aboutTextHi", contactTitle: "contactTitleHi", contactText: "contactTextHi" };
  const baseCopy = copy[language];
  const t = {
    ...baseCopy,
    heroTitle: siteContent[contentKeys.heroTitle] || baseCopy.heroTitle,
    heroText: siteContent[contentKeys.heroText] || baseCopy.heroText,
    aboutTitle: siteContent[contentKeys.aboutTitle] || baseCopy.aboutTitle,
    aboutText: siteContent[contentKeys.aboutText] || baseCopy.aboutText,
    contactTitle: siteContent[contentKeys.contactTitle] || baseCopy.contactTitle,
    contactText: siteContent[contentKeys.contactText] || baseCopy.contactText,
  };
  const filteredCategories = useMemo(
    () => activeFilter === "all" ? categories : categories.filter((item) => item.group === activeFilter),
    [activeFilter]
  );

  const jumpToCategories = (filter: PortfolioGroup | "all" = "all") => {
    setActiveFilter(filter);
    setMenuOpen(false);
    document.getElementById("categories")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="site-shell public-shell public-home">
      <a className="skip-link" href="#main-content">{language === "hi" ? "मुख्य सामग्री पर जाएँ" : "Skip to content"}</a>
      {isDraftPreview && <div className="demo-banner">Draft preview — unpublished homepage content</div>}
      <header className="site-header">
        <a className="brand" href="#home" aria-label="Golden Films home">
          <span className="brand-mark"><Aperture size={28} strokeWidth={1.6} /></span>
          <span className="brand-copy"><strong>GOLDEN <em>FILMS</em></strong><small>PHOTOGRAPHY · FILMS · EDITING</small></span>
        </a>
        <button className="mobile-menu-toggle" type="button" aria-label={language === "hi" ? (menuOpen ? "मेन्यू बंद करें" : "मेन्यू खोलें") : (menuOpen ? "Close navigation" : "Open navigation")} aria-controls="home-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav id="home-navigation" className={`main-nav ${menuOpen ? "is-open" : ""}`} aria-label={language === "hi" ? "मुख्य नेविगेशन" : "Main navigation"}>
          {t.nav.map((label, index) => {
            const routes = ["/", "/portfolio/", "/services/", "/about/", "/showreel/", "/contact/", bookingPath];
            return <a key={routes[index]} href={localizedPath(routes[index], language)} aria-current={index === 0 ? "page" : undefined} onClick={() => setMenuOpen(false)}>{label}</a>;
          })}
        </nav>
        <div className="header-actions">
          <div className="language-toggle" aria-label="Choose language">
            <Languages size={15} aria-hidden="true" />
            <button type="button" className={language === "en" ? "active" : ""} onClick={() => setLanguage("en")} aria-pressed={language === "en"}>EN</button>
            <span aria-hidden="true">/</span>
            <button type="button" className={language === "hi" ? "active" : ""} onClick={() => setLanguage("hi")} aria-pressed={language === "hi"}>हिंदी</button>
          </div>
          <a className="button button-gold header-cta" href={localizedPath(bookingPath, language)}>{language === "hi" ? "स्लॉट देखें" : "Check dates"}<ArrowRight size={15} /></a>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section className="hero section-wrap" id="home">
          <div className="hero-copy">
            <p className="eyebrow"><span />{t.eyebrow}</p>
            <h1>{t.heroTitle}</h1>
            <p className="hero-description">{t.heroText}</p>
            <div className="hero-buttons">
              <a className="button button-gold" href={localizedPath(bookingPath, language)}><CalendarDays size={17} />{language === "hi" ? "उपलब्ध स्लॉट देखें" : "See available dates"}</a>
              <a className="button button-outline" href="#featured">{t.viewPortfolio}<ArrowDownRight size={17} /></a>
            </div>
            <a className="hero-reel-link" href="#showreel"><Play size={14} aria-hidden="true" />{language === "hi" ? "शो-रील देखें" : "Watch the showreel"}</a>
          </div>
          <figure className="hero-visual">
            <img src={heroImage} alt={language === "en" ? "Wedding celebration — demo portfolio image" : "शादी समारोह — डेमो पोर्टफोलियो इमेज"} fetchPriority="high" width={1536} height={1024} />
            <div className="hero-image-shade" />
            <figcaption className="hero-image-note"><span>{language === "en" ? "SAMPLE IMAGE" : "नमूना तस्वीर"}</span><small>{language === "en" ? "The last light" : "ढलती रोशनी"}</small></figcaption>
          </figure>
        </section>

        <section className="service-strip section-wrap" aria-label="Creative services">
          {services.map(({ id, icon: Icon, title, detail }) => (
            <button className="service-strip-item" key={id} type="button" onClick={() => jumpToCategories(id === "photo-editing" ? "editing" : id === "video-editing" ? "editing" : id as PortfolioGroup)}>
              <span className="service-icon"><Icon size={22} strokeWidth={1.6} /></span>
              <span><strong>{title[language]}</strong><small>{detail[language]}</small></span>
              <ArrowRight className="strip-arrow" size={15} />
            </button>
          ))}
        </section>

        <section className="section-block section-wrap" id="categories">
          <div className="section-heading">
            <div><p className="eyebrow">{t.categoriesEyebrow}</p><h2>{t.categoriesTitle}</h2><p className="section-subtitle">{t.categoriesText}</p></div>
            <a href="#featured" className="text-link">{language === "en" ? "View featured work" : "फीचर्ड काम देखें"} <ArrowRight size={16} /></a>
          </div>
          <div className="filter-row" role="group" aria-label="Filter portfolio categories">
            {filterKeys.map((key, index) => <button key={key} type="button" className={activeFilter === key ? "filter-chip active" : "filter-chip"} aria-pressed={activeFilter === key} onClick={() => setActiveFilter(groupForFilter[index])}>{t.filters[index]}</button>)}
          </div>
          <div className="category-grid">
            {filteredCategories.map((category, index) => (
              <article className="category-card" key={category.id} style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}>
                <a href={portfolioCategoryPath(category.id, language)} className="category-image" aria-label={category.title[language]}>
                  <img src={category.image} alt={category.imageAlt[language]} loading="lazy" />
                  <span className="image-vignette" />
                  <span className="demo-tag">{t.demo}</span>
                  <span className="category-number">{String(categories.findIndex((item) => item.id === category.id) + 1).padStart(2, "0")}</span>
                  <span className="category-open"><ArrowDownRight size={17} /></span>
                </a>
                <div className="category-card-copy"><h3>{category.title[language]}</h3><p>{category.group === "photography" ? (language === "en" ? "Photography" : "फोटोग्राफी") : category.group === "videography" ? (language === "en" ? "Films & motion" : "फिल्में और वीडियो") : (language === "en" ? "Creative editing" : "क्रिएटिव एडिटिंग")}</p></div>
              </article>
            ))}
          </div>
          <div className="categories-footnote"><ImageIcon size={15} /> {language === "en" ? "Category cover images are samples. Published projects are shown separately." : "कैटेगरी की कवर तस्वीरें नमूने हैं। प्रकाशित प्रोजेक्ट अलग दिखाए गए हैं।"}</div>
        </section>

        <section className="featured-section section-wrap" id="featured">
          <div className="section-heading">
            <div><p className="eyebrow">{t.featuredEyebrow}</p><h2>{published.length ? (language === "hi" ? "प्रकाशित प्रोजेक्ट" : "Selected projects") : t.featuredTitle}</h2>
              <p className="section-subtitle">{published.length ? (language === "hi" ? "गोल्डन फिल्म्स की प्रकाशित गैलरी से।" : "From the Golden Films portfolio.") : (language === "hi" ? "ये नमूना तस्वीरें हैं, क्लाइंट का काम नहीं।" : "A sample gallery, not client work.")}</p></div>
            <a className="text-link" href={localizedPath("/portfolio/#portfolio-projects", language)}>{language === "en" ? "View full gallery" : "पूरी गैलरी देखें"} <ArrowRight size={16} /></a>
          </div>
          <div className="featured-grid">
            {published.length > 0 ? published.map((project, index) => {
              const title = (language === "hi" ? project.title_hi : project.title_en) || project.title_en || project.slug;
              const category = categories.find(item => categoryMatches(item.id, project.category_slug));
              return <article className={`project-card project-card-${index + 1}`} key={project.id}>
                <a className="project-image" href={category ? portfolioCategoryPath(category.id, language) : localizedPath("/portfolio/#portfolio-projects", language)} aria-label={title}>
                  <img src={project.cover_image_url} alt={title} loading="lazy" decoding="async" />
                  <span className="project-index" aria-hidden="true">0{index + 1}</span>
                </a>
                <div className="project-card-copy"><p>{category?.title[language] || project.category_slug.replaceAll("-", " ")}</p><h3>{title}</h3></div>
              </article>;
            }) : projects.filter((project) => project.featured).map((project, index) => (
              <article className={`project-card project-card-${index + 1}`} key={project.id}>
                <div className="project-image">
                  <img src={project.image} alt={project.imageAlt[language]} loading="lazy" />
                  <div className="project-image-overlay" />
                  <span className="demo-tag">{t.demo}</span>
                  <span className="project-index">0{index + 1}</span>
                </div>
                <div className="project-card-copy"><p>{project.category[language]}</p><h3>{project.title[language]}</h3><span>{t.previewOnly}</span></div>
              </article>
            ))}
          </div>
        </section>

        <section className="services-section section-wrap" id="services">
          <div className="section-heading">
            <div><p className="eyebrow">{t.servicesEyebrow}</p><h2>{t.servicesTitle}</h2><p className="section-subtitle">{t.servicesText}</p></div>
          </div>
          <div className="services-grid">
            {services.map(({ id, icon: Icon, title, detail }, index) => (
              <button type="button" className="service-card" key={id} onClick={() => jumpToCategories(id.includes("editing") ? "editing" : id as PortfolioGroup)}>
                <span className="service-card-top"><span className="service-icon large"><Icon size={25} strokeWidth={1.5} /></span><span className="service-card-number">0{index + 1}</span></span>
                <h3>{title[language]}</h3><p>{detail[language]}</p><span className="service-card-link">{t.learnMore}<ArrowRight size={15} /></span>
              </button>
            ))}
          </div>
        </section>

        <section className="about-section section-wrap" id="about">
          <div className="about-visual">
            <img src="https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=1100&q=82" alt={language === "en" ? "Photographer at work — demo image" : "काम करते फोटोग्राफर — डेमो इमेज"} loading="lazy" />
            <span className="about-stamp"><Aperture size={22} /><span>GOLDEN<br />FILMS</span></span>
            <p className="about-caption">{language === "hi" ? "स्टूडियो की नमूना तस्वीर" : "Studio sample image"}</p>
          </div>
          <div className="about-copy">
            <p className="eyebrow">{t.aboutEyebrow}</p><h2>{t.aboutTitle}</h2><p>{t.aboutText}</p>
            <button type="button" className="button button-outline" onClick={() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" })}>{t.contactSunil}<ArrowRight size={16} /></button>
          </div>
        </section>

        <section className="showreel-section section-wrap" id="showreel">
          <div className="section-heading">
            <div><p className="eyebrow">{t.showreelEyebrow}</p><h2>{t.showreelTitle}</h2><p className="section-subtitle">{t.showreelText}</p></div>
          </div>
          <div className="showreel-grid">
            {showreelVideos.map((video) => (
              <article className="showreel-card" key={video.id}>
                <div className="showreel-image">
                  <video controls preload="none" playsInline poster={heroImage} aria-label={video.title[language]}>
                    <source src={video.url} type="video/mp4" />
                    {language === "en" ? "Your browser does not support HTML video." : "आपका ब्राउज़र HTML वीडियो सपोर्ट नहीं करता।"}
                  </video>
                  <span className="demo-tag">{t.showreelDemo}</span>
                </div>
                <h3>{video.title[language]}</h3>
                <p>{language === "en" ? "AI-generated visual sample · Google Gemini" : "AI से बना विजुअल नमूना · Google Gemini"}</p>
              </article>
            ))}
          </div>
        </section>

        <aside className="studio-callout section-wrap" aria-labelledby="studio-callout-title">
          <div><p className="eyebrow"><span />{language === "hi" ? "बुकिंग" : "STUDIO BOOKINGS"}</p>
            <h2 id="studio-callout-title">{language === "hi" ? "आपकी अगली कहानी कब है?" : "When is your next story?"}</h2>
            <p>{language === "hi" ? "खाली स्लॉट देखें और अनुरोध भेजें। स्टूडियो मंज़ूरी के बाद बुकिंग पक्की करेगा।" : "See available dates and request a slot. The studio will confirm your booking after review."}</p>
          </div>
          <a className="button button-gold" href={localizedPath(bookingPath, language)}><CalendarDays size={17} />{language === "hi" ? "स्लॉट देखें" : "View booking calendar"}<ArrowRight size={16} /></a>
        </aside>
        <section className="contact-section section-wrap" id="contact">
          <div className="contact-copy">
            <p className="eyebrow">{t.contactEyebrow}</p><h2>{t.contactTitle}</h2><p>{t.contactText}</p>
            <div className="contact-info-card"><span className="contact-info-icon"><MessageCircle size={21} /></span><div><strong>{language === "en" ? "Contact details" : "संपर्क विवरण"}</strong><p>{t.contactDetails}</p></div></div>
            <div className="contact-methods"><a href="https://wa.me/918949800427" target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a><a href="tel:+918949800427"><Check size={14} /> +91 89498 00427</a><a href="mailto:prem92006@gmail.com"><Send size={14} /> prem92006@gmail.com</a></div>
          </div>
          <div className="enquiry-form service-card" role="status">
            <div className="form-heading"><span className="eyebrow">{t.formHeading}</span><span className="form-preview-pill">WhatsApp</span></div>
            <h3>{language === "en" ? "Start a project enquiry" : "प्रोजेक्ट की पूछताछ करें"}</h3>
            <p className="section-subtitle">{language === "en" ? "Share the date and project details. This is an enquiry, not a confirmed booking." : "तारीख और प्रोजेक्ट की जानकारी साझा करें। यह पूछताछ है, पक्की बुकिंग नहीं।"}</p>
            <a className="button button-gold" href={localizedPath(availabilityPath, language)}>{language === "hi" ? "पूछताछ तैयार करें" : "Prepare your enquiry"} <ArrowRight size={16} /></a>
          </div>
        </section>
      </main>

      <footer className="site-footer section-wrap">
        <div className="footer-brand"><a className="brand" href="#home"><span className="brand-mark"><Aperture size={25} /></span><span className="brand-copy"><strong>GOLDEN <em>FILMS</em></strong><small>PHOTOGRAPHY · FILMS · EDITING</small></span></a><p>{t.footerLine}</p><span className="footer-demo"><Sparkles size={13} /> {t.demo}</span></div>
        <div className="footer-column"><h3>{t.quickLinks}</h3><a href="#home">{t.nav[0]}</a><a href={localizedPath("/portfolio/", language)}>{t.nav[1]}</a><a href="#featured">{t.featuredTitle}</a><a href="#about">{t.nav[3]}</a></div>
        <div className="footer-column"><h3>{t.services}</h3>{services.map((item) => <button type="button" key={item.id} onClick={() => jumpToCategories(item.id.includes("editing") ? "editing" : item.id as PortfolioGroup)}>{item.title[language]}</button>)}</div>
        <div className="footer-column"><h3>{t.contact}</h3><a href={localizedPath(availabilityPath, language)}>{t.contactSunil}</a><a href="https://wa.me/918949800427" target="_blank" rel="noreferrer">WhatsApp · +91 89498 00427</a><a href="tel:+918949800427">Call us</a><a href="mailto:prem92006@gmail.com">prem92006@gmail.com</a></div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} Golden Films</span><span>{t.allRights}</span><a href="#home">Back to top ↑</a></div>
      </footer>
    </div>
  );
}
