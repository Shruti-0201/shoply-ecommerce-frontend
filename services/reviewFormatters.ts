// Varied, accessible color palettes for initials avatar
export const AVATAR_PALETTES = [
  { bg: "bg-violet-100", text: "text-violet-700" },
  { bg: "bg-blue-100", text: "text-blue-700" },
  { bg: "bg-emerald-100", text: "text-emerald-700" },
  { bg: "bg-amber-100", text: "text-amber-700" },
  { bg: "bg-rose-100", text: "text-rose-700" },
  { bg: "bg-indigo-100", text: "text-indigo-700" },
  { bg: "bg-teal-100", text: "text-teal-700" },
];

/**
 * Generate 1 or 2 uppercase initials from a customer's name.
 * If no name or whitespace only, falls back to "C" (Customer).
 */
export function getInitials(name?: string | null): string {
  if (!name || !name.trim()) return "C";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Return a deterministic avatar background and text color based on customer name.
 */
export function getAvatarColor(name?: string | null): { bg: string; text: string } {
  if (!name) return AVATAR_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash + name.charCodeAt(i)) % AVATAR_PALETTES.length;
  }
  return AVATAR_PALETTES[hash];
}

/**
 * Format ISO or date strings into user-friendly format e.g. "16 Nov 2026".
 * Handles missing or invalid dates gracefully, returning "Recent review".
 */
export function formatReviewDate(dateStr?: string | null): string {
  if (!dateStr) return "Recent review";
  try {
    const parsedDate = new Date(dateStr);
    if (isNaN(parsedDate.getTime())) {
      return "Recent review";
    }
    const day = parsedDate.getUTCDate();
    const month = parsedDate.toLocaleString("en-GB", {
      month: "short",
      timeZone: "UTC",
    });
    const year = parsedDate.getUTCFullYear();
    return `${day} ${month} ${year}`;
  } catch {
    return "Recent review";
  }
}
