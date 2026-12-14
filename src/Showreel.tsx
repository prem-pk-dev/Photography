import {usePendingSiteAssets} from "./SiteAssets";
import { useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { reels } from "./reels";
import type { Language } from "./data";

function ReelCard({ reel, language, pauseOthers }: {
  reel: Omit<(typeof reels)[number], "poster"> & { poster?: string };
  language: Language;
  pauseOthers: (video: HTMLVideoElement) => void;
}) {
  const [failed, setFailed] = useState(false);
  const hi = language === "hi";
  const badge = reel.ai ? (hi ? "AI से बना नमूना" : "AI-generated sample") : (hi ? "स्टूडियो रील" : "Studio reel");
  return <article className="reel-card">
    <div className="reel-screen">
      <video controls preload="none" playsInline poster={reel.poster} src={reel.url}
        aria-label={reel.title[language]} onPlay={e => pauseOthers(e.currentTarget)}
        onError={() => setFailed(true)} onPlaying={() => setFailed(false)}>
        {hi ? "आपका ब्राउज़र वीडियो नहीं चला सकता।" : "Your browser does not support video playback."}
      </video>
    </div>
    <div className="reel-caption">
      <div><span className="reel-badge">{badge}</span><h3>{reel.title[language]}</h3></div>
      <a className="text-link reel-direct" href={reel.url} target="_blank" rel="noopener noreferrer"
        aria-label={(hi ? "नए टैब में खोलें: " : "Open in a new tab: ") + reel.title[language]}>
        {hi ? "वीडियो खोलें" : "Open video"} <ArrowUpRight size={15} aria-hidden="true" />
      </a>
    </div>
    {failed && <p className="reel-error" role="status">{hi ? "प्लेयर में वीडियो नहीं चला। ऊपर दिए लिंक से खोलें।" : "The player couldn’t load this clip. Try opening the video directly."}</p>}
  </article>;
}

export function Showreel({ language, featureOnly = false, content = {} }: { language: Language; featureOnly?: boolean; content?: Record<string, string> }) {
  const grid = useRef<HTMLDivElement>(null);
  const assets=usePendingSiteAssets();
  const pauseOthers = (current: HTMLVideoElement) => grid.current?.querySelectorAll("video").forEach(video => {
    if (video !== current && !video.paused) video.pause();
  });
  return <div className={featureOnly ? "reels-grid reels-feature" : "reels-grid"} ref={grid}>
    {(featureOnly ? reels.slice(0, 1) : reels).map((reel, index) => {
      const key = "reel" + (index + 1);
      const url = content[key + "Url"] || reel.url;
      const known = reels.find(candidate => candidate.url === url);
      const next = { ...reel, url, poster: assets ? assets["reel-poster-"+(index+1)]?.url || known?.poster : undefined, ai: known?.ai ?? false,
        title: { en: content[key + "TitleEn"] || known?.title.en || "Studio reel " + (index + 1),
          hi: content[key + "TitleHi"] || known?.title.hi || "स्टूडियो रील " + (index + 1) } };
      return <ReelCard key={reel.id + url + (next.poster || "")} reel={next} language={language} pauseOthers={pauseOthers} />;
    })}
  </div>;
}
