<script lang="ts">
  import { onMount } from "svelte"
  import type { Entry, HeatmapPoint, ViewMode } from "./types"
  import { fetchBatch, fetchLive, fetchHeatmap } from "./api"
  import { buildTrail, DAY_MS, type TrailDays } from "./trail"
  import BisonMap from "./components/BisonMap.svelte"
  import Controls from "./components/Controls.svelte"
  import Toolbar from "./components/Toolbar.svelte"
  import LoadingOverlay from "./components/LoadingOverlay.svelte"

  const PREFETCH_THRESHOLD = 5

  let entries: Entry[] = $state.raw([])
  let currentIndex = $state(0)
  let allLoaded = $state(false)
  let pendingBatch: Promise<void> | null = null
  let fetching = $state(false)
  let historyError = $state(false)
  let loadingMessage: string | null = $state("Loading snapshots...")
  let trailDays = $state<TrailDays>(7)

  let mode: ViewMode = $state("snapshots")
  let heatmapPoints: HeatmapPoint[] = $state([])
  let heatmapLoaded = $state(false)

  let currentEntry = $derived(entries[currentIndex])
  let canGoPrev = $derived(currentIndex < entries.length - 1 || !allLoaded)
  let canGoNext = $derived(currentIndex > 0)

  let trailDurationMs = $derived(trailDays * DAY_MS)
  let trailSquares = $derived(
    mode === "snapshots" && trailDurationMs && currentEntry
      ? buildTrail(currentEntry, entries.slice(currentIndex + 1), trailDurationMs)
      : [],
  )
  let needsTrailHistory = $derived(
    !allLoaded &&
      trailDurationMs > 0 &&
      currentEntry &&
      Date.parse(entries[entries.length - 1].snapshot.fetched_at) >=
        Date.parse(currentEntry.snapshot.fetched_at) - trailDurationMs,
  )
  let trailStatus = $derived(needsTrailHistory ? (historyError ? "error" : "loading") : "ready")

  function loadBatch(): Promise<void> {
    if (pendingBatch) return pendingBatch
    if (allLoaded) return Promise.resolve()
    const beforeId = entries.at(-1)?.snapshot.id ?? undefined
    fetching = true
    historyError = false
    pendingBatch = fetchBatch(beforeId)
      .then((result) => {
        entries = [...entries, ...result.entries]
        allLoaded = result.allLoaded
      })
      .catch(() => {
        historyError = true
      })
      .finally(() => {
        pendingBatch = null
        fetching = false
      })
    return pendingBatch
  }

  $effect(() => {
    if (
      !currentEntry ||
      loadingMessage ||
      mode !== "snapshots" ||
      fetching ||
      allLoaded ||
      historyError
    ) {
      return
    }
    const remaining = entries.length - 1 - currentIndex
    if (remaining < PREFETCH_THRESHOLD || needsTrailHistory) {
      void loadBatch()
    }
  })

  async function goPrev() {
    const index = currentIndex
    if (index === entries.length - 1 && !allLoaded) {
      await loadBatch()
      if (currentIndex !== index || mode !== "snapshots") return
    }
    if (index + 1 < entries.length) currentIndex++
  }

  function goNext() {
    if (currentIndex > 0) currentIndex--
  }

  function handleKeydown(e: KeyboardEvent) {
    if (
      mode !== "snapshots" ||
      (e.target instanceof HTMLInputElement && e.target.type === "radio")
    ) {
      return
    }
    if (e.key === "ArrowLeft") goPrev()
    if (e.key === "ArrowRight") goNext()
  }

  async function handleModeChange(newMode: ViewMode) {
    mode = newMode
    if (newMode === "heatmap" && !heatmapLoaded) {
      try {
        heatmapPoints = await fetchHeatmap()
        heatmapLoaded = true
      } catch {
        heatmapPoints = []
      }
    }
  }

  onMount(async () => {
    try {
      const [liveRes] = await Promise.allSettled([fetchLive(), loadBatch()])

      if (liveRes.status === "fulfilled") {
        entries = [liveRes.value, ...entries]
      }

      if (entries.length === 0) {
        loadingMessage = "No data available yet."
        return
      }

      loadingMessage = null
      currentIndex = 0
    } catch (err) {
      loadingMessage = `Error: ${(err as Error).message}`
    }
  })
</script>

<svelte:window onkeydown={handleKeydown} />

<BisonMap sightings={currentEntry?.sightings ?? []} {trailSquares} {heatmapPoints} {mode} />

{#if loadingMessage}
  <LoadingOverlay message={loadingMessage} />
{:else}
  <Toolbar
    {mode}
    {trailDays}
    {trailStatus}
    hasTrailSquares={trailSquares.length > 0}
    onModeChange={handleModeChange}
    onTrailChange={(days) => (trailDays = days)}
    onTrailRetry={loadBatch}
  />
  {#if mode === "snapshots" && currentEntry}
    <Controls
      entry={currentEntry}
      {canGoPrev}
      {canGoNext}
      onPrev={goPrev}
      onNext={goNext}
      onNow={() => (currentIndex = 0)}
    />
  {/if}
{/if}

<style>
  :global(*) {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }
  :global(body) {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
</style>
