// A conformant GET /capabilities payload, shared by the schema and store specs and the view harness.
// createdAt is a filter-only field: filterable but not declared as a facet.
export const validPayload = {
  apiVersion: '0.5.0',
  extensions: {
    segments: {},
  },
  deposit: { supported: false },
  tombstonePolicy: '410',
  sorts: {
    id: { label: 'Identifier' },
    name: { label: 'Title' },
    originatedOn: { label: 'Date originated' },
  },
  search: {
    maxResultWindow: 10000,
    filters: {
      inLanguage: { type: 'string', label: 'Language' },
      mediaType: { type: 'string' },
      createdAt: { type: 'date', label: 'Date created' },
    },
    facets: {
      inLanguage: { label: 'Language' },
      mediaType: {},
    },
    facetSize: { default: 10, max: 10000 },
    searchTypes: {
      basic: {},
      advanced: {
        fields: {
          name: { label: 'Title' },
          description: { label: 'Description' },
          text: {},
        },
      },
    },
    geo: { supported: true },
  },
};

// An archive offering only basic search, without geo.
export const basicOnlyPayload = {
  ...validPayload,
  search: { ...validPayload.search, searchTypes: { basic: {} }, geo: { supported: false } },
};
