import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  // Themes are selected at runtime rather than imported by the app.
  entry: ['scripts/*.mts', 'src/assets/main.css', 'public/theme*.css', '**/__tests__/*'],
  ignoreDependencies: [
    '@tsconfig/node-lts',
    '@total-typescript/ts-reset',
    // Loaded by semantic-release via `preset: 'conventionalcommits'`
    'conventional-changelog-conventionalcommits',
  ],
  compilers: {
    // For tailwind
    css: (text: string) => [...text.matchAll(/(?<=@)import[^;]+/g)].join('\n'),
  },
};

export default config;
