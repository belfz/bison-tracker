<script lang="ts">
  import { onMount } from "svelte"
  import L from "leaflet"
  import type { ViewMode } from "../types"
  import type { TrailDays } from "../trail"

  const trailOptions = [7, 14, 0] as const

  let {
    mode,
    trailDays,
    trailStatus,
    hasTrailSquares,
    onModeChange,
    onTrailChange,
    onTrailRetry,
  }: {
    mode: ViewMode
    trailDays: TrailDays
    trailStatus: "loading" | "error" | "ready"
    hasTrailSquares: boolean
    onModeChange: (mode: ViewMode) => void
    onTrailChange: (days: TrailDays) => void
    onTrailRetry: () => void
  } = $props()

  let toolbarEl: HTMLDivElement

  onMount(() => {
    L.DomEvent.disableClickPropagation(toolbarEl)
    L.DomEvent.disableScrollPropagation(toolbarEl)
  })
</script>

<div class="toolbar" bind:this={toolbarEl}>
  <div class="modes">
    <button
      class:active={mode === "snapshots"}
      onclick={() => onModeChange("snapshots")}
      title="View snapshots"
    >
      Snapshots
    </button>
    <button
      class:active={mode === "heatmap"}
      onclick={() => onModeChange("heatmap")}
      title="View heatmap"
    >
      Heatmap
    </button>
  </div>
  {#if mode === "snapshots"}
    <div class="trail-controls">
      <fieldset>
        <legend>Trail length</legend>
        {#each trailOptions as days (days)}
          <label>
            <input
              type="radio"
              name="trail-days"
              value={days}
              checked={trailDays === days}
              onchange={() => onTrailChange(days)}
            />
            {days === 0 ? "Current only" : `${days}-day trail`}
          </label>
        {/each}
      </fieldset>
      {#if trailDays > 0}
        <div class="trail-status" role="status">
          {#if trailStatus === "loading"}
            Loading older sightings…
          {:else if trailStatus === "error"}
            Trail incomplete. <button class="retry" onclick={onTrailRetry}>Retry</button>
          {:else if hasTrailSquares}
            <span>Newer</span>
            <span class="swatch" aria-hidden="true"></span>
            <span class="swatch mid" aria-hidden="true"></span>
            <span class="swatch old" aria-hidden="true"></span>
            <span>Older</span>
          {:else}
            No other squares in this period
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .toolbar {
    position: absolute;
    top: 12px;
    right: 12px;
    z-index: 1000;
    background: white;
    border-radius: 8px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    padding: 4px;
    user-select: none;
    touch-action: manipulation;
  }

  .modes {
    display: flex;
    gap: 4px;
  }

  .modes button {
    background: transparent;
    color: #555;
    border: none;
    border-radius: 6px;
    padding: 8px 14px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition:
      background 0.15s,
      color 0.15s;
    -webkit-tap-highlight-color: transparent;
  }

  .modes button:hover {
    background: #f0f0f0;
  }

  .modes button.active {
    background: #2d6a4f;
    color: white;
  }

  .trail-controls {
    margin-top: 4px;
    padding: 2px 6px 6px;
    border-top: 1px solid #e8eee9;
    color: #33443a;
    font-size: 13px;
  }

  .trail-controls fieldset {
    border: 0;
    min-inline-size: 0;
  }

  .trail-controls legend {
    padding-top: 6px;
    color: #555;
    font-size: 11px;
    font-weight: 600;
  }

  .trail-controls label {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    cursor: pointer;
  }

  .trail-controls input {
    accent-color: #2d6a4f;
  }

  .trail-status {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 2px;
    font-size: 11px;
  }

  .swatch {
    width: 10px;
    height: 10px;
    border: 1px solid #2d6a4f;
    background: #b6dfcb;
    opacity: 0.68;
  }

  .swatch.mid {
    opacity: 0.42;
  }

  .swatch.old {
    opacity: 0.16;
  }

  .retry {
    border: 0;
    background: transparent;
    color: #2d6a4f;
    text-decoration: underline;
    font: inherit;
    cursor: pointer;
  }

  @media (max-width: 480px) {
    .modes button {
      padding: 10px 12px;
      font-size: 12px;
    }
  }
</style>
