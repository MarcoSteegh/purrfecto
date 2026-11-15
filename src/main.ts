import { loadVerbs, buildCards } from './cards';
import { nextCard } from './queue';

// ---------- Init ----------
async function init(): Promise<void> {
  await loadVerbs();
  buildCards();
  nextCard();
}

init();
