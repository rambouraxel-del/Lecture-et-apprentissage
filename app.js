import { addRecord, listRecords, patchRecord, removeFolder, removeSource } from './data.js';
import { cleanedNote, enteredUrl, escape, markdownReading, noteMarkdown, readWikipedia, sourceUrl, webUrl, wikiArticle } from './reader.js';

const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
  wiki: '<path d="m3 7 3 10 4-8 4 8 4-10m-1 0h4M2 7h3"/>',
  file: '<path d="M6 3h8l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm8 0v5h4m-10 5h6m-6 4h6"/>',
  note: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M3 7h3M3 12h3M3 17h3m5-8h5m-5 4h5"/>',
  dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5"/>',
  back: '<path d="m14 6-6 6 6 6"/>',
  forward: '<path d="m10 6 6 6-6 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  external: '<path d="M13 4h7v7m0-7-9 9m7 0v6H5V6h6"/>',
  link: '<path d="m10 14 4-4m-6 5-1 1a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0m2 8a3 3 0 0 0 4 0l4-4a3 3 0 0 0-4-4l-1 1"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11m-15-12h.1m-.1 6h.1m-.1 6h.1"/>',
  bookmark: '<path d="M6 4h12v16l-6-4-6 4Z"/>',
  edit: '<path d="m13 6 5 5m-12 7 4-1 10-10-4-4L6 13Z"/>',
};

const icon = name => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
const E = escape;
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const form = document.querySelector('#dialog-form');
const toast = document.querySelector('#toast');
const colors = { violet: 'Violet', mint: 'Menthe', peach: 'Corail', blue: 'Bleu', rose: 'Rose', sun: 'Jaune' };
const kinds = {
  wiki: { label: 'Wikipédia', icon: 'wiki', tint: 'violet', filter: 'web' },
  web: { label: 'Page web', icon: 'globe', tint: 'blue', filter: 'web' },
  pdf: { label: 'PDF', icon: 'file', tint: 'peach', filter: 'docs' },
  text: { label: 'Document', icon: 'file', tint: 'mint', filter: 'docs' },
  note: { label: 'Fiche', icon: 'note', tint: 'sun', filter: 'notes' },
};
const statuses = {
  todo: { label: 'À lire', tint: 'blue' },
  progress: { label: 'En cours', tint: 'violet' },
  review: { label: 'À réviser', tint: 'peach' },
  done: { label: 'Révisé', tint: 'mint' },
};
const filters = { all: 'Tout', web: 'Web', docs: 'Documents', notes: 'Fiches' };
const state = {
  sources: new Map(), folders: new Map(), route: 'dashboard', folder: '', filter: 'all',
  query: '', reading: '', note: '', tabs: [], trail: [], trailIndex: -1, writes: new Map(),
};
let noticeTimer;
let readerRequest;
let fileObjectUrl;

const source = id => state.sources.get(id);
const folder = id => state.folders.get(id);
const saved = item => item.saved !== false;
const safeClass = (key, choices, fallback) => Object.hasOwn(choices, key) ? key : fallback;
const glyph = item => {
  const kind = kinds[item.kind];
  return '<span class="source-icon ' + kind.tint + '">' + icon(kind.icon) + '</span>';
};
const button = (action, label, image, options = {}) => {
  const { klass = 'ghost', id = '', title = '', iconOnly = false, extra = '' } = options;
  return '<button type="button" class="btn ' + klass + (iconOnly ? ' icon-button' : '') +
    '" data-action="' + action + '" data-id="' + E(id) + '"' +
    (title || iconOnly ? ' title="' + E(title || label) + '"' : '') +
    (iconOnly ? ' aria-label="' + E(label) + '"' : '') + ' ' + extra + '>' +
    (image ? icon(image) : '') + (iconOnly ? '' : '<span>' + E(label) + '</span>') + '</button>';
};
const external = (url, label, klass = 'outline') => '<a class="btn ' + klass + '" href="' + E(url) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + E(label) + '</a>';

function notify(message) {
  clearTimeout(noticeTimer);
  toast.textContent = message;
  toast.classList.add('show');
  noticeTimer = setTimeout(() => toast.classList.remove('show'), 3400);
}

function header(reader = false) {
  return '<header class="header"><button type="button" class="brand" data-action="dashboard">' +
    '<img src="./assets/mark.svg" alt=""><span>Lecture &amp; apprentissage</span></button><div class="header-actions">' +
    (reader ? button('dashboard', 'Tableau de bord', 'grid', { klass: 'outline', iconOnly: true }) : '') +
    button('new-source', 'Ajouter', 'plus', { klass: 'primary', title: 'Ajouter une source' }) +
    '</div></header>';
}

function navButton(action, label, visual, active, id = '') {
  return '<button type="button" class="nav-btn' + (active ? ' active' : '') + '" data-action="' + action +
    '" data-id="' + E(id) + '"' + (active ? ' aria-current="page"' : '') + '>' + visual +
    '<span>' + E(label) + '</span></button>';
}

function sidebar() {
  return '<aside class="sidebar"><nav aria-label="Navigation"><div class="nav-group">' +
    navButton('dashboard', 'Tableau de bord', icon('grid'), state.route === 'dashboard') +
    navButton('library', 'Bibliothèque', icon('layers'), state.route === 'library' && !state.folder) +
    '</div><div class="nav-group"><div class="nav-heading">Dossiers' +
    button('new-folder', 'Nouveau dossier', 'plus', { iconOnly: true }) + '</div>' +
    [...state.folders.values()].map(item => navButton('folder', item.title, '<i class="folder-dot ' +
      safeClass(item.color, colors, 'violet') + '" aria-hidden="true"></i>', state.folder === item.id, item.id)).join('') +
    '</div></nav></aside>';
}

function hero() {
  return '<section class="hero"><div class="hero-copy"><h1>Mon espace<br>de révision</h1>' +
    '<p>Retrouve tes lectures et tes fiches, du premier article à la dernière révision.</p><div class="actions">' +
    button('new-source', 'Ouvrir une source', 'plus', { klass: 'hero-button' }) +
    button('new-note', 'Créer une fiche', 'note', { klass: 'hero-secondary' }) + '</div></div></section>';
}

function folderCards() {
  const items = [...state.folders.values()];
  const counts = new Map();
  for (const item of state.sources.values()) {
    if (saved(item) && item.folder) counts.set(item.folder, (counts.get(item.folder) || 0) + 1);
  }
  return '<section class="section"><div class="section-heading"><h2>Mes dossiers</h2>' +
    button('new-folder', 'Nouveau dossier', 'plus', { klass: 'outline' }) + '</div>' +
    (items.length ? '<div class="folder-grid">' + items.map(item => {
      const count = counts.get(item.id) || 0;
      return '<button type="button" class="folder-card ' + safeClass(item.color, colors, 'violet') +
        '" data-action="folder" data-id="' + E(item.id) + '"><span class="folder-icon">' + icon('folder') +
        '</span><span><strong>' + E(item.title) + '</strong><small>' + count +
        (count === 1 ? ' ressource' : ' ressources') + '</small></span></button>';
    }).join('') + '</div>' : '<div class="empty">Crée un dossier pour regrouper tes lectures par thème.</div>') + '</section>';
}

function renderDashboard() {
  clearReader();
  const onHome = state.route === 'dashboard';
  const current = folder(state.folder);
  const heading = onHome ? 'Ressources récentes' : current?.title || 'Bibliothèque';
  app.innerHTML = header() + '<div class="shell">' + sidebar() + '<main class="dashboard" id="main">' +
    (onHome ? hero() + folderCards() : '') +
    '<section class="collection' + (onHome ? ' section' : '') + '"><div class="section-heading">' +
    '<' + (onHome ? 'h2' : 'h1') + '>' + E(heading) + '</' + (onHome ? 'h2' : 'h1') + '><div class="actions">' +
    '<label class="search">' + icon('search') + '<input type="search" id="resource-search" aria-label="Rechercher une ressource" placeholder="Chercher une ressource…" value="' + E(state.query) + '"></label>' +
    (current ? button('edit-folder', 'Gérer le dossier', 'dots', { id: current.id, klass: 'outline', iconOnly: true }) :
      button('export-all', 'Exporter les fiches', 'download', { klass: 'outline', iconOnly: true })) + '</div></div>' +
    '<div class="filters" aria-label="Types de ressources">' + Object.entries(filters).map(([id, title]) =>
      '<button type="button" class="filter' + (id === state.filter ? ' active' : '') + '" data-action="filter" data-id="' + id +
      '" aria-pressed="' + (id === state.filter) + '">' + title + '</button>').join('') +
    '</div><div id="resource-list" class="source-list"></div></section></main></div>';
  renderList();
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function renderList() {
  const list = document.querySelector('#resource-list');
  if (!list) return;
  const query = normalize(state.query.trim());
  const items = [...state.sources.values()].filter(item =>
    saved(item) && (!state.folder || state.folder === item.folder) &&
    (state.filter === 'all' || state.filter === kinds[item.kind].filter) &&
    (!query || normalize([item.title, item.url, folder(item.folder)?.title, item.note?.replace(/<[^>]*>/g, ' ')].join(' ')).includes(query))
  ).sort((a, b) => b.updated - a.updated);
  if (!items.length) {
    list.innerHTML = '<div class="empty">' + icon('search') + '<h3>Aucune ressource' + (query ? ' trouvée' : '') +
      '</h3><p>' + (query ? 'Essaie un autre mot-clé.' : 'Ajoute une lecture ou écris une fiche.') + '</p>' +
      (query ? '' : button('new-source', 'Ajouter une source', 'plus', { klass: 'outline' })) + '</div>';
    return;
  }
  list.innerHTML = items.map(item => {
    const status = statuses[item.status] || statuses.todo;
    return '<article class="source-row"><button type="button" class="source-link" data-action="open" data-id="' + E(item.id) +
      '">' + glyph(item) + '<span class="source-name"><strong>' + E(item.title) + '</strong><small>' +
      E(kinds[item.kind].label + (item.kind === 'web' && item.url ? ' · ' + webUrl(item.url)?.hostname : '')) +
      '</small></span></button><span class="row-folder">' + E(folder(item.folder)?.title || 'Sans dossier') +
      '</span><span class="status ' + status.tint + '">' + status.label + '</span>' +
      button('edit-source', 'Gérer ' + item.title, 'dots', { iconOnly: true, id: item.id }) + '</article>';
  }).join('');
}

function dashboard(route = 'dashboard', id = '') {
  state.route = route;
  state.folder = id;
  state.filter = 'all';
  state.query = '';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  renderDashboard();
}

function clearReader() {
  readerRequest?.abort();
  if (fileObjectUrl) URL.revokeObjectURL(fileObjectUrl);
  fileObjectUrl = undefined;
}

function openSource(id, options = {}) {
  const item = source(id);
  if (!item) return;
  if (!options.fromTrail) {
    state.trail = state.trail.slice(0, state.trailIndex + 1);
    if (state.trail.at(-1) !== id) state.trail.push(id);
    state.trailIndex = state.trail.length - 1;
  }
  state.route = 'reader';
  state.reading = id;
  state.tabs = [id, ...state.tabs.filter(tab => tab !== id && source(tab))];
  state.note = id;
  history.replaceState(null, '', '#lecture=' + encodeURIComponent(id));
  renderReader();
}

function moveTrail(offset) {
  const next = state.trailIndex + offset;
  if (next < 0 || next >= state.trail.length) return;
  state.trailIndex = next;
  openSource(state.trail[next], { fromTrail: true });
}

function renderReader() {
  clearReader();
  const item = source(state.reading);
  if (!item) return dashboard();
  const nav = (action, label, visual, enabled) => button(action, label, visual, { iconOnly: true, extra: enabled ? '' : 'disabled' });
  const toolbar =
    nav('back', 'Page précédente', 'back', state.trailIndex > 0) +
    nav('forward', 'Page suivante', 'forward', state.trailIndex < state.trail.length - 1) +
    (item.url ? '<form class="address" id="address-form"><input name="url" aria-label="Adresse web" type="text" inputmode="url" value="' +
      E(item.url) + '" required><button class="btn outline" type="submit">Ouvrir</button></form>' :
      '<strong class="reader-title">' + E(item.title) + '</strong>') +
    button(saved(item) ? 'edit-source' : 'save-source', saved(item) ? 'Gérer la source' : 'Enregistrer la page', saved(item) ? 'dots' : 'bookmark',
      { klass: saved(item) ? 'outline' : 'primary', iconOnly: saved(item), id: item.id,
        extra: saved(item) ? '' : 'aria-label="Enregistrer la page"' });
  app.innerHTML = header(true) + '<main id="main" class="reader-shell"><section class="reading" aria-label="Lecteur">' +
    '<div class="reader-toolbar">' + toolbar + '</div><div class="canvas" id="reader-canvas"></div></section>' +
    '<aside class="notebook" aria-label="Carnets de notes"></aside></main>';
  renderDocument(item);
  renderNotes();
}

function basicPaper(item, content) {
  return '<article class="paper"><div class="credits">' + glyph(item) + '<span>' + E(kinds[item.kind].label) +
    (item.url && item.kind !== 'wiki' ? ' · ' + E(webUrl(item.url)?.hostname) : '') +
    '</span></div><h1>' + E(item.title) + '</h1>' + content + '</article>';
}

function webPaper(item, message) {
  const link = external(item.url, 'Ouvrir la source');
  const excerptButton = button('excerpt', item.excerpt ? 'Modifier l’extrait' : 'Coller un extrait', 'edit', { id: item.id, klass: 'outline' });
  const iframe = item.kind === 'web' && !item.excerpt ? button('embed', 'Essayer la lecture intégrée', 'globe', { id: item.id, klass: 'outline' }) : '';
  return basicPaper(item,
    (message ? '<p>' + E(message) + '</p>' : '') +
    '<div class="actions">' + link + excerptButton + iframe + '</div><div id="web-embed"></div>' +
    (item.excerpt ? '<pre>' + E(item.excerpt) + '</pre>' : ''));
}

function renderDocument(item) {
  const canvas = document.querySelector('#reader-canvas');
  if (!canvas) return;
  if (item.kind === 'note') {
    canvas.innerHTML = '<article class="blank-reading violet">' + glyph(item) + '<h1>' + E(item.title) +
      '</h1><p>Fiche indépendante' + (folder(item.folder) ? ' · ' + E(folder(item.folder).title) : '') +
      '</p>' + button('new-source', 'Ouvrir une autre source', 'plus', { klass: 'outline' }) + '</article>';
    return;
  }
  if (item.kind === 'pdf') {
    if (item.file) fileObjectUrl = URL.createObjectURL(item.file);
    const url = fileObjectUrl || item.url;
    canvas.innerHTML = '<div class="pdf-actions">' + external(url, 'Ouvrir le PDF') +
      '</div><iframe title="' + E(item.title) + '" class="frame pdf-frame" src="' + E(url) +
      '" referrerpolicy="no-referrer"></iframe>';
    return;
  }
  if (item.kind === 'text') {
    canvas.innerHTML = basicPaper(item, item.markdown ? markdownReading(item.text || '') : '<pre>' + E(item.text) + '</pre>');
    return;
  }
  if (item.kind === 'web') {
    canvas.innerHTML = webPaper(item, item.excerpt ? '' : 'Ouvre l’article et retrouve ton carnet ici. Si le site autorise l’intégration, tu peux aussi lire la page dans ce lecteur.');
    return;
  }
  canvas.innerHTML = basicPaper(item, '<p role="status">Chargement de l’article Wikipédia…</p>' + external(item.url, 'Ouvrir sur Wikipédia'));
  readerRequest = new AbortController();
  const controller = readerRequest;
  const timeout = setTimeout(() => controller.abort('timeout'), 12000);
  readWikipedia(item.url, controller.signal).then(result => {
    if (!canvas.isConnected || controller.signal.aborted) return;
    canvas.innerHTML = basicPaper({ ...item, title: result.title },
      '<div id="wiki-content"></div><footer class="paper-end">Source <a href="' + E(result.revision.href) +
      '" target="_blank" rel="noopener noreferrer">Wikipédia, version de l’article et historique</a> · ' +
      '<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></footer>');
    canvas.querySelector('#wiki-content').append(result.fragment);
    showArticleAnchor(canvas, webUrl(item.url).hash.slice(1));
  }).catch(() => {
    if (canvas.isConnected && (!controller.signal.aborted || controller.signal.reason === 'timeout')) {
      canvas.innerHTML = webPaper(item, 'L’article est indisponible dans le lecteur pour le moment. Tu peux continuer à utiliser ton carnet.');
    }
  }).finally(() => clearTimeout(timeout));
}

function showArticleAnchor(canvas, value) {
  if (!value) return;
  let decoded = value;
  try { decoded = decodeURIComponent(value); } catch { /* Keep literal anchor. */ }
  const target = document.getElementById('article-' + decoded);
  if (target && canvas?.contains(target)) target.scrollIntoView({ block: 'start' });
}

function embedPage(item) {
  const holder = document.querySelector('#web-embed');
  if (!holder || holder.querySelector('iframe')) return;
  const frame = document.createElement('iframe');
  frame.title = item.title;
  frame.className = 'frame web-frame';
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.referrerPolicy = 'no-referrer';
  frame.src = item.url;
  holder.append(frame);
  const help = document.createElement('p');
  help.textContent = 'Si la page reste vide, utilise « Ouvrir la source » ou colle un extrait.';
  holder.append(help);
}

function pickNote(id) {
  if (!source(id)) return notify('Cette fiche n’est plus dans ta bibliothèque.');
  if (!state.tabs.includes(id)) state.tabs.push(id);
  state.note = id;
  renderNotes();
}

function closeNote(id) {
  if (id === state.reading) return;
  state.tabs = state.tabs.filter(tab => tab !== id);
  if (state.note === id) state.note = state.reading;
  renderNotes();
}

function updateSaveLabel(text, error = false) {
  const label = document.querySelector('.save-state');
  if (label) {
    label.textContent = text;
    label.classList.toggle('error', error);
  }
}

function renderNotes() {
  const panel = document.querySelector('.notebook');
  const item = source(state.note);
  if (!panel || !item) return;
  const toolbar = button('format', 'Titre', null, { id: 'heading' }) +
    button('format', 'Gras', null, { id: 'bold', extra: 'aria-label="Gras"' }) +
    button('format', 'Italique', null, { id: 'italic' }) +
    button('format', 'Liste à puces', 'list', { id: 'bullets', iconOnly: true }) +
    button('note-link', 'Insérer un lien web', 'link', { iconOnly: true }) +
    button('notebook-link', 'Lier une fiche', 'note') +
    button('export-note', 'Exporter cette fiche', 'download', { iconOnly: true, id: item.id });
  panel.innerHTML = '<div class="notebook-head"><h2>Carnet de notes</h2><span class="save-state" role="status">Enregistré</span></div>' +
    '<div class="notebook-tabs" aria-label="Carnets ouverts">' +
    state.tabs.map(id => {
      const tab = source(id);
      return tab ? '<div class="notebook-tab' + (id === item.id ? ' active' : '') + '">' +
        '<button class="tab-label" type="button" data-action="pick-note" data-id="' + E(id) +
        '" title="' + E(tab.title) + '" aria-pressed="' + (id === item.id) + '">' + E(tab.title) + '</button>' +
        (id === state.reading ? '' : '<button class="tab-close" type="button" data-action="close-note" data-id="' + E(id) +
          '" aria-label="' + E('Fermer ' + tab.title) + '">' + icon('close') + '</button>') + '</div>' : '';
    }).join('') + '</div><div class="editor-toolbar" aria-label="Mise en forme">' + toolbar +
    '</div><div class="editor-scroll"><h3 class="note-title">' + E(item.title) +
    '</h3><div id="note-editor" class="note-editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Contenu du carnet" data-placeholder="Écris tes notes ici…">' +
    cleanedNote(item.note) + '</div></div>';
  const editor = document.querySelector('#note-editor');
  if (state.writes.has(item.id)) updateSaveLabel('Enregistrement…');
  editor.addEventListener('input', () => saveEditor(editor, item.id));
  editor.addEventListener('paste', event => {
    event.preventDefault();
    document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
  });
  editor.addEventListener('drop', event => event.preventDefault());
}

function saveEditor(editor, id) {
  const item = source(id);
  if (!item || !editor) return;
  const note = cleanedNote(editor.innerHTML);
  if (item.note === note && !item.unsaved) return;
  const updated = Date.now();
  const write = Symbol();
  Object.assign(item, { note, updated, unsaved: true });
  state.writes.set(id, write);
  if (state.note === id) updateSaveLabel('Enregistrement…');
  patchRecord('sources', id, { note, updated }).then(data => {
    if (!data || state.writes.get(id) !== write) return;
    state.writes.delete(id);
    item.unsaved = false;
    if (state.note === id) updateSaveLabel('Enregistré');
  }).catch(() => {
    if (state.writes.get(id) !== write) return;
    state.writes.delete(id);
    if (state.note === id) updateSaveLabel('Enregistrement impossible', true);
    notify('Le navigateur n’a pas enregistré la modification.');
  });
}

function formatNote(command) {
  const editor = document.querySelector('#note-editor');
  editor?.focus();
  const commands = { heading: ['formatBlock', 'h2'], bold: ['bold'], italic: ['italic'], bullets: ['insertUnorderedList'] };
  const [name, value] = commands[command];
  document.execCommand(name, false, value);
  saveEditor(editor, state.note);
}

function selectOptions(choices, value) {
  return choices.map(([id, label]) => '<option value="' + E(id) + '"' +
    (id === value ? ' selected' : '') + '>' + E(label) + '</option>').join('');
}

function chooseFolder(value = '') {
  return '<label>Dossier<select name="folder">' +
    selectOptions([['', 'Sans dossier'], ...[...state.folders.values()].map(item => [item.id, item.title])], value) +
    '</select></label>';
}

function dialogBox(title, body, submitLabel, submit, options = {}) {
  if (dialog.open) dialog.close();
  form.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + E(title) + '</h2>' +
    button('close-dialog', 'Fermer', 'close', { iconOnly: true }) + '</div><div class="dialog-body">' + body +
    '<p role="alert" class="dialog-error" hidden></p></div><div class="dialog-actions">' +
    (options.removeId ? button(options.removeAction, 'Supprimer', null, { id: options.removeId, klass: 'outline' }) : '') +
    button('close-dialog', 'Annuler', null) + '<button class="btn ' + (options.danger ? 'danger' : 'primary') +
    '" type="submit">' + E(submitLabel) + '</button></div>';
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  form.onsubmit = async event => {
    event.preventDefault();
    const submitButton = form.querySelector('[type=submit]');
    const error = form.querySelector('.dialog-error');
    const data = new FormData(form);
    submitButton.disabled = true;
    error.hidden = true;
    try {
      const after = await submit(data);
      dialog.close();
      if (typeof after === 'function') after();
    } catch (failure) {
      error.textContent = failure?.name === 'QuotaExceededError' ? 'Le navigateur manque d’espace pour enregistrer ce fichier.' :
        failure.message || 'Impossible d’enregistrer. Réessaie dans un instant.';
      error.hidden = false;
    } finally {
      submitButton.disabled = false;
    }
  };
  dialog.showModal();
}

function fromAddress(url) {
  const wiki = wikiArticle(url);
  const type = wiki ? 'wiki' : /\.pdf$/i.test(url.pathname) ? 'pdf' : 'web';
  const last = url.pathname.split('/').filter(Boolean).at(-1);
  let pageName = last || url.hostname;
  try { pageName = decodeURIComponent(pageName); } catch { /* Preserve the URL label. */ }
  const title = (wiki ? wiki.title.replace(/_/g, ' ') : pageName.replace(/[_-]+/g, ' ')).trim();
  return { url: url.href, kind: type, title: (title.charAt(0).toUpperCase() + title.slice(1)).slice(0, 160) || url.hostname };
}

async function createResource(fields) {
  const item = { id: crypto.randomUUID(), folder: '', status: 'todo', note: '', updated: Date.now(), ...fields };
  await addRecord('sources', item);
  state.sources.set(item.id, item);
  return item;
}

function resourceAt(url) {
  const key = sourceUrl(url);
  return [...state.sources.values()].find(item => item.url && sourceUrl(item.url) === key);
}

function newSourceDialog(initial = 'url') {
  dialogBox('Ajouter à ma bibliothèque',
    '<label>Type de ressource<select name="kind">' + selectOptions([
      ['url', 'Page web ou Wikipédia'], ['file', 'PDF, texte ou Markdown'], ['note', 'Fiche indépendante'],
    ], initial) + '</select></label><label id="source-url">Adresse web<input name="url" inputmode="url" autocomplete="off" placeholder="https://…"></label>' +
    '<label id="source-file">Fichier<input type="file" name="file" accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"></label>' +
    '<label>Titre<input name="title" maxlength="160" placeholder="Facultatif"></label>' + chooseFolder(state.folder || (state.route === 'reader' ? source(state.reading)?.folder : '')),
    'Ouvrir', async data => {
      const type = data.get('kind');
      const title = data.get('title').trim();
      const folderId = String(data.get('folder') || '');
      let item;
      if (type === 'url') {
        const url = enteredUrl(data.get('url'));
        if (!url) throw new Error('Saisis une adresse web valide.');
        item = resourceAt(url);
        if (item) {
          if (!saved(item)) {
            const changes = { saved: true, folder: folderId, ...(title ? { title } : {}), updated: Date.now() };
            await patchRecord('sources', item.id, changes);
            Object.assign(item, changes);
          }
        } else {
          const fields = fromAddress(url);
          item = await createResource({ ...fields, title: title || fields.title, folder: folderId });
        }
      } else if (type === 'file') {
        const file = data.get('file');
        if (!file?.name) throw new Error('Choisis un document.');
        const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
        if (!isPdf && !/\.(txt|md|markdown)$/i.test(file.name)) throw new Error('Utilise un fichier PDF, TXT ou Markdown.');
        if (!isPdf && file.size > 3_000_000) throw new Error('Les fichiers texte sont limités à 3 Mo.');
        item = await createResource({ title: title || file.name, folder: folderId, kind: isPdf ? 'pdf' : 'text',
          ...(isPdf ? { file: file.slice(0, file.size, 'application/pdf') } :
            { text: await file.text(), markdown: /\.(md|markdown)$/i.test(file.name) }) });
      } else {
        if (!title) throw new Error('Donne un titre à ta fiche.');
        item = await createResource({ title, folder: folderId, kind: 'note', status: 'review' });
      }
      return () => openSource(item.id);
    });
  const updateFields = () => {
    const selected = form.elements.kind.value;
    const urlRow = form.querySelector('#source-url');
    const fileRow = form.querySelector('#source-file');
    urlRow.hidden = selected !== 'url';
    fileRow.hidden = selected !== 'file';
    form.elements.url.required = selected === 'url';
    form.elements.file.required = selected === 'file';
    form.elements.title.required = selected === 'note';
    form.elements.title.placeholder = selected === 'note' ? 'Ex. Politique monétaire' : 'Facultatif';
  };
  form.elements.kind.addEventListener('change', updateFields);
  updateFields();
  (initial === 'note' ? form.elements.title : form.elements.url).focus();
}

async function navigateAddress(value) {
  const url = enteredUrl(value);
  if (!url) return notify('Saisis une adresse web valide.');
  const existing = resourceAt(url);
  if (existing?.id === state.reading) {
    showArticleAnchor(document.querySelector('#reader-canvas'), url.hash.slice(1));
    return;
  }
  const item = existing || await createResource({ ...fromAddress(url), saved: false, folder: source(state.reading)?.folder || '' });
  openSource(item.id);
  if (existing && url.hash) {
    const canvas = document.querySelector('#reader-canvas');
    const observer = new MutationObserver(() => {
      if (!canvas.querySelector('#wiki-content')) return;
      observer.disconnect();
      showArticleAnchor(canvas, url.hash.slice(1));
    });
    observer.observe(canvas, { childList: true });
    setTimeout(() => observer.disconnect(), 12500);
  }
}

function editResource(item, makeSaved = false) {
  dialogBox(makeSaved ? 'Enregistrer dans le tableau de bord' : 'Gérer la ressource',
    '<label>Titre<input name="title" required maxlength="160" value="' + E(item.title) + '"></label>' + chooseFolder(item.folder) +
    '<label>Statut<select name="status">' + selectOptions(Object.entries(statuses).map(([id, status]) => [id, status.label]), item.status) + '</select></label>',
    'Enregistrer', async data => {
      const title = data.get('title').trim();
      if (!title) throw new Error('Le titre est obligatoire.');
      const changes = { title, folder: data.get('folder'), status: data.get('status'), saved: true, updated: Date.now() };
      await patchRecord('sources', item.id, changes);
      Object.assign(item, changes);
      return () => {
        state.route === 'reader' ? renderReader() : renderDashboard();
        notify(makeSaved ? 'Page ajoutée au tableau de bord.' : 'Ressource mise à jour.');
      };
    }, makeSaved ? {} : { removeId: item.id, removeAction: 'remove-source' });
}

function folderDialog(item) {
  dialogBox(item ? 'Gérer le dossier' : 'Nouveau dossier',
    '<label>Nom du dossier<input name="name" required maxlength="65" value="' + E(item?.title) +
    '" placeholder="Ex. Économie contemporaine"></label><label>Couleur<select name="color">' +
    selectOptions(Object.entries(colors), item?.color || 'violet') + '</select></label>', item ? 'Enregistrer' : 'Créer le dossier', async data => {
      const title = data.get('name').trim();
      if (!title) throw new Error('Donne un nom au dossier.');
      if ([...state.folders.values()].some(other => other.id !== item?.id && normalize(other.title) === normalize(title))) {
        throw new Error('Un dossier porte déjà ce nom.');
      }
      const changes = { title, color: data.get('color') };
      if (item) {
        await patchRecord('folders', item.id, changes);
        Object.assign(item, changes);
      } else {
        const record = { id: crypto.randomUUID(), ...changes };
        await addRecord('folders', record);
        state.folders.set(record.id, record);
      }
      return renderDashboard;
    }, item ? { removeId: item.id, removeAction: 'remove-folder' } : {});
}

function confirmRemoval(type, id) {
  const isFolder = type === 'folder';
  const item = isFolder ? folder(id) : source(id);
  if (!item) return;
  dialogBox('Supprimer « ' + item.title + ' » ?',
    '<p>' + (isFolder ? 'Les ressources seront déplacées dans « Sans dossier ».' : 'Cette ressource et ses notes seront supprimées de ce navigateur.') +
    '</p>', 'Supprimer', async () => {
      if (isFolder) {
        await removeFolder(id);
        state.folders.delete(id);
        for (const item of state.sources.values()) if (item.folder === id) item.folder = '';
      } else {
        await removeSource(id);
        state.sources.delete(id);
        state.trail = state.trail.filter(entry => entry !== id);
        state.trailIndex = state.trail.length - 1;
        state.tabs = state.tabs.filter(entry => entry !== id);
      }
      return () => dashboard();
    }, { danger: true });
}

function excerptDialog(item) {
  dialogBox('Extrait à lire',
    '<label>Texte de l’extrait<textarea name="excerpt" maxlength="150000" placeholder="Colle ici le texte que tu veux annoter…">' +
    E(item.excerpt) + '</textarea></label>', 'Enregistrer', async data => {
      const changes = { excerpt: data.get('excerpt').trim(), updated: Date.now() };
      await patchRecord('sources', item.id, changes);
      Object.assign(item, changes);
      return () => renderDocument(item);
    });
}

function editorRange(editor) {
  const selection = getSelection();
  if (selection?.rangeCount && editor.contains(selection.getRangeAt(0).commonAncestorContainer)) {
    return selection.getRangeAt(0).cloneRange();
  }
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(false);
  return range;
}

function insertLink(editor, range, label, href, id) {
  const anchor = document.createElement('a');
  anchor.textContent = label;
  anchor.href = href;
  anchor.contentEditable = 'false';
  if (id) anchor.dataset.noteId = id;
  else {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  }
  const end = document.createTextNode(' ');
  range.deleteContents();
  range.insertNode(end);
  range.insertNode(anchor);
  editor.focus();
  const selection = getSelection();
  const after = document.createRange();
  after.setStartAfter(end);
  after.collapse(true);
  selection.removeAllRanges();
  selection.addRange(after);
  saveEditor(editor, state.note);
}

function linkDialog(isNotebook) {
  const editor = document.querySelector('#note-editor');
  if (!editor) return;
  const range = editorRange(editor);
  const available = [...state.sources.values()].filter(item => saved(item) && item.id !== state.note)
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'));
  if (isNotebook && !available.length) return notify('Ajoute une autre ressource ou fiche pour créer un lien.');
  dialogBox(isNotebook ? 'Lier un autre carnet' : 'Insérer un lien web',
    (isNotebook ? '<label>Carnet<select name="target">' + selectOptions(available.map(item => [item.id, item.title])) +
      '</select></label>' : '<label>Adresse du lien<input name="target" required inputmode="url" placeholder="https://…"></label>') +
    '<label>Texte du lien<input name="label" maxlength="160" value="' + E(range.toString().trim().slice(0, 160)) +
    '" placeholder="Facultatif"></label>', 'Insérer le lien', data => {
      const target = data.get('target');
      if (isNotebook) {
        const item = source(target);
        if (!item) throw new Error('Le carnet est indisponible.');
        return () => insertLink(editor, range, data.get('label').trim() || item.title, '#carnet-' + target, target);
      }
      const url = enteredUrl(target);
      if (!url) throw new Error('Saisis une adresse web valide.');
      return () => insertLink(editor, range, data.get('label').trim() || url.hostname, url.href);
    });
}

function exportNotes(id) {
  const items = id ? [source(id)].filter(Boolean) : [...state.sources.values()].filter(item => saved(item) && (item.kind === 'note' || item.note?.trim()));
  if (!items.length) return notify('Tu n’as encore aucune fiche à exporter.');
  const titles = new Map([...state.sources.values()].map(item => [item.id, item.title]));
  const markdown = items.map(item => '# ' + item.title + '\n\n' +
    (item.url ? 'Source : ' + item.url + '\n\n' : '') + noteMarkdown(item.note, titles)).join('\n\n---\n\n');
  const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = id ? (normalize(items[0].title).replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'fiche') + '.md' : 'mes-fiches.md';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

document.addEventListener('pointerdown', event => {
  if (event.target.closest('.editor-toolbar button')) event.preventDefault();
});

document.addEventListener('click', event => {
  const anchor = event.target.closest('#note-editor a, #wiki-content a');
  if (anchor?.dataset.noteId) {
    event.preventDefault();
    pickNote(anchor.dataset.noteId);
    return;
  }
  if (anchor && 'articleAnchor' in anchor.dataset) {
    event.preventDefault();
    showArticleAnchor(document.querySelector('#reader-canvas'), anchor.dataset.articleAnchor);
    return;
  }
  if (anchor?.dataset.articleLink && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    navigateAddress(anchor.dataset.articleLink).catch(() => notify('Impossible d’ouvrir cette page.'));
    return;
  }
  if (anchor?.closest('#note-editor')) {
    event.preventDefault();
    const url = webUrl(anchor.href);
    if (url) window.open(url.href, '_blank', 'noopener,noreferrer');
    return;
  }
  const clicked = event.target.closest('[data-action]');
  if (!clicked) return;
  const { action, id } = clicked.dataset;
  switch (action) {
    case 'dashboard': dashboard(); break;
    case 'library': dashboard('library'); break;
    case 'folder': dashboard('library', id); break;
    case 'new-source': newSourceDialog(); break;
    case 'new-note': newSourceDialog('note'); break;
    case 'new-folder': folderDialog(); break;
    case 'edit-folder': folderDialog(folder(id)); break;
    case 'filter':
      state.filter = id;
      for (const pill of document.querySelectorAll('.filter')) {
        const active = pill.dataset.id === id;
        pill.classList.toggle('active', active);
        pill.setAttribute('aria-pressed', active);
      }
      renderList();
      break;
    case 'open': openSource(id); break;
    case 'back': moveTrail(-1); break;
    case 'forward': moveTrail(1); break;
    case 'edit-source': editResource(source(id)); break;
    case 'save-source': editResource(source(id), true); break;
    case 'remove-source': confirmRemoval('source', id); break;
    case 'remove-folder': confirmRemoval('folder', id); break;
    case 'close-dialog': dialog.close(); break;
    case 'excerpt': excerptDialog(source(id)); break;
    case 'embed': embedPage(source(id)); break;
    case 'pick-note': pickNote(id); break;
    case 'close-note': closeNote(id); break;
    case 'format': formatNote(id); break;
    case 'note-link': linkDialog(false); break;
    case 'notebook-link': linkDialog(true); break;
    case 'export-note': exportNotes(id); break;
    case 'export-all': exportNotes(); break;
  }
});

document.addEventListener('input', event => {
  if (event.target.id === 'resource-search') {
    state.query = event.target.value;
    renderList();
  }
});

document.addEventListener('submit', event => {
  if (event.target.id !== 'address-form') return;
  event.preventDefault();
  navigateAddress(new FormData(event.target).get('url')).catch(() => notify('Impossible d’ouvrir cette page.'));
});

async function boot() {
  try {
    const records = await listRecords();
    state.sources = new Map(records.sources.map(item => [item.id, item]));
    state.folders = new Map(records.folders.map(item => [item.id, item]));
    const id = new URLSearchParams(location.hash.slice(1)).get('lecture');
    if (source(id)) openSource(id);
    else dashboard();
  } catch {
    app.innerHTML = '<main id="main" class="boot"><h1>Impossible d’ouvrir la bibliothèque</h1><p>Vérifie que le stockage local est autorisé pour ce site, puis recharge la page.</p></main>';
  }
}

boot();
