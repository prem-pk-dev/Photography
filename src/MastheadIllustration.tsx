import { useEffect, useRef } from "react";

const routes = ["/portfolio", "/services", "/about", "/showreel", "/contact", "/book"] as const;
type Route = (typeof routes)[number];

const art = {
  "/portfolio": <>
    <rect x="-52" y="-37" width="105" height="72" rx="7" opacity=".42" transform="rotate(-12)"/>
    <rect x="-33" y="-27" width="99" height="69" rx="6" fill="#f5e6c8"/>
    <path d="M-25 30l24-26 16 14 17-22 25 34z" fill="#c08c5260"/><circle cx="6" cy="-8" r="7" fill="#d8ad6966"/>
  </>,
  "/services": <>
    <path d="m-63 14 63 32 63-32M-63 0 0 32 63 0" opacity=".55"/>
    <path d="m-63-14 63-33 63 33-63 33z" fill="#efdbb8"/>
    <path d="M-29-15 0 0l29-15M0 0v13" />
    <circle cy="-20" r="7" fill="#f8e8c6"/>
  </>,
  "/about": <>
    <rect x="-63" y="-32" width="126" height="68" rx="9" fill="#f3e1bd"/>
    <path d="M-53-32v-6h27v6m68 14h10m-27-14 8-9h17l8 9" />
    <circle r="29" fill="#e6cca4"/><circle r="21" fill="#f8e8c9"/>
    <path d="M-18-10h18l9 15m-9-26-9 16-8 15m35-7H0l-9-16m9 34L9 5l8-15"/>
  </>,
  "/showreel": <>
    <rect x="-63" y="-37" width="126" height="74" rx="7" fill="#f2e1c2"/>
    <path d="M-62-21H62M-62 21H62M-43-21v42m86-42v42M-54-29H55M-54 29H55" strokeDasharray="5 5"/>
    <path d="m-9-13 24 13-24 13z" fill="#ce9c63"/>
  </>,
  "/contact": <>
    <path d="M-71-26h-26m26 12h-14m143 41h29" opacity=".55"/>
    <rect x="-62" y="-32" width="124" height="66" rx="9" fill="#f3e0be"/>
    <path d="m-60-27 60 40 60-40m-120 56 44-28m75 28L15 2"/>
    <circle cx="62" cy="-25" r="13" fill="#efdab2"/><path d="M57-25h10m-5-5v10"/>
  </>,
  "/book": <>
    <rect x="-50" y="-35" width="100" height="76" rx="8" fill="#efddbf"/>
    <path d="M-49-14h98m-75-28v15m52-15v15M-34 0h68M-34 14h68M-34 28h68m-57-34v38m22-38v38m22-38v38" opacity=".65"/>
    <rect x="1" y="5" width="24" height="22" rx="4" fill="#dcad70"/>
    <path d="m7 16 4 4 8-10" stroke="#694323"/>
  </>,
} satisfies Record<Route, React.ReactNode>;

export function MastheadIllustration({ path }: {path: string}) {
  const svg = useRef<SVGSVGElement>(null);
  const route = routes.find(item => item === path);
  useEffect(() => {
    const drawing = svg.current;
    if (!drawing) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animations = drawing.querySelectorAll<SVGAnimationElement>("animate,animateTransform");
    let last = -Infinity;
    const play = () => {
      if (preference.matches || performance.now() - last < 4400) return;
      last = performance.now();
      animations.forEach(animation => animation.beginElement?.());
    };
    const stop = () => {
      if (preference.matches) animations.forEach(animation => animation.endElement?.());
    };
    let observer: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) { play(); observer?.disconnect(); }
      });
      observer.observe(drawing);
    } else play();
    const titleCard = drawing.parentElement;
    titleCard?.addEventListener("pointerenter", play);
    preference.addEventListener("change", stop);
    return () => {
      observer?.disconnect();
      titleCard?.removeEventListener("pointerenter", play);
      preference.removeEventListener("change", stop);
    };
  }, [route]);

  if (!route) return null;
  return <svg ref={svg} data-masthead-art={route.slice(1)} aria-hidden="true" focusable="false" viewBox={route === "/book" ? "48 0 286 158" : "0 0 400 158"}
    style={route === "/book" ? {pointerEvents:"none"} : {position:"absolute",zIndex:-1,inset:"0 0 0 auto",width:"min(44%,510px)",height:"100%",pointerEvents:"none"}}
    fill="none" stroke="#956434" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <defs><radialGradient id="gf-masthead-light"><stop stopColor="#f1cd8a" stopOpacity=".76"/><stop offset="1" stopColor="#e9c17e" stopOpacity="0"/></radialGradient></defs>
    <ellipse cx="194" cy="80" rx="150" ry="76" fill="url(#gf-masthead-light)" stroke="none" opacity=".55">
      <animate attributeName="opacity" begin="indefinite" dur="4.2s" values=".55;.94;.55"/>
    </ellipse>
    <g opacity=".43">
      <ellipse cx="194" cy="80" rx="99" ry="60" strokeDasharray="2 6"/>
      <path d="M53 80h37m207 0h23m-126-69v11m0 116v9M80 46V30h16m196 0h16v16m0 66v16h-16m-196 0H80v-16"/>
    </g>
    <g transform="translate(194 79)" opacity=".81">
      <g>{art[route]}<animateTransform attributeName="transform" type="translate" begin="indefinite" dur="4.2s" values="0 0;9 -6;0 0" calcMode="spline" keySplines=".36 0 .64 1;.36 0 .64 1" keyTimes="0;.44;1"/></g>
    </g>
    <g fill="#b68145" stroke="none" opacity=".62">
      <circle cx="96" cy="54" r="2"/><circle cx="282" cy="106" r="2"/><circle cx="260" cy="26" r="1.6"/>
      <animate attributeName="opacity" begin="indefinite" dur="4.2s" values=".62;.15;.8;.62"/>
    </g>
  </svg>;
}
