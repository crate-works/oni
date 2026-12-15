export const record = (id: string, entityType: string, access: object) => ({
  id,
  name: 'Record name',
  entityType,
  memberOf: { id: 'arcp://name,corpus/collection', name: 'Parent collection' },
  rootCollection: null,
  metadataLicenseId: 'https://example.test/licence/metadata',
  contentLicenseId: 'https://example.test/licence/content',
  access,
  counts: { collections: 0, objects: 0, subCollections: 0, files: 0 },
  language: ['English'],
  communicationMode: ['Spoken'],
  mediaType: [],
  accessControl: 'Restricted',
});

export const crate = (id: string, type: string) => ({
  '@context': 'https://w3id.org/ro/crate/1.1/context',
  '@graph': [
    { '@id': 'ro-crate-metadata.json', '@type': 'CreativeWork', about: { '@id': id } },
    { '@id': id, '@type': type, name: 'Crate name', description: 'Crate-only description' },
  ],
});
