const base = "https://media-assets-4sb.pages.dev/videos/photography/";

export const reels = [
  { id: "cinematic-showcase", title: { en: "Cinematic photography showcase", hi: "सिनेमैटिक फोटोग्राफी शोकेस" }, ai: true },
  { id: "visual-story", title: { en: "Visual story", hi: "दृश्यों की कहानी" }, ai: false },
  { id: "gemini-motion-01", title: { en: "Gemini motion 01", hi: "जेमिनी मोशन 01" }, ai: true },
  { id: "gemini-motion-02", title: { en: "Gemini motion 02", hi: "जेमिनी मोशन 02" }, ai: true }
].map(reel => ({
  ...reel,
  url: base + "photography-" + reel.id + ".mp4",
  poster: "/reels/" + reel.id + ".webp"
}));
