<script lang="ts">
  import { onMount } from "svelte"
  import L from "leaflet"
  import "leaflet/dist/leaflet.css"
  import "leaflet.heat"
  import { formatDate } from "../format"
  import type { Sighting, HeatmapPoint, ViewMode } from "../types"
  import type { TrailSquare } from "../trail"

  let {
    sightings,
    trailSquares,
    heatmapPoints,
    mode,
  }: {
    sightings: Sighting[]
    trailSquares: TrailSquare[]
    heatmapPoints: HeatmapPoint[]
    mode: ViewMode
  } = $props()

  let mapEl: HTMLDivElement
  let map = $state.raw<L.Map>()
  let rectangleLayer = $state.raw<L.LayerGroup>()
  let trailLayer = $state.raw<L.LayerGroup>()
  let heatLayer: L.Layer | null = null

  onMount(() => {
    map = L.map(mapEl).setView([52.8, 16.5], 8)

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(map)

    const trailPane = map.createPane("trail")
    // Keep current squares above the trail, including where their click targets overlap.
    trailPane.style.zIndex = "399"
    trailLayer = L.layerGroup().addTo(map)
    rectangleLayer = L.layerGroup().addTo(map)

    const mountedMap = map
    return () => mountedMap.remove()
  })

  function boundsFor(s: Sighting): L.LatLngBoundsExpression {
    return [
      [s.bbox_min_lat, s.bbox_min_lon],
      [s.bbox_max_lat, s.bbox_max_lon],
    ]
  }

  $effect(() => {
    if (!trailLayer) return
    trailLayer.clearLayers()
    if (mode !== "snapshots") return

    for (const { sighting, lastSeenAt, ageFraction } of trailSquares) {
      const recency = 1 - ageFraction
      const rect = L.rectangle(boundsFor(sighting), {
        pane: "trail",
        color: "#2d6a4f",
        weight: 1.5,
        opacity: 0.16 + 0.52 * recency,
        fillColor: "#52b788",
        fillOpacity: 0.05 + 0.24 * recency,
      })
      rect.bindPopup(`<strong>Last seen</strong><br>${formatDate(lastSeenAt)}`)
      trailLayer.addLayer(rect)
    }
  })

  $effect(() => {
    if (!rectangleLayer || !map) return

    rectangleLayer.clearLayers()

    if (mode !== "snapshots") {
      return
    }

    for (const s of sightings) {
      const rect = L.rectangle(boundsFor(s), {
        color: "#2d6a4f",
        weight: 2,
        fillColor: "#52b788",
        fillOpacity: 0.45,
      })

      const sexLabel = s.sex === "f" ? "F" : s.sex === "m" ? "M" : s.sex
      rect.bindPopup(
        `<strong>${s.num_individuals} individual${s.num_individuals !== 1 ? "s" : ""}</strong><br>(${sexLabel})`,
      )

      rectangleLayer.addLayer(rect)
    }
  })

  $effect(() => {
    if (!map) return

    if (heatLayer) {
      map.removeLayer(heatLayer)
      heatLayer = null
    }

    if (mode !== "heatmap" || heatmapPoints.length === 0) {
      return
    }

    const maxFreq = Math.max(...heatmapPoints.map((p) => p.frequency))
    const points: [number, number, number][] = heatmapPoints.map((p) => [
      p.lat,
      p.lon,
      p.frequency / maxFreq,
    ])

    heatLayer = (L as any).heatLayer(points, {
      radius: 30,
      blur: 25,
      maxZoom: 10,
      max: 1,
      minOpacity: 0.3,
      gradient: {
        0.2: "#ffffb2",
        0.4: "#fecc5c",
        0.6: "#fd8d3c",
        0.8: "#f03b20",
        1.0: "#bd0026",
      },
    })
    heatLayer!.addTo(map)
  })
</script>

<div class="map" bind:this={mapEl}></div>

<style>
  .map {
    width: 100%;
    height: 100vh;
  }
</style>
