import { CARD_FORMATS, canvasBlob, cardFileName, renderCard, type CardData, type CardFormat } from './shareCard';

/**
 * The "Result card" dialog: pick a size, see the image, then download, share or copy it.
 * Sharing an image file works on phones and some desktop browsers; elsewhere the button is hidden.
 */

const FORMAT_KEY = 'questline.cardFormat';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function savedFormat(): CardFormat {
  try {
    const f = localStorage.getItem(FORMAT_KEY);
    if (f && f in CARD_FORMATS) return f as CardFormat;
  } catch { /* storage blocked */ }
  return 'wide';
}

export function openCardDialog(data: CardData, shareText: string, shareUrl: string) {
  document.querySelector('dialog.card-dialog')?.remove();
  const dialog = document.createElement('dialog');
  dialog.className = 'card-dialog';
  dialog.setAttribute('aria-labelledby', 'card-dialog-title');
  dialog.innerHTML = `
    <div class="card-dialog-head">
      <h2 id="card-dialog-title">Your result card</h2>
      <button class="btn ghost card-close" data-act="close" aria-label="Close">✕</button>
    </div>
    <div class="card-formats" role="radiogroup" aria-label="Card size">
      ${(Object.keys(CARD_FORMATS) as CardFormat[]).map((f) => `
        <button class="card-format" role="radio" data-format="${f}" aria-checked="false">
          <span class="card-format-shape ${f}" aria-hidden="true"></span>
          <span class="card-format-label">${esc(CARD_FORMATS[f].label)}</span>
          <span class="card-format-hint">${esc(CARD_FORMATS[f].hint)}</span>
        </button>`).join('')}
    </div>
    <div class="card-preview" aria-live="polite"><p class="card-wait">Drawing your card…</p></div>
    <div class="actions card-actions">
      <button class="btn primary" data-act="download" disabled>Download image</button>
      <button class="btn" data-act="share-img" hidden disabled>Share image</button>
      <button class="btn" data-act="copy-img" hidden disabled>Copy image</button>
    </div>
    <p class="share-status card-status" aria-live="polite"></p>`;
  document.body.append(dialog);

  const preview = dialog.querySelector<HTMLElement>('.card-preview')!;
  const status = dialog.querySelector<HTMLElement>('.card-status')!;
  const btnDownload = dialog.querySelector<HTMLButtonElement>('[data-act=download]')!;
  const btnShare = dialog.querySelector<HTMLButtonElement>('[data-act=share-img]')!;
  const btnCopy = dialog.querySelector<HTMLButtonElement>('[data-act=copy-img]')!;
  const canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
  btnCopy.hidden = !canCopy;

  let format = savedFormat();
  let blob: Blob | null = null;
  let objectUrl: string | null = null;
  let drawId = 0;

  const file = () => new File([blob!], cardFileName(data.title, format), { type: 'image/png' });

  async function draw() {
    const id = ++drawId;
    blob = null;
    for (const b of [btnDownload, btnShare, btnCopy]) b.disabled = true;
    status.textContent = '';
    dialog.querySelectorAll<HTMLButtonElement>('.card-format').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.format === format)));
    preview.dataset.format = format;
    try {
      const canvas = await renderCard(data, format);
      const out = await canvasBlob(canvas);
      if (id !== drawId) return;
      blob = out;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(blob);
      preview.innerHTML = `<img src="${objectUrl}" alt="${esc(`Result card: ${data.title}, ${data.quadrant.name} quadrant, top games ${data.games.slice(0, 3).map((g) => g.name).join(', ')}`)}" width="${canvas.width}" height="${canvas.height}">`;
      btnDownload.disabled = false;
      btnCopy.disabled = false;
      const shareable = !!navigator.canShare?.({ files: [file()] });
      btnShare.hidden = !shareable;
      btnShare.disabled = !shareable;
    } catch {
      if (id !== drawId) return;
      preview.innerHTML = '<p class="card-wait">Could not draw the card. Check your connection and try again.</p>';
    }
  }

  dialog.querySelectorAll<HTMLButtonElement>('.card-format').forEach((b) => b.addEventListener('click', () => {
    format = b.dataset.format as CardFormat;
    try { localStorage.setItem(FORMAT_KEY, format); } catch { /* storage blocked */ }
    draw();
  }));

  btnDownload.addEventListener('click', () => {
    if (!objectUrl) return;
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = cardFileName(data.title, format);
    document.body.append(a);
    a.click();
    a.remove();
    status.textContent = 'Saved. Post it anywhere and add your link.';
  });

  btnShare.addEventListener('click', async () => {
    if (!blob) return;
    try {
      await navigator.share({ files: [file()], title: 'Questline', text: `${shareText} ${shareUrl}` });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') status.textContent = 'Sharing did not work here. Try Download instead.';
    }
  });

  btnCopy.addEventListener('click', async () => {
    if (!blob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      status.textContent = 'Image copied. Paste it into Discord, X or a chat.';
    } catch {
      status.textContent = 'Copying images is blocked here. Try Download instead.';
    }
  });

  const close = () => dialog.close();
  dialog.querySelector('[data-act=close]')!.addEventListener('click', close);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); }); // click on the backdrop
  dialog.addEventListener('close', () => {
    drawId++;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    dialog.remove();
  });

  dialog.showModal();
  draw();
}
