import type { Language } from "./data";

export const availabilityPath = "/contact/#enquiry";

export function localizedPath(path: string, language: Language): string {
  const fragmentStart = path.indexOf("#");
  const fragment = fragmentStart < 0 ? "" : path.slice(fragmentStart);
  const [pathname, query = ""] = (fragmentStart < 0 ? path : path.slice(0, fragmentStart)).split("?", 2);
  const params = new URLSearchParams(query);
  if (language === "hi") params.set("lang", "hi");
  else params.delete("lang");
  const search = params.toString();
  return pathname + (search ? "?" + search : "") + fragment;
}

export const categorySlugs: Readonly<Record<string, string>> = {
  wedding: "wedding-photography",
  "pre-wedding": "pre-wedding-photography",
  portrait: "portrait-personal-photography",
  fashion: "fashion-model-photography",
  events: "event-photography",
  product: "product-photography",
  commercial: "commercial-photography",
  "wedding-films": "cinematic-wedding-films",
  "event-video": "event-videography",
  "brand-films": "promotional-commercial-videos",
  "photo-editing": "photo-editing-retouching",
  "video-editing": "video-editing-color-grading",
  reels: "reels-short-form-videos",
  other: "other-projects",
};

export function categoryMatches(id: string, slug: string): boolean {
  return id === slug || (Object.hasOwn(categorySlugs, id) && categorySlugs[id] === slug);
}

export function portfolioCategoryPath(id: string, language: Language): string {
  return localizedPath("/portfolio/?category=" + encodeURIComponent(id) + "#portfolio-projects", language);
}
