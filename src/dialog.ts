/**
 * Kleine, toegankelijke bevestigingsdialog met preview vóór destructieve
 * acties. Gebruikt het native `<dialog>`-element (Escape annuleert, focus
 * blijft in de dialog) in plaats van een browser-`confirm()`.
 */
export interface ConfirmDialogOptions {
  title: string;
  description: string;
  /** Regels met de preview van wat er verandert. */
  details: string[];
  confirmLabel: string;
  danger?: boolean;
}

let activeDialog: HTMLDialogElement | null = null;

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return value.replace(/[&<>"']/g, (char) => entities[char]);
}

export function confirmAction(options: ConfirmDialogOptions): Promise<boolean> {
  activeDialog?.close();
  activeDialog?.remove();

  const dialog = document.createElement('dialog');
  dialog.id = 'confirm-dialog';
  dialog.className = 'confirm-dialog';
  dialog.setAttribute('aria-labelledby', 'confirm-title');
  dialog.setAttribute('aria-describedby', 'confirm-description confirm-details');
  dialog.innerHTML = `
    <div class="confirm-content">
      <h2 id="confirm-title">${escapeHtml(options.title)}</h2>
      <p id="confirm-description">${escapeHtml(options.description)}</p>
      <ul id="confirm-details">
        ${options.details.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}
      </ul>
      <div class="confirm-actions">
        <button type="button" id="btn-cancel-action">Annuleren</button>
        <button type="button" id="btn-confirm-action" class="${options.danger ? 'danger' : ''}">${escapeHtml(options.confirmLabel)}</button>
      </div>
    </div>`;
  document.body.appendChild(dialog);
  activeDialog = dialog;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (result: boolean): void => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      if (activeDialog === dialog) activeDialog = null;
      resolve(result);
    };

    dialog.querySelector('#btn-cancel-action')?.addEventListener('click', () => finish(false));
    dialog.querySelector('#btn-confirm-action')?.addEventListener('click', () => finish(true));
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish(false);
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) finish(false);
    });

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    (dialog.querySelector('#btn-cancel-action') as HTMLButtonElement | null)?.focus();
  });
}
