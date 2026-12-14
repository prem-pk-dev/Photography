import { useEffect, useLayoutEffect, useRef, useState } from "react";

export function useServiceIllustrations() {
  const gallery = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(false);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useLayoutEffect(() => {
    const drawings = gallery.current?.querySelectorAll<SVGSVGElement>("svg.service-visual");
    if (!drawings?.length || typeof drawings[0].pauseAnimations !== "function") return;
    drawings.forEach(drawing => drawing.pauseAnimations());
    setAvailable(true);
  }, []);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPlaying(!preference.matches);
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!available) return;
    const drawings = gallery.current?.querySelectorAll<SVGSVGElement>("svg.service-visual");
    const visible = new Set<SVGSVGElement>();
    const sync = () => drawings?.forEach(drawing => {
      if (playing && !document.hidden && visible.has(drawing)) drawing.unpauseAnimations();
      else drawing.pauseAnimations();
    });
    const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
      for (const {target, isIntersecting, intersectionRatio} of entries) {
        const drawing = target as SVGSVGElement;
        if (isIntersecting && intersectionRatio >= .2) visible.add(drawing);
        else visible.delete(drawing);
      }
      sync();
    }, { threshold: .2 }) : null;
    drawings?.forEach(drawing => observer ? observer.observe(drawing) : visible.add(drawing));
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", sync);
      drawings?.forEach(drawing => drawing.pauseAnimations());
    };
  }, [available, playing]);

  return { gallery, available, playing, toggle: () => setPlaying(value => !value) };
}

const gradeCurve = "M82 98c26 0 41-8 55-30s38-38 89-39";
export function ServiceIllustration({ service }: { service: string }) {
  return <svg className="service-visual" viewBox="0 0 264 126" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    {service === "photography" && <>
      <defs>
        <linearGradient id="gf-card-brass" x2="1" y2="1"><stop stopColor="#a66e41"/><stop offset=".48" stopColor="#4f2b34"/><stop offset="1" stopColor="#d6a26b"/></linearGradient>
        <radialGradient id="gf-card-glow"><stop stopColor="#ffe1a2" stopOpacity=".9"/><stop offset="1" stopColor="#f3a650" stopOpacity="0"/></radialGradient>
        <path id="gf-card-vane" d="M0-33A33 33 0 0 1 28.6-16.5Q22-7 7-9L-7-17Q-5-28 0-33Z"/>
      </defs>
      <path d="M95 36V21h18m78 0h18v15M95 90v15h18m78 0h18V90" opacity=".76"/>
      <g transform="translate(152 63)">
        <circle r="45" fill="#231721"/><circle r="40" strokeDasharray="1 4" opacity=".66"/><circle r="34" />
        <g fill="url(#gf-card-brass)" strokeWidth=".8">
          {Array.from({length:6},(_,i)=><use key={i} href="#gf-card-vane" transform={`rotate(${i*60})`}/>)}
          <animateTransform attributeName="transform" type="rotate" values="0;60" dur="7s" repeatCount="indefinite"/>
        </g>
        <circle r="19" fill="url(#gf-card-glow)" stroke="none"><animate attributeName="opacity" values=".45;1;.45" dur="5s" repeatCount="indefinite"/></circle>
        <path d="M-4 0h8m-4-4v8" stroke="#fff0c4"/>
      </g>
    </>}
    {service === "videography" && <>
      <rect x="68" y="29" width="157" height="68" rx="6"/>
      <path d="M69 43h155M69 83h155M112 43v40m69-40v40" />
      <path d="M75 36h143M75 90h143" strokeDasharray="7 9"><animate attributeName="stroke-dashoffset" values="0;-16" dur="1.9s" repeatCount="indefinite"/></path>
      <rect x="113" y="44" width="67" height="38" fill="currentColor" stroke="none" opacity=".09"><animate attributeName="opacity" values=".09;.24;.09" dur="5s" repeatCount="indefinite"/></rect>
      <path className="service-visual-mark" d="m141 53 15 10-15 10Z"/>
      <path d="M77 77h25m89 0h24" opacity=".5"/>
    </>}
    {service === "photo-editing" && <>
      <path opacity=".35" d="M82 29h144M82 52h144M82 75h144M82 98h144M82 29v69m36-69v69m36-69v69m36-69v69m36-69v69"/>
      <path opacity=".45" d="m82 98 144-69"/>
      <path className="service-visual-mark" d={gradeCurve}/>
      <path d={gradeCurve} pathLength="100" stroke="#ffc982" strokeWidth="4" strokeDasharray="17 83" opacity=".55"><animate attributeName="stroke-dashoffset" values="17;-100" dur="6s" repeatCount="indefinite"/></path>
      <circle cx="137" cy="68" r="5"/><circle cx="189" cy="34" r="4"/>
      <circle r="4" stroke="none" fill="#fff0c4"><animateMotion path={gradeCurve} keyPoints="0;1;1" keyTimes="0;.82;1" calcMode="linear" dur="6s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.77;1" dur="6s" repeatCount="indefinite"/></circle>
    </>}
    {service === "video-editing" && <>
      <path d="M71 42h155M71 64h155M71 86h155M72 33v-6m16 6v-6m16 6v-6m16 6v-6m16 6v-6m16 6v-6m16 6v-6m16 6v-6m16 6v-6m16 6v-6"/>
      <rect x="76" y="44" width="62" height="13" rx="2" fill="currentColor" opacity=".32"/>
      <rect x="141" y="44" width="73" height="13" rx="2" fill="currentColor" opacity=".55"/>
      <rect x="97" y="66" width="45" height="13" rx="2"/><rect x="145" y="66" width="74" height="13" rx="2"/>
      <path d="m79 96 6-4 6 6 6-6 6 3 6-6 6 9 6-5 6 3 6-4 6 4 6-6 6 8 6-6 6 6 6-6 6 3 6-6 6 9 6-5 6 3 6-4"/>
      <g><path className="service-visual-mark" d="M155 35v69m-4-69h8"/><animateTransform attributeName="transform" type="translate" values="0;-75;60;0" keyTimes="0;.35;.86;1" dur="8s" repeatCount="indefinite"/></g>
    </>}
  </svg>;
}
