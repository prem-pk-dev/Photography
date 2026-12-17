import type { Language } from "./data";

export const bookingPath = "/book/";
export const studioTimeZone = "Asia/Kolkata";

export function studioDate(offsetDays = 0, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: studioTimeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(now.getTime() + offsetDays * 86_400_000));
  return ["year", "month", "day"].map(key => parts.find(p => p.type === key)?.value).join("-");
}

export function slotDateLabel(date: string, language: Language): string {
  return new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  }).format(new Date(date + "T00:00:00Z"));
}

export function bookingRangeLabel(start: string, end: string, language: Language): string {
  const first = slotDateLabel(start, language);
  return start === end ? first : `${first} – ${slotDateLabel(end, language)}`;
}

function bookingClockLabel(time: string, language: Language): string {
  const formatter = new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC",
  });
  return formatter.format(new Date("2000-01-01T" + time + ":00Z"));
}

export function slotTimeLabel(start: string, end: string, language: Language): string {
  return `${bookingClockLabel(start, language)} – ${bookingClockLabel(end, language)} IST`;
}

export function bookingDateTimeRangeLabel(startDate: string, startTime: string, endDate: string, endTime: string, language: Language): string {
  const first = slotDateLabel(startDate, language);
  if (startDate === endDate) return `${first} · ${slotTimeLabel(startTime, endTime, language)}`;
  return `${first} · ${bookingClockLabel(startTime, language)} – ${slotDateLabel(endDate, language)} · ${bookingClockLabel(endTime, language)} IST`;
}

export const bookingStatus: Record<string, [string,string]> = {
  pending: ["Pending","पुष्टि बाकी"],
  confirmed: ["Confirmed","पुष्टि हो गई"],
  rejected: ["Declined","स्वीकार नहीं हुई"],
  cancelled: ["Cancelled","रद्द"],
  completed: ["Completed","पूरी हुई"],
};
