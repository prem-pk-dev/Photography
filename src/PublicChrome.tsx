import {useLanguage} from "./SiteLanguage";
import {useEffect,useRef,useState} from "react";
import {Aperture,ArrowRight,ArrowUp,CalendarDays,ChevronRight,Film,House,Image,Layers3,Mail,Menu,X} from "lucide-react";
import {SiteLogo} from "./SiteAssets";
import {localizedPath,availabilityPath} from "./publicRoutes";
import {bookingPath} from "./bookingUi";
import type {Language} from "./data";

const links = [
  ["/","Home","होम",House],["/portfolio/","Portfolio","पोर्टफोलियो",Image],["/services/","Services","सेवाएँ",Layers3],
  ["/about/","About","परिचय",Aperture],["/showreel/","Showreel","शो-रील",Film],["/contact/","Contact","संपर्क",Mail],[bookingPath,"Booking","बुकिंग",CalendarDays]
] as const;

function Brand({language}:{language:Language}) {
  return <a className="brand" href={localizedPath("/",language)} aria-label={language==="hi"?"गोल्डन फिल्म्स होम":"Golden Films home"}>
    <span className="brand-mark"><SiteLogo fallback={<Aperture size={27} strokeWidth={1.6} aria-hidden="true"/>}/></span>
    <span className="brand-copy"><strong>GOLDEN <em>FILMS</em></strong><small>PHOTOGRAPHY · FILMS · EDITING</small></span>
  </a>;
}
export function PublicHeader({language,current}:{language:Language;current:string}) {
  const hi=language==="hi";
  const [open,setOpen]=useState(false);
  const header=useRef<HTMLElement>(null);
  useEffect(()=>{
    if (!open) return;
    const dismiss=(event:PointerEvent)=>{
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    };
    const desktop=window.matchMedia("(min-width:821px)");
    const closeOnDesktop=()=>{if(desktop.matches) setOpen(false);};
    document.addEventListener("pointerdown",dismiss);
    desktop.addEventListener("change",closeOnDesktop);
    return ()=>{
      document.removeEventListener("pointerdown",dismiss);
      desktop.removeEventListener("change",closeOnDesktop);
    };
  },[open]);
  const {setLanguage}=useLanguage();
  const booking=current==="/book";
  return <header ref={header} className="site-header studio-header" onKeyDown={e=>{
    if(e.key==="Escape" && open){setOpen(false);e.currentTarget.querySelector<HTMLElement>(".mobile-menu-toggle")?.focus();}
  }}>
    <Brand language={language}/>
    <button className="mobile-menu-toggle" type="button" aria-expanded={open} aria-controls="studio-navigation"
      aria-label={hi?(open?"मेन्यू बंद करें":"मेन्यू खोलें"):(open?"Close navigation":"Open navigation")} onClick={()=>setOpen(value=>!value)}>
      {open?<X size={21} aria-hidden="true"/>:<Menu size={21} aria-hidden="true"/>}
    </button>
    <nav id="studio-navigation" className={"main-nav"+(open?" is-open":"")} aria-label={hi?"मुख्य नेविगेशन":"Main navigation"}>
      <span className="studio-menu-kicker" aria-hidden="true">{hi?"स्टूडियो देखें":"Explore the studio"}</span>
      {links.map(([href,en,hindi,Icon])=><a key={href} href={localizedPath(href,language)}
        aria-current={current===(href.replace(/\/$/,"")||"/")?"page":undefined} onClick={()=>setOpen(false)}><Icon className="studio-menu-icon" size={18} aria-hidden="true"/><span>{hi?hindi:en}</span><ChevronRight className="studio-menu-arrow" size={15} aria-hidden="true"/></a>)}
    </nav>
    <div className="header-actions">
      <button type="button" className="button button-outline studio-language" onClick={()=>setLanguage(hi?"en":"hi")} lang={hi?"en":"hi"} aria-label={hi?"View in English":"हिंदी में देखें"}>{hi?"EN":"हिंदी"}</button>
      <a className="button button-gold header-cta" href={localizedPath(booking?availabilityPath:bookingPath,language)}>
        {hi?(booking?"पूछताछ करें":"बुकिंग करें"):(booking?"Enquire":"Request dates")} <ArrowRight size={15} aria-hidden="true" />
      </a>
    </div>
  </header>;
}

export function PublicFooter({language}:{language:Language}) {
  const hi=language==="hi";
  return <footer className="studio-footer">
    <div className="section-wrap studio-footer-inner">
      <div className="studio-footer-brand"><Brand language={language}/><p>{hi?"तस्वीरें और फिल्में, याद रखने के लिए।":"Photographs and films made to be remembered."}</p></div>
      <div className="studio-footer-links"><h2>{hi?"गोल्डन फिल्म्स देखें":"Explore the studio"}</h2>
        <nav aria-label={hi?"फ़ुटर नेविगेशन":"Footer navigation"}>
          {links.slice(1).map(([href,en,hindi])=><a key={href} href={localizedPath(href,language)}>{hi?hindi:en}</a>)}
        </nav>
      </div>
      <div className="studio-footer-contact"><h2>{hi?"बात करें":"Start a conversation"}</h2>
        <a href="https://wa.me/918949800427" target="_blank" rel="noopener noreferrer">WhatsApp <ArrowRight size={14} aria-hidden="true"/></a>
        <a href="tel:+918949800427">+91 89498 00427</a>
        <a href="mailto:prem92006@gmail.com">prem92006@gmail.com</a>
      </div>
      <div className="studio-footer-bottom"><span>© {new Date().getFullYear()} Golden Films</span><a href="#main-content">{hi?"ऊपर जाएँ":"Back to top"} <ArrowUp size={14} aria-hidden="true"/></a></div>
    </div>
  </footer>;
}
