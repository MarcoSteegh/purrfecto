import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'fs';

const workflow = readFileSync('.github/workflows/deploy.yml', 'utf-8');
const viteConfig = readFileSync('vite.config.ts', 'utf-8');
const cards = readFileSync('src/cards.ts', 'utf-8');
const renderer = readFileSync('src/renderer.ts', 'utf-8');
const indexHtml = readFileSync('index.html', 'utf-8');

describe('GitHub Pages-deploy', () => {
  it('bouwt met de project-path /purrfecto/ en publiceert via de Pages-action', () => {
    expect(workflow).toContain("VITE_BASE: '/purrfecto/'");
    expect(workflow).toContain('actions/upload-pages-artifact@v3');
    expect(workflow).toContain('actions/deploy-pages@v4');
    expect(workflow).toContain('pages: write');
    expect(workflow).toContain('id-token: write');
  });

  it('wacht op de artifact en probeert de deploy nog eens bij een lege lookup', () => {
    // actions/deploy-pages#451: de artifact is soms nog niet zichtbaar direct
    // na de upload. Zonder wacht/retry faalt de publicatie willekeurig.
    expect(workflow).toContain('run: sleep 15');
    expect(workflow.indexOf('run: sleep 15')).toBeLessThan(
      workflow.indexOf('uses: actions/deploy-pages@v4')
    );
    expect(workflow).toContain('continue-on-error: true');
    expect(workflow).toContain("if: steps.deployment.outcome == 'failure'");
    expect(workflow).toContain('steps.deployment_retry.outputs.page_url');
    expect(workflow.match(/uses: actions\/deploy-pages@v4/g)).toHaveLength(2);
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
    expect(renderer).toContain("assetUrl('Purrfecto.ico')");
    expect(renderer).not.toContain('src="/Purrfecto.ico"');
    expect(renderer).not.toContain('Vrolijke Spaanse Kat met Waaier.ico');
  });

  it('gebruikt Purrfecto.ico als favicon, manifest-icoon en logo', () => {
    expect(existsSync('public/Purrfecto.ico')).toBe(true);
    expect(existsSync('public/Vrolijke Spaanse Kat met Waaier.ico')).toBe(false);
    expect(indexHtml).toContain('rel="icon" type="image/x-icon" href="/Purrfecto.ico"');
    expect(indexHtml).toContain('<img class="logo" src="/Purrfecto.ico"');
    expect(viteConfig).toContain("src: 'Purrfecto.ico'");
    expect(indexHtml + viteConfig + renderer).not.toContain('Vrolijke Spaanse Kat met Waaier.ico');
  });
});
