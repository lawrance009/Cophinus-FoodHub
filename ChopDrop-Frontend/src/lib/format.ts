export function formatXaf(amount: number): string {
  return `${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0
  }).format(amount)} XAF`;
}

export function formatEta(minMinutes: number, maxMinutes: number): string {
  return `${minMinutes}-${maxMinutes} min`;
}

/** "Pharmacy" → "near Pharmacy"; leaves "Near the pharmacy" or "Opposite…" as the person typed it. */
export function formatLandmark(landmark: string): string {
  return /^(near|opposite|behind|beside|next to|across)\b/i.test(landmark.trim()) ? landmark.trim() : `near ${landmark.trim()}`;
}
