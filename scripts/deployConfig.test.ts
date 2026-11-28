import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const workflow = readFileSync('.github/workflows/deploy.yml', 'utf-8');
const viteConfig = readFileSync('vite.config.ts', 'utf-8');
const cards = readFileSync('src/cards.ts', 'utf-8');
const renderer = readFileSync('src/renderer.ts', 'utf-8');

describe('GitHub Pages-deploy', () => {
  it('bouwt met de project-path /purrfecto/ en publiceert via de Pages-action', () => {
    expect(workflow).toContain("VITE_BASE: '/purrfecto/'");
    expect(workflow).toContain('actions/upload-pages-artifact@v3');
    expect(workflow).toContain('actions/deploy-pages@v4');
    expect(workflow).toContain('pages: write');
    expect(workflow).toContain('id-token: write');
  });

  it('upload dist direct, zonder een redirect-index die naar de site zelf loopt', () => {
    expect(workflow).toContain('path: dist');
    expect(workflow).not.toContain('http-equiv="refresh"');
    expect(workflow).not.toContain('url=/purrfecto/');
  });

  it('laat vite.config.ts VITE_BASE gebruiken met root als fallback', () => {
    expect(viteConfig).toContain("process.env.VITE_BASE ?? '/'");
    expect(viteConfig).toContain('base,');
  });

  it('haalt content via BASE_URL op in plaats van via de absolute domeinroot', () => {
    expect(cards).toContain('import.meta.env.BASE_URL');
    expect(cards).not.toContain("await fetch('/content/");
  });

  it('gebruikt voor de logo’s in de gerenderde HTML ook BASE_URL', () => {
    expect(renderer).toContain('export function assetUrl');
    expect(renderer).toContain("assetUrl('Vrolijke Spaanse Kat met Waaier.ico')");
    expect(renderer).not.toContain('src="/Vrolijke Spaanse Kat met Waaier.ico"');
  });
});
