import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Language } from "./data";

/** A homepage-only vector vignette. Native SVG motion needs no frame loop or media requests. */
export function LiveAperture({ language }: { language: Language }) {
  const drawing = useRef<SVGSVGElement>(null);
  const stage = useRef<HTMLElement>(null);
  const [supported, setSupported] = useState(false);
  const [inView, setInView] = useState(false);
  const [enabled, setEnabled] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const hi = language === "hi";

  useLayoutEffect(() => {
    const svg = drawing.current;
    if (!svg || typeof svg.pauseAnimations !== "function") return;
    svg.pauseAnimations();
    setSupported(true);
  }, []);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setEnabled(!preference.matches);
    preference.addEventListener("change", sync);
    if (!stage.current || !("IntersectionObserver" in window)) {
      setInView(true);
      return () => preference.removeEventListener("change", sync);
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(stage.current);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (!supported) return;
    const svg = drawing.current;
    if (!svg) return;
    const sync = () => {
      if (enabled && inView && !document.hidden) svg.unpauseAnimations();
      else svg.pauseAnimations();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [supported, enabled, inView]);

  return <figure ref={stage} id="live-illustration" className="reel-card" style={{gridColumn:1, margin:0, scrollMarginTop:"7rem"}}>
    <svg ref={drawing} aria-hidden="true" focusable="false" viewBox="0 0 640 292" style={{display:"block",width:"100%",height:"auto",background:"#1d131b"}}>
      <defs>
        <radialGradient id="gf-iris-ground" cx=".55" cy=".48" r=".68"><stop stopColor="#66402b"/><stop offset=".56" stopColor="#34202a"/><stop offset="1" stopColor="#1b131a"/></radialGradient>
        <linearGradient id="gf-iris-brass" x2="1" y2="1"><stop stopColor="#f9dca1"/><stop offset=".46" stopColor="#997042"/><stop offset="1" stopColor="#f5bd73"/></linearGradient>
        <radialGradient id="gf-iris-light"><stop stopColor="#ffe3a5" stopOpacity=".72"/><stop offset=".26" stopColor="#ed9f56" stopOpacity=".35"/><stop offset="1" stopColor="#dc7f53" stopOpacity="0"/></radialGradient>
        <radialGradient id="gf-iris-glass"><stop stopColor="#593d39"/><stop offset=".53" stopColor="#241321"/><stop offset="1" stopColor="#130e17"/></radialGradient>
        <linearGradient id="gf-iris-blade" x1=".25" y1="0" x2=".76" y2="1"><stop stopColor="#86583b"/><stop offset=".54" stopColor="#392131"/><stop offset="1" stopColor="#201620"/></linearGradient>
        <path id="gf-iris-vane" d="M 0 -82 A 82 82 0 0 1 71 -41 Q 51 -18 16 -21 L -16 -42 Q -13 -67 0 -82Z"/>
      </defs>
      <rect width="640" height="292" fill="url(#gf-iris-ground)"/>
      <ellipse cx="320" cy="145" rx="247" ry="137" fill="url(#gf-iris-light)" opacity=".43">
        <animate attributeName="opacity" values=".43;.78;.43" dur="8s" repeatCount="indefinite"/>
      </ellipse>
      <g fill="none" stroke="#dbad70">
        <path d="M35 63V37h28m514 0h28v26m0 166v26h-28m-514 0H35v-26" opacity=".74"/>
        <rect x="45" y="47" width="550" height="198" rx="11" opacity=".17"/>
        <path d="M53 146H587M320 55v182M65 100h70m370 0h70M65 192h70m370 0h70" strokeDasharray="3 7" opacity=".34"/>
        <path d="M73 145h52m-26-19v38m416-19h52m-26-19v38" opacity=".49"/>
        <ellipse cx="320" cy="146" rx="185" ry="91" opacity=".23"/>
        <ellipse cx="320" cy="146" rx="215" ry="107" opacity=".15"/>
      </g>
      <g transform="translate(320 146)">
        <circle r="105" fill="#1d141d" stroke="url(#gf-iris-brass)" strokeOpacity=".9"/>
        <circle r="99" fill="none" stroke="#dfad71" strokeOpacity=".46" strokeWidth="3" strokeDasharray="1 8"/>
        <circle r="91" fill="url(#gf-iris-glass)" stroke="url(#gf-iris-brass)" strokeWidth="1.75"/>
        <circle r="84" fill="none" stroke="#bf8b5c" strokeOpacity=".68"/>
        <g stroke="#e9b97b" strokeOpacity=".64" strokeWidth="1" fill="url(#gf-iris-blade)">
          {Array.from({length:6},(_,i)=><use key={i} href="#gf-iris-vane" transform={`rotate(${i*60})`}/>)}
          <animateTransform attributeName="transform" type="rotate" values="0;60" dur="11s" repeatCount="indefinite"/>
        </g>
        <path d="m0-21 18 10v21L0 21l-18-11v-21Z" fill="#f6cd89" fillOpacity=".1" stroke="#ffe4ae" strokeOpacity=".8"/>
        <circle r="31" fill="url(#gf-iris-light)" opacity=".75">
          <animate attributeName="r" values="31;43;31" dur="8s" repeatCount="indefinite"/>
        </circle>
        <path d="M-6 0H6M0-6V6" stroke="#fff1ca" strokeWidth="1.4"/>
      </g>
      <g fill="#ffe2aa" opacity=".76">
        <circle cx="172" cy="74" r="1.8"/><circle cx="133" cy="193" r="1.3"/><circle cx="471" cy="82" r="1.5"/><circle cx="435" cy="215" r="1.7"/>
        <animate attributeName="opacity" values=".76;.37;.76" dur="8s" repeatCount="indefinite"/>
      </g>
    </svg>
    <figcaption className="reel-caption" style={{background:"var(--studio-surface)",alignItems:"center"}}>
      <div>
        <span className="reel-badge" style={{color:"var(--studio-wine-dark)"}}>{hi ? "लाइव इलस्ट्रेशन" : "LIVE ILLUSTRATION"}</span>
        <h3 style={{fontSize:"clamp(19px,2vw,27px)"}}>{hi ? "लेंस के अंदर" : "Inside the lens"}</h3>
      </div>
      {supported && <button className="button button-outline" type="button" onClick={() => setEnabled(value => !value)}>
        {enabled ? <Pause size={14} aria-hidden="true"/> : <Play size={14} aria-hidden="true"/>}
        {enabled ? (hi ? "रोकें" : "Pause motion") : (hi ? "चलाएँ" : "Play motion")}
      </button>}
    </figcaption>
  </figure>;
}
