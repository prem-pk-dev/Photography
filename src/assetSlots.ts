import {categories, projects} from "./data.ts";
import {reels} from "./reels.ts";

export const bookingStudioLogo = "/brand/golden-films-studio-lockup.webp";

export const defaultBrandLogo = "/brand/golden-films-camera.webp";

export const defaultBrandFavicon = "/favicon.ico";

export const homeAboutPhoto = "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=1100&q=82";
export const homeAboutAlt = {en: "Photographer at work — demo image", hi:"काम करते फोटोग्राफर — डेमो इमेज"};

export type AssetReplacement = {url:string; altEn:string; altHi:string};
export type AssetMap = Partial<Record<string,AssetReplacement>>;
export type AssetSlot = {id:string; label:string; fallback:string; group:string; path:string};

export const assetSlots: AssetSlot[] = [
  ...categories.map(c => ({id:"category-"+c.id, label:c.title.en, fallback:c.image, group:"Portfolio category tiles", path:"/portfolio/"})),
  ...projects.map(p => ({id:"sample-"+p.id, label:p.title.en, fallback:p.image, group:"Sample gallery cards", path:"/portfolio/#portfolio-projects"})),
  ...reels.map((r,i) => ({id:"reel-poster-"+(i+1), label:r.title.en, fallback:r.poster, group:"Showreel thumbnails", path:"/showreel/#reels-heading"})),
  {id:"home-about-photo",label:"Homepage studio strip",fallback:homeAboutPhoto,group:"Studio photography",path:"/#about"},
  {id:"about-portrait",label:"About page default photo",fallback:categories[7].image,group:"Studio photography",path:"/about/"},
  {id:"brand-logo",label:"Header and footer logo mark",fallback:defaultBrandLogo,group:"Brand",path:"/"},
  {id:"booking-studio-logo",label:"Booking title logo",fallback:bookingStudioLogo,group:"Brand",path:"/book/"},
  {id:"brand-favicon",label:"Browser tab icon",fallback:defaultBrandFavicon,group:"Brand",path:"/"},
];

export function assetPhoto(assets:AssetMap | null,id:string, fallback:string, alt:string, language:"en"|"hi") {
  if (!assets) return {src:undefined,alt:""};
  const replacement=assets[id];
  return {src:replacement?.url || fallback, alt:replacement?.url ? (language === "hi" ? replacement.altHi || replacement.altEn : replacement.altEn || replacement.altHi) : alt};
}
