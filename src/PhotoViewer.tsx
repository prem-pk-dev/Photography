import {createContext, useContext, useEffect, useRef, useState, type ReactNode} from "react";
import {Maximize2, X} from "lucide-react";
import "./photo-viewer.css";

type Photo = {src: string; alt: string};
const OpenPhoto = createContext<(photo: Photo, trigger: HTMLButtonElement) => void>(() => undefined);

export function PhotoViewer({children, hindi}: {children: ReactNode; hindi: boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [photo, setPhoto] = useState<Photo>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (photo && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [photo]);
  const close = () => dialog.current?.close();
  return <OpenPhoto.Provider value={(next, trigger) => {
    opener.current = trigger;
    setFailed(false);
    setPhoto(next);
  }}>
    {children}
    <dialog ref={dialog} className="photo-dialog" aria-label={hindi ? "बड़ी तस्वीर" : "Enlarged photo"} onClose={() => {
      setPhoto(undefined);
      opener.current?.focus({preventScroll:true});
    }} onClick={event => {
      if (event.target !== event.currentTarget) return;
      const r = event.currentTarget.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close();
    }}>
      <button className="photo-close" type="button" aria-label={hindi ? "तस्वीर बंद करें" : "Close photo"} onClick={close}><X size={22} aria-hidden="true"/></button>
      {photo && (failed ? <p role="status">{hindi ? "यह तस्वीर लोड नहीं हो पाई।" : "This photo could not be loaded."}</p> :
        <img src={photo.src} alt={photo.alt} onError={() => setFailed(true)}/>)}
    </dialog>
  </OpenPhoto.Provider>;
}

export function PhotoTrigger({language, linked = false}: {language: "en" | "hi"; linked?: boolean}) {
  const open = useContext(OpenPhoto);
  return <button type="button" className={"photo-trigger" + (linked ? " photo-trigger-linked" : "")}
    aria-haspopup="dialog" aria-label={language === "hi" ? "तस्वीर बड़ी करके देखें" : "View larger photo"}
    onClick={event => {
      const image = event.currentTarget.closest("[data-photo-frame]")?.querySelector("img");
      if (image?.src) open({src: image.currentSrc || image.src, alt: image.alt}, event.currentTarget);
    }}><span className="photo-trigger-icon"><Maximize2 size={17} aria-hidden="true"/></span></button>;
}
