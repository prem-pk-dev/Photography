import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { reels } from "../src/reels.ts";

const pages = readFileSync("src/Pages.tsx", "utf8");
const portfolio = pages.slice(pages.indexOf("function PortfolioPageContent"), pages.indexOf("export default function Pages"));

test("portfolio page localizes headings, category names and demo labels", () => {
  assert.match(portfolio, /title={language === "hi" \? "पोर्टफोलियो" : "Portfolio"}/);
  assert.match(portfolio, /item\.title\[language\]/);
  assert.match(portfolio, /item\.imageAlt\[language\]/);
  assert.match(portfolio, /groupLabels\[item\.group\]/);
  assert.match(portfolio, /"डेमो" : "DEMO"/);
});

test("published portfolio content uses Hindi fields and localized media actions", () => {
  assert.match(portfolio, /project\.title_hi/);
  assert.match(portfolio, /project\.description_hi/);
  assert.match(portfolio, /item\.alt_hi/);
  assert.match(portfolio, /"वीडियो देखें" : "Watch video"/);
  assert.match(portfolio, /"सभी प्रोजेक्ट" : "All projects"/);
  assert.match(portfolio, /"नमूना गैलरी" : "Sample gallery"/);
  assert.match(portfolio, /project\.category\.en === selected\.title\.en/);
  assert.match(portfolio, /href={portfolioCategoryPath\(item\.id, language\)}/);
});

test("wedding demo gallery uses registered public media and remains clearly labelled as demo", () => {
  const data = readFileSync("src/data.ts", "utf8");
  const weddingAssets = [
    "wedding-garden-portrait.webp",
    "wedding-chapel-ceremony.webp",
    "wedding-reception-laughter.webp",
    "wedding-rings-bouquet.webp",
    "wedding-sunset-kiss.webp"
  ];
  for (const asset of weddingAssets) {
    assert.ok(data.includes(`https://media-assets-4sb.pages.dev/images/photography/wedding/${asset}`), `missing registered wedding asset: ${asset}`);
  }
  assert.match(portfolio, /"डेमो" : "DEMO"/);
  assert.match(data, /sample demo image/);
});


test("owner contact details are actionable and consistent across contact channels", () => {
  const contact = pages.slice(pages.indexOf("function ContactContentPage"), pages.indexOf("export default function Pages"));
  assert.match(contact, /href="tel:\+918949800427"/);
  assert.match(contact, /href="https:\/\/wa\.me\/918949800427"/);
  assert.match(contact, /href="mailto:prem92006@gmail\.com"/);
  assert.match(contact, /https:\/\/wa\.me\/918949800427\?text=/);
  assert.doesNotMatch(contact, /details are temporary|ये विवरण अस्थायी हैं/);
});

test("about fallback is a factual bilingual Golden Films studio biography", () => {
  const about = pages.slice(pages.indexOf("function AboutContentPage"), pages.indexOf("function ServicesContentPage"));
  assert.match(about, /Golden Films is a visual storytelling studio/);
  assert.match(about, /Golden Films एक विज़ुअल स्टोरीटेलिंग स्टूडियो है/);
  assert.match(about, /not verified client work/);
});

test("showreel uses the four owner-selected CDN files and real WebP poster frames", () => {
  const base = "https://media-assets-4sb.pages.dev/videos/photography/photography-";
  assert.deepEqual(reels.map(reel => reel.url), [
    base + "cinematic-showcase.mp4", base + "visual-story.mp4",
    base + "gemini-motion-01.mp4", base + "gemini-motion-02.mp4"
  ]);
  assert.equal(new Set(reels.map(reel => reel.poster)).size, 4);
  assert.equal(reels.filter(reel => reel.ai).length, 3);
  for (const reel of reels) {
    const poster = readFileSync("public" + reel.poster);
    assert.equal(poster.subarray(8, 12).toString(), "WEBP");
    assert.ok(poster.length < 50_000);
    assert.ok(reel.title.en && reel.title.hi);
  }
});

test("homepage and showreel share the player; visitors load videos on demand", () => {
  const showreel = pages.slice(pages.indexOf("function ShowreelContentPage"), pages.indexOf("function ContactContentPage"));
  const app = readFileSync("src/App.tsx", "utf8");
  const player = readFileSync("src/Showreel.tsx", "utf8");
  assert.match(showreel, /<Showreel language={language}/);
  assert.match(app, /<Showreel language={language} featureOnly/);
  assert.match(player, /controls preload="none" playsInline/);
  assert.match(player, /AI-generated sample/);
  assert.doesNotMatch(player, /autoplay/i);
});
