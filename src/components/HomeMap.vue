<script setup lang="ts">
import 'leaflet/dist/leaflet.css';
import * as L from 'leaflet';
import { computed, inject, onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { ui } from '@/configuration';
import { addOsmTiles, configuredBounds, OSM_ATTRIBUTION } from '@/lib/base-map';
import { geohashPrecision } from '@/lib/geohash';
import { drawGeohashGrid } from '@/lib/geohash-layer';
import type { ApiService } from '@/services/api';

const { t } = useI18n();

const api = inject<ApiService>('api');
if (!api) {
  throw new Error('API instance not provided');
}

const caption = computed(() => ui.home?.map?.caption ?? t('common.exploreMap'));

const mapElement = useTemplateRef<HTMLElement>('map');
let leafletMap: L.Map | undefined;

onMounted(async () => {
  if (!mapElement.value) {
    return;
  }

  // The wrapping link handles all input.
  leafletMap = L.map(mapElement.value, {
    zoomControl: false,
    attributionControl: false,
    keyboard: false,
    dragging: false,
    touchZoom: false,
    doubleClickZoom: false,
    scrollWheelZoom: false,
    boxZoom: false,
  });
  addOsmTiles(leafletMap);
  leafletMap.fitBounds(configuredBounds());
  const layer = L.featureGroup().addTo(leafletMap);

  // Sized for the fitted zoom, as the map search does. Without clusters the preview still works as a link.
  const results = await api
    .search({
      query: '',
      limit: 0,
      boundingBox: ui.mapConfig.boundingBox,
      geohashPrecision: geohashPrecision(leafletMap.getZoom()),
    })
    .catch(() => undefined);
  if (leafletMap && results && !('error' in results)) {
    drawGeohashGrid(leafletMap, layer, results.geohashGrid, { interactive: false });
  }
});

onBeforeUnmount(() => {
  leafletMap?.remove();
  leafletMap = undefined;
});
</script>

<template>
  <section class="home-map">
    <router-link to="/map" class="block cursor-pointer">
      <div ref="map" class="isolate h-[250px] md:h-[400px] w-full pointer-events-none" aria-hidden="true"></div>
      <p class="text-center text-lg pt-3">{{ caption }}</p>
    </router-link>
    <p class="oni-map-attribution text-center text-xs text-gray-500 pb-3" v-html="OSM_ATTRIBUTION"></p>
  </section>
</template>

<style scoped>
.oni-map-attribution {
  color: var(--oni-map-attribution, var(--color-gray-500));
}
</style>
