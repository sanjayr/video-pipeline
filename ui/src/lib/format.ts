export function fileSize(bytes: number): string {
  if (bytes > 1073741824) return (bytes / 1073741824).toFixed(1) + " GB"
  return (bytes / 1048576).toFixed(bytes < 10485760 ? 2 : 0) + " MB"
}

export function duration(seconds: number | null | undefined): string {
  if (seconds == null) return ""
  return Math.floor(seconds / 60) + ":" + String(Math.round(seconds % 60)).padStart(2, "0")
}

export function shape(format: string): string {
  return format.replace("x", ":")
}

/** A finished file's version in words: "" for the full-size file, "WhatsApp", or a size such as "720p". */
export function variantName(variant: string | undefined): string {
  return !variant ? "" : variant === "whatsapp" ? "WhatsApp" : variant
}

export const FORMAT_INFO: Record<string, { name: string; use: string; ratio: number }> = {
  "16x9": { name: "Widescreen", use: "YouTube, LinkedIn, websites", ratio: 16 / 9 },
  "9x16": { name: "Vertical", use: "Shorts, Reels, Stories", ratio: 9 / 16 },
  "4x5": { name: "Portrait", use: "Instagram and LinkedIn feed", ratio: 4 / 5 },
  "1x1": { name: "Square", use: "Square feed posts", ratio: 1 },
}

export function day(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10)
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
}
