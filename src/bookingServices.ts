export const baseBookingServices = [
  ["photography", "Photography", "फोटोग्राफी"],
  ["videography", "Videography", "वीडियोग्राफी"],
  ["photo-editing", "Photo editing", "फोटो एडिटिंग"],
  ["video-editing", "Video editing", "वीडियो एडिटिंग"],
] as const;

export const specificBookingServices = [
  ["wedding", "Wedding Photography", "शादी की फोटोग्राफी", "photography"],
  ["pre-wedding", "Pre-Wedding Photography", "प्री-वेडिंग फोटोग्राफी", "photography"],
  ["portrait", "Portrait Photography", "पोर्ट्रेट फोटोग्राफी", "photography"],
  ["events", "Event Photography", "इवेंट फोटोग्राफी", "photography"],
  ["product", "Product Photography", "प्रोडक्ट फोटोग्राफी", "photography"],
  ["fashion", "Fashion & Model Photography", "फैशन और मॉडल फोटोग्राफी", "photography"],
  ["commercial", "Commercial Photography", "कमर्शियल फोटोग्राफी", "photography"],
  ["wedding-films", "Cinematic Wedding Films", "सिनेमैटिक वेडिंग फिल्म्स", "videography"],
  ["event-video", "Event Videography", "इवेंट वीडियोग्राफी", "videography"],
  ["brand-films", "Brand & Promo Films", "ब्रांड और प्रोमो वीडियो", "videography"],
  ["reels", "Reels & Short Videos", "रील्स और शॉर्ट वीडियो", "videography"],
] as const;

export function findBookingService(slug: string) {
  const specific = specificBookingServices.find(([id]) => id === slug);
  if (specific) return { parent: specific[3], option: specific[0] };
  const base = baseBookingServices.find(([id]) => id === slug);
  return base ? { parent: base[0], option: null } : null;
}
