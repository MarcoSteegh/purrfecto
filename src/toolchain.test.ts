import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const packageJson = JSON.parse(readFileSync('package.json', 'utf-8')) as {
  devDependencies: Record<string, string>;
};
const lockfile = JSON.parse(readFileSync('package-lock.json', 'utf-8')) as {
  packages: Record<string, { version?: string; devDependencies?: Record<string, string> }>;
};
const dependabotConfig = readFileSync('.github/dependabot.yml', 'utf-8');

describe('toolchain-afhankelijkheden', () => {
  it('houdt TypeScript binnen de door @typescript-eslint ondersteunde major', () => {
    const range = packageJson.devDependencies.typescript;
    expect(range).toBe('>=5.6.0 <6.0.0');
    // De root van het lockfile moet exact dezelfde range bevatten, anders faalt npm ci.
    expect(lockfile.packages[''].devDependencies?.typescript).toBe(range);
    expect(lockfile.packages['node_modules/typescript'].version?.startsWith('5.')).toBe(true);
  });

  it('blokkeert Dependabot-majorupdates van TypeScript', () => {
    const npmUpdates = dependabotConfig.split('  - package-ecosystem: github-actions')[0];
    expect(npmUpdates).toMatch(
      /ignore:\s*\n\s*- dependency-name: typescript\s*\n\s*update-types:\s*\n\s*- ['"]?version-update:semver-major/
    );
  });
});
