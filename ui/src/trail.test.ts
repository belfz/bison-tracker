import { describe, expect, it } from "vitest"
import { buildTrail, DAY_MS } from "./trail"
import type { Entry, Sighting } from "./types"

const WEEK_MS = 7 * DAY_MS
const selectedAt = Date.parse("2026-03-15T12:00:00Z")

function square(lon: number): Sighting {
  return {
    id: null,
    snapshot_id: null,
    centroid_lat: 52.5,
    centroid_lon: lon + 0.05,
    bbox_min_lat: 52.45,
    bbox_min_lon: lon,
    bbox_max_lat: 52.55,
    bbox_max_lon: lon + 0.1,
    num_individuals: 1,
    sex: "f",
  }
}

function snapshot(daysAgo: number, ...sightings: Sighting[]): Entry {
  return {
    snapshot: {
      id: null,
      fetched_at: new Date(selectedAt - daysAgo * DAY_MS).toISOString(),
      feature_count: sightings.length,
      raw_hash: null,
    },
    sightings,
  }
}

describe("buildTrail", () => {
  it("includes only the seven days before the selected snapshot, oldest first", () => {
    const newest = square(16)
    const weekOld = square(17)
    expect(
      buildTrail(
        snapshot(0),
        [
          snapshot(-1, square(19)),
          snapshot(0, square(18)),
          snapshot(1, newest),
          snapshot(7, weekOld),
          snapshot(7.01, square(15)),
        ],
        WEEK_MS,
      ),
    ).toEqual([
      { sighting: weekOld, lastSeenAt: "2026-03-08T12:00:00.000Z", ageFraction: 1 },
      { sighting: newest, lastSeenAt: "2026-03-14T12:00:00.000Z", ageFraction: 1 / 7 },
    ])
  })

  it("extends the window and scales the fade for a 14-day trail", () => {
    const weekOld = square(16)
    const twoWeeksOld = square(17)
    const history = [snapshot(7, weekOld), snapshot(14, twoWeeksOld), snapshot(14.01, square(18))]
    expect(buildTrail(snapshot(0), history, 14 * DAY_MS)).toEqual([
      { sighting: twoWeeksOld, lastSeenAt: "2026-03-01T12:00:00.000Z", ageFraction: 1 },
      { sighting: weekOld, lastSeenAt: "2026-03-08T12:00:00.000Z", ageFraction: 0.5 },
    ])
  })

  it("ages squares by their last appearance, ignoring any still in the selected snapshot", () => {
    const current = square(16)
    const previous = square(17)
    expect(
      buildTrail(
        snapshot(0, current),
        [
          snapshot(2, previous),
          snapshot(3, { ...current, num_individuals: 2 }),
          snapshot(4, { ...previous, id: 1, num_individuals: 3 }),
        ],
        WEEK_MS,
      ),
    ).toEqual([{ sighting: previous, lastSeenAt: "2026-03-13T12:00:00.000Z", ageFraction: 2 / 7 }])
  })

  it("moves the window with the selected snapshot", () => {
    const previous = square(16)
    const history = [snapshot(1, square(17)), snapshot(10, previous)]
    expect(buildTrail(snapshot(4), history, WEEK_MS)).toEqual([
      { sighting: previous, lastSeenAt: "2026-03-05T12:00:00.000Z", ageFraction: 6 / 7 },
    ])
  })
})
