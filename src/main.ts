import { loadVerbs, loadSentences, buildCards } from './cards';
import { nextCard } from './queue';

// ---------- Init ----------
async function init(): Promise<void> {
  await loadVerbs();
  await loadSentences();
  buildCards();
  nextCard();
}

init();
