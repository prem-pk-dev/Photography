// Decorative, original line art. No image fetch or third-party assets.
export function ServiceMotif({ service }: { service: string }) {
  return <svg className="service-motif" viewBox="0 0 216 104" fill="none" aria-hidden="true" focusable="false">
    {service === "photography" ? <g>
      <path d="M18 29V13h22m136 0h22v16m0 45v16h-22m-136 0H18V74" opacity=".55"/>
      <circle cx="112" cy="51" r="39"/><circle cx="112" cy="51" r="32" opacity=".5"/>
      <path d="m107 19 22 27 12 1m2-11-13 31 5 9m4 0-34-3-8 10m1-1-12-32-12-3m6 14 13-31-4-7m0 6 35 1 7-7"/>
      <circle cx="112" cy="51" r="10" opacity=".55"/>
    </g> : service === "videography" ? <g>
      <path d="M5 18h205v68H5zM5 32h205M5 72h205M70 32v40m75-40v40" opacity=".6"/>
      <path d="M17 25h9m14 0h9m14 0h9m14 0h9m14 0h9m14 0h9m14 0h9m14 0h9m14 0h4M17 79h9m14 0h9m14 0h9m14 0h9m14 0h9m14 0h9m14 0h9m14 0h9m14 0h4" opacity=".7"/>
      <path d="m101 41 18 11-18 11z" fill="currentColor" stroke="none"/>
      <path d="m15 67 15-14 10 8 15-14 10 9m85 10 15-13 7 7 12-13 16 17" opacity=".4"/>
    </g> : service === "photo-editing" ? <g>
      <path d="M27 16h160v72H27zM27 34h160M27 52h160M27 70h160M67 16v72m40-72v72m40-72v72" opacity=".3"/>
      <path d="M27 78c46 0 47-10 80-27s38-31 80-31"/>
      <path d="m27 88 160-72" opacity=".45" strokeDasharray="3 4"/>
      <circle cx="69" cy="69" r="4" fill="currentColor"/><circle cx="107" cy="51" r="4" fill="currentColor"/><circle cx="149" cy="29" r="4" fill="currentColor"/>
    </g> : <g>
      <path d="M12 21h187M12 47h187M12 71h187M12 91h187m-181-74v9m27-9v9m27-9v9m27-9v9m27-9v9m27-9v9m27-9v9" opacity=".4"/>
      <path d="M22 33h46v9H22zm50 0h56v9H72zm60 0h49v9h-49zM36 55h55v9H36zm59 0h53v9H95zm57 0h43v9h-43z" opacity=".7"/>
      <path d="m21 81 9 1 6-4 6 7 7-9 7 5 7-3 7 4 7-5 7 6 7-2 7 2 7-6 7 6 7-3 7 3 7-4 7 3 7-7 7 9 7-3 7 2" opacity=".6"/>
      <path d="M111 12v80m-5-80h10l-5 6z" fill="currentColor"/>
    </g>}
  </svg>;
}
