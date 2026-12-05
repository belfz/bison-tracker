import type { Entry, Sighting } from "./types"

export const DAY_MS = 24 * 60 * 60 * 1000
export type TrailDays = 0 | 7 | 14

export interface TrailSquare {
  sighting: Sighting
  lastSeenAt: string
  ageFraction: number
}

function squareKey(s: Sighting): string {
  return `${s.bbox_min_lat},${s.bbox_min_lon},${s.bbox_max_lat},${s.bbox_max_lon}`
}

// History is newest first, so the first occurrence of a square sets its age.
export function buildTrail(
  selected: Entry,
  history: readonly Entry[],
  durationMs: number,
): TrailSquare[] {
  const selectedAt = Date.parse(selected.snapshot.fetched_at)
  const seen = new Set(selected.sightings.map(squareKey))
  const trail: TrailSquare[] = []

  for (const entry of history) {
    const lastSeenAt = entry.snapshot.fetched_at
    const age = selectedAt - Date.parse(lastSeenAt)
    if (age <= 0) continue
    if (age > durationMs) break

    for (const sighting of entry.sightings) {
      const key = squareKey(sighting)
      if (seen.has(key)) continue
      seen.add(key)
      trail.push({ sighting, lastSeenAt, ageFraction: age / durationMs })
    }
  }

  // Draw the faintest squares first, behind more recent ones.
  return trail.reverse()
}
