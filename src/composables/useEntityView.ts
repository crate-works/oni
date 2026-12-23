import type { VueHeadClient } from '@unhead/vue';
import { onScopeDispose, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useHead, useRecordHead } from '@/composables/head';
import type { CollectionConfig, FileConfig, ObjectConfig } from '@/configuration';
import { first } from '@/lib/tools';
import type { EntityType, RoCrate } from '@/services/api';

export function useEntityView(config: CollectionConfig | ObjectConfig | FileConfig, head?: VueHeadClient) {
  const router = useRouter();
  const route = useRoute();

  const name = ref<string>('');
  const meta = ref<{ name: string; data: RoCrate[keyof RoCrate] }[]>([]);

  const populateName = (md: RoCrate, fallback?: string | string[]) => {
    const primaryName = first(md.name);
    const fallbackName = fallback ? first(fallback) : '';

    name.value = primaryName || fallbackName || '';
  };

  const isEmpty = (value: object | string | undefined): boolean => {
    if (value === null || value === undefined || value === '') {
      return true;
    }

    if (Array.isArray(value) && value.length === 0) {
      return true;
    }

    if (typeof value === 'object' && Object.keys(value).length === 0) {
      return true;
    }

    return false;
  };

  const extractPropertyFromIdentifier = (identifiers: { name: string[]; value: string[] }[], propertyName: string) => {
    const identifier = identifiers.find((id) => first(id.name) === propertyName);

    return first(identifier?.value);
  };

  const populateMeta = (md: RoCrate) => {
    meta.value = [];

    if (config.meta.mode === 'explicit') {
      // Explicit mode: only show specified fields in order
      for (const field of config.meta.show || []) {
        // Check if this is a property path (e.g., 'identifier.identifier')
        if (field.includes('.')) {
          const [fieldName, propertyName] = field.split('.') as [string, string];
          if (fieldName in md) {
            const fieldData = md[fieldName as keyof RoCrate];
            const data = extractPropertyFromIdentifier(
              fieldData as { name: string[]; value: string[] }[],
              propertyName,
            );
            if (!isEmpty(data)) {
              meta.value.push({ name: propertyName, data });
            }
          }
        } else if (field in md) {
          const data = md[field as keyof RoCrate];
          if (!isEmpty(data)) {
            meta.value.push({ name: field, data });
          }
        }
      }

      // Log skipped fields
      for (const field of Object.keys(md) as (keyof RoCrate)[]) {
        if (!(config.meta.show || []).includes(field)) {
          console.debug(`Skipping field ${field} in explicit mode`); // eslint-disable-line no-console
        }
      }
    } else {
      // Add top fields first
      for (const field of config.meta.top) {
        if (field.name in md) {
          const data = md[field.name as keyof RoCrate];
          if (!isEmpty(data)) {
            meta.value.push({ name: field.name, data });
          }
        }
      }

      // Then add remaining fields, sorted alphabetically
      const keys = Object.keys(md) as (keyof RoCrate)[];
      const topFieldNames = config.meta.top.map((f) => f.name);
      const { hide } = config.meta;
      const filtered = keys.filter((key) => !hide.includes(key) && !topFieldNames.includes(key));
      filtered.sort();
      for (const filter of filtered) {
        const data = md[filter];
        if (!isEmpty(data)) {
          meta.value.push({ name: filter, data });
        }
      }
    }
  };

  // Entries pushed after an await aren't tied to the component, so dispose them ourselves.
  let headEntry: { dispose: () => void } | undefined;
  let hasLeft = false;
  onScopeDispose(() => {
    hasLeft = true;
    headEntry?.dispose();
  });

  const populate = (entity: EntityType, md?: RoCrate, nameFallback?: string) => {
    if (hasLeft) {
      return;
    }

    if (md) {
      populateName(md, nameFallback);
      populateMeta(md);
    } else {
      name.value = entity.name;
      meta.value = [];
    }

    if (head) {
      headEntry?.dispose();
      headEntry = md ? useHead(head, md) : useRecordHead(head, entity);
    }
  };

  const handleMissingEntity = () => {
    if (hasLeft) {
      return;
    }

    router.replace({
      name: 'NotFound',
      params: { pathMatch: route.path.substring(1).split('/') },
      query: route.query,
      hash: route.hash,
    });
  };

  return {
    name,
    meta,
    populate,
    handleMissingEntity,
  };
}
