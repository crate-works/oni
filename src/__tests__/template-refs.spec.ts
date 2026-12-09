import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileScript, parse } from 'vue/compiler-sfc';

// Production builds inline templates, where ref="x" binds to a script binding named x
// before useTemplateRef('x') sees it. Tests run unbuilt, so mounting can't catch this.
const root = resolve(process.cwd(), 'src');
const components = globSync('**/*.vue', { cwd: root });

const clashingTemplateRefs = (file: string) => {
  const { descriptor } = parse(readFileSync(`${root}/${file}`, 'utf8'), { filename: file });
  if (!descriptor.scriptSetup) {
    return [];
  }

  const { bindings = {}, content } = compileScript(descriptor, { id: file });
  const keys = [...content.matchAll(/useTemplateRef(?:<[^>]*>)?\(\s*['"]([^'"]+)['"]/g)].map(([, key]) => key);

  return keys.filter((key) => key in bindings);
};

describe('template refs', () => {
  it.each(components)('%s names no useTemplateRef key after a script binding', (file) => {
    expect(clashingTemplateRefs(file)).toEqual([]);
  });
});
