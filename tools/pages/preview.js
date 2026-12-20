'use strict';
const dialog = document.querySelector('#showcase');
const screenshot = dialog.querySelector('#screenshot');
const notes = [...dialog.querySelectorAll('[data-shot]')];
document.querySelector('#preview').onclick = () => {
  const card = document.querySelector('[data-card][aria-pressed="true"]');
  const note = notes[Number(card.dataset.card)];
  for (const item of notes) item.hidden = item !== note;
  dialog.querySelector('h2').textContent = document.querySelector('#arcade-title').textContent;
  screenshot.href = note.dataset.shot + '.webp';
  screenshot.querySelector('img').src = screenshot.href;
  dialog.showModal();
};
dialog.onclick = event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
};
