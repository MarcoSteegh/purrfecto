/**
 * Permanente live region voor statusmeldingen die bij een render verloren zouden
 * gaan. `#app` wordt volledig opnieuw opgebouwd bij een view-wissel en
 * `#main-content` bij elke kaartwissel; een live region dáábin zou door
 * screenreaders gemist worden. Daarom staat dit element direct onder `<body>`.
 */
let region: HTMLElement | null = null;
let generation = 0;

function ensureRegion(): HTMLElement | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return null;
  }
  if (region && typeof document.body?.contains === 'function' && document.body.contains(region)) {
    return region;
  }

  let found = document.getElementById('app-live-region');
  if (!found) {
    const created = document.createElement('div');
    // De minimale DOM-mock in de unit-tests heeft geen setAttribute; daar is
    // toch niets aan te kondigen.
    if (typeof created.setAttribute !== 'function') return null;
    created.id = 'app-live-region';
    created.className = 'sr-only';
    created.setAttribute('role', 'status');
    created.setAttribute('aria-live', 'polite');
    created.setAttribute('aria-atomic', 'true');
    document.body.appendChild(created);
    found = created;
  }
  region = found;
  return region;
}

/**
 * Kondig een tekst aan. De melding wordt eerst leeggemaakt en in de volgende
 * task gezet, zodat ook twee identieke meldingen na elkaar opnieuw worden
 * voorgelezen. Alleen de laatste melding telt bij snelle opeenvolging.
 */
export function announce(message: string): void {
  const target = ensureRegion();
  if (!target) return;
  const current = ++generation;
  target.textContent = '';
  setTimeout(() => {
    if (current === generation) target.textContent = message;
  }, 0);
}
