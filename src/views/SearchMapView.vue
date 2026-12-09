<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted, watch } from 'vue';

import 'leaflet/dist/leaflet.css';
import * as L from 'leaflet';
import 'leaflet.path.drag';
import 'leaflet-editable';

import 'leaflet-gesture-handling/dist/leaflet-gesture-handling.css';

import Geohash from 'latlon-geohash';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { toRequestFilters, windowedLimit } from '@/capabilities';
import SearchLayout from '@/components/SearchLayout.vue';
import { useSearch } from '@/composables/search';
import { addOsmTiles, configuredBounds } from '@/lib/base-map';
import { drawGeohashGrid } from '@/lib/geohash-layer';
import { escapeHtml, getBasePathUrl, getEntityTypeLabel, getEntityUrl } from '@/lib/tools';
import type { ApiService, EntityType, SearchParams } from '@/services/api';
import { useCapabilitiesStore } from '@/stores/capabilities';

const {
  advancedSearchEnabled,
  searchInput,
  advancedSearchLines,
  sortOptions,
  facets,
  loadingFacets,
  geohashGrid,
  filters,
  entities,
  isLoading,
  totals,
  isMap,
  selectedSort,
  selectedOrder,
  pageSize,
  currentPage,
  errorDialogText,

  onInputChange,
  updateRoutes,
  updateFilter,
  loadFullFacet,
  filtersChanged,
  clearFilters,
  clearFilter,
  resetSearch,
  sortResults,
  orderResults,
  updatePages,
  updatePageSize,
  setSearchParams,
} = useSearch('map');

const api = inject<ApiService>('api');
if (!api) {
  throw new Error('API instance not provided');
}

const router = useRouter();
const { t } = useI18n();
const capabilitiesStore = useCapabilitiesStore();

L.Icon.Default.mergeOptions({
  iconRetinaUrl: new URL('@/assets/marker-circle-icon-2x.png', import.meta.url).href,
  iconUrl: new URL('@/assets/marker-circle-icon.png', import.meta.url).href,
  shadowUrl: new URL('@/assets/marker-circle-icon.png', import.meta.url).href,
});

const SearchControl = L.Control.extend({
  options: {
    position: 'bottomright',
  },
  onAdd: () => {
    const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control leaflet-control-bottomcenter');
    container.title = 'Reset Search';

    const button = L.DomUtil.create('a', '', container);
    button.innerHTML =
      '<div class="cursor-pointer">' +
      '<?xml version="1.0" encoding="utf-8"?>\n' +
      '\n' +
      '<!-- Uploaded to: SVG Repo, www.svgrepo.com, Generator: SVG Repo Mixer Tools -->\n' +
      '<svg width="30px" height="30px" viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg">\n' +
      '\n' +
      '<g fill="none" fill-rule="evenodd" stroke="#000000" stroke-linecap="round" stroke-linejoin="round" transform="matrix(0 1 1 0 2.5 2.5)">\n' +
      '\n' +
      '<path d="m3.98652376 1.07807068c-2.38377179 1.38514556-3.98652376 3.96636605-3.98652376 6.92192932 0 4.418278 3.581722 8 8 8s8-3.581722 8-8-3.581722-8-8-8"/>\n' +
      '\n' +
      '<path d="m4 1v4h-4" transform="matrix(1 0 0 -1 0 6)"/>\n' +
      '\n' +
      '</g>\n' +
      '\n' +
      '</svg>' +
      '</div>';

    button.className = 'leaflet-control-button-search';

    L.DomEvent.disableClickPropagation(button);
    L.DomEvent.on(button, 'click', () => {
      resetSearch();

      map.flyToBounds(configuredBounds());
    });

    return container;
  },
});

const geoHashLayer = L.featureGroup();
const tooltipLayers = L.layerGroup();
let map: L.Map;

const initMap = async () => {
  // leaflet-gesture-handling is UMD-only and accesses the global `L` directly.
  // We must set window.L before dynamically importing it so production builds work.
  window.L = L;
  const { GestureHandling } = await import('leaflet-gesture-handling');
  L.Map.addInitHook('addHandler', 'gestureHandling', GestureHandling);

  map = L.map('map', {
    // @ts-expect-error No types
    gestureHandling: true,
    minZoom: 3,
    maxZoom: 18,
  });

  addOsmTiles(map);

  L.control.scale().addTo(map);

  geoHashLayer.addTo(map);
  tooltipLayers.addTo(map);

  const control = new SearchControl();
  control.addTo(map);

  map.fitBounds(configuredBounds());
};

const searchGeoHash = async ({ geohash, pageSize }: { geohash: string; pageSize: number; currentPage: number }) => {
  const bounds = Geohash.bounds(geohash);
  const boundingBox = {
    topRight: { lat: bounds.ne.lat, lng: bounds.ne.lon },
    bottomLeft: { lat: bounds.sw.lat, lng: bounds.sw.lon },
  };

  setSearchParams({ boundingBox });

  const offset = (currentPage.value - 1) * pageSize;
  const params: SearchParams = {
    // FIXME: advanced search
    query: advancedSearchEnabled.value ? '' : searchInput.value.toString(),
    searchType: advancedSearchEnabled.value ? 'advanced' : 'basic',
    filters: toRequestFilters(filters.value, capabilitiesStore.dateFilters),
    limit: windowedLimit(offset, pageSize, capabilitiesStore.maxResultWindow),
    offset,
    sort: selectedSort.value,
    order: selectedOrder.value,
    boundingBox,
  };

  const results = await api.search(params);

  return results;
};

const getInnerHTMLTooltip = (entity: EntityType) => {
  const name = escapeHtml(entity.name || entity.id);
  const shortIdentifier = entity.identifiers?.shortIdentifier;
  const type = escapeHtml(`${t('entity.type')} ${getEntityTypeLabel(entity.entityType, t)}`);
  const route = getEntityUrl(entity);
  const href = escapeHtml(route);
  const clickableHref = escapeHtml(getBasePathUrl(route));

  let innerHTML = `
    <div>
      ${shortIdentifier ? `<p class="text-sm text-gray-500">${escapeHtml(shortIdentifier)}</p>` : ''}
      <h3 class="mb-2 mt-1 heading-item">
        <a href="${clickableHref}" data-route="${href}">${name}</a>
      </h3>
      <h4 class="text-sm text-gray-700">${type}</h4>
  `;

  if (entity.memberOf) {
    const memberOfRoute = `/collection?id=${encodeURIComponent(entity.memberOf.id)}`;
    const memberOfHref = escapeHtml(getBasePathUrl(memberOfRoute));

    innerHTML += `
      <div>
        <span class="font-normal text-gray-700">
           Member of:&nbsp;
           <span class="inline-flex flex-wrap">
             <a
               class="text-sm m-1 text-gray-700 underline"
               href="${memberOfHref}"
               data-route="${escapeHtml(memberOfRoute)}"
             >
               ${escapeHtml(entity.memberOf.name || entity.memberOf.id)}
             </a>
           </span>
        </span>
      </div>
    `;
  }

  innerHTML += `
        <p class="justify-self-end">
          <a href="${clickableHref}" data-route="${href}">See more</a>
        </p>
    </div>

    <hr class="divide-y divide-gray-500"/>
  `;

  return innerHTML;
};

const searchEvent = () => {
  const zoomLevel = map.getZoom();

  const bounds = map.getBounds();
  const ne = bounds.getNorthEast().wrap();
  const sw = bounds.getSouthWest().wrap();
  const boundingBox = {
    topRight: { lat: ne.lat, lng: ne.lng },
    bottomLeft: { lat: sw.lat, lng: sw.lng },
  };

  setSearchParams({ zoomLevel, boundingBox });

  updateRoutes();
};

const initControls = () => {
  map.on('zoomend', () => {
    tooltipLayers.clearLayers();
    searchEvent();
  });

  map.on('dragend', () => {
    tooltipLayers.clearLayers();
    searchEvent();
  });

  geoHashLayer.on('click', async (e) => {
    L.DomEvent.stopPropagation(e);
    L.DomEvent.preventDefault(e as unknown as Event);

    const data = e.propagatedFrom?.options.customData;
    if (!data) {
      return;
    }

    const zoom = map.getZoom();

    if (data.count > 10 && zoom <= 10) {
      //if there are more than X zoom in
      let nextZoom = 1;
      if (data.count >= 30) {
        nextZoom = 4;
      }
      if (data.count >= 10) {
        nextZoom = 2;
      }
      map.setView(e.latlng, zoom + nextZoom);

      return;
    }

    const results = await searchGeoHash({
      geohash: data.key,
      pageSize: data.count,
      currentPage: 1,
    });
    if ('error' in results) {
      console.error('Error searching geohash:', results.error);

      return;
    }

    const total = results.total;
    const tooltipView = document.createElement('div');
    const totalDiv = document.createElement('div');
    totalDiv.innerHTML = `<div class="m-2"><p>Total: ${total}</p></div>`;
    tooltipView.appendChild(totalDiv);

    const divider = document.createElement('div');
    divider.className = 'my-2';
    divider.innerHTML = '<hr class="divide-y divide-gray-500"/>';
    tooltipView.appendChild(divider);
    const hits = document.createElement('div');
    hits.id = 'tooltip_open';

    for (const entity of results.entities) {
      const newDiv = document.createElement('div');
      newDiv.innerHTML = getInnerHTMLTooltip(entity);
      hits.appendChild(newDiv);
    }
    tooltipView.appendChild(hits);

    const tooltip = new L.Popup({
      maxWidth: 400,
      maxHeight: 400,
    });

    tooltip.on('add', () => {
      const links = document.querySelectorAll('a[data-route]');
      links.forEach((link) => {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          const route = (e.currentTarget as HTMLElement).getAttribute('data-route');
          if (route) {
            router.push(route);
          }
        });
      });
    });

    tooltip.setContent(tooltipView.outerHTML);
    tooltip.setLatLng(e.latlng);
    tooltip.addTo(tooltipLayers);
  });
};

onMounted(async () => {
  await initMap();
  initControls();
  // Sync the search to the actual fitted view so the geohash precision matches
  // the displayed zoom on first load. Previously this happened as a side effect
  // of flyToBounds' animated zoomend firing after initControls.
  searchEvent();
});

onBeforeUnmount(() => map?.remove());

watch(geohashGrid, (grid) => drawGeohashGrid(map, geoHashLayer, grid));
</script>

<template>
  <SearchLayout :searchInput="searchInput" :filters="filters" :facets="facets" :loadingFacets="loadingFacets" :entities="entities" :sortOptions="sortOptions"
    :clearFilter="clearFilter" :onInputChange="onInputChange" :filtersChanged="filtersChanged"
    :updateRoutes="updateRoutes" :clearFilters=clearFilters :updateFilter="updateFilter" :loadFullFacet="loadFullFacet" :totals="totals"
    :resetSearch="resetSearch" :isMap="isMap" :isLoading="isLoading" :sortResults="sortResults"
    :selectedOrder="selectedOrder" :selectedSort="selectedSort" :orderResults="orderResults" :pageSize="pageSize"
    :errorDialogText="errorDialogText" :currentPage="currentPage" :updatePages="updatePages"
    :updatePageSize="updatePageSize" :setSearchParams="setSearchParams" :advancedSearchEnabled="advancedSearchEnabled"
    :advancedSearchLines="advancedSearchLines">
    <div id="map" class="flex-1 h-[calc(100vh-200px)]" v-once></div>
    <p class="text-sm">This map is not designed or suitable for Native Title research.</p>
  </SearchLayout>
</template>

<style>
.oni-tooltip-marker {
  width: 200px;
  white-space: normal;
}

.leaflet-tooltip .leaflet-zoom-animated .leaflet-tooltip-center {
  overflow: scroll;
}

.leaflet-tooltip .leaflet-zoom-animated .leaflet-tooltip-right {
  overflow: scroll;
}
</style>
