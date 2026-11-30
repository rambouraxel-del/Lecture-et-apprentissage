export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export function webUrl(value, base) {
  try {
    const url = new URL(value, base);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function enteredUrl(value) {
  const raw = value.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return webUrl(raw);
  if (/^[\w-]+(?:\.[\w-]+)+(?:[:/?#]|$)/u.test(raw)) return webUrl('https://' + raw);
  return null;
}

export function wikiArticle(value) {
  const url = webUrl(value);
  if (!url || !/^[a-z][a-z0-9-]*\.(m\.)?wikipedia\.org$/i.test(url.hostname)) return null;
  try {
    const title = url.pathname.startsWith('/wiki/') ? decodeURIComponent(url.pathname.slice(6))
      : url.pathname === '/w/index.php' ? url.searchParams.get('title') : '';
    if (!title || /^(Spécial|Special|File|Fichier|Aide|Help|Discussion|Talk|Category|Catégorie|Portal|Portail):/i.test(title)) return null;
    return { title, host: url.hostname.replace('.m.', '.'), url };
  } catch {
    return null;
  }
}

export function sourceUrl(value) {
  const url = webUrl(value);
  if (!url) return '';
  const wiki = wikiArticle(url);
  if (wiki && !url.searchParams.has('oldid') && !url.searchParams.has('diff')) {
    return 'https://' + wiki.host + '/wiki/' + encodeURIComponent(wiki.title.replace(/ /g, '_'));
  }
  url.hash = '';
  for (const param of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|mc_cid|mc_eid)$/i.test(param)) url.searchParams.delete(param);
  }
  url.searchParams.sort();
  return url.href;
}

function allowedNoteId(value) {
  return /^[a-z0-9-]{1,80}$/i.test(value || '');
}

const noteTags = new Set('P DIV BR H2 H3 STRONG B EM I U UL OL LI BLOCKQUOTE A CODE'.split(' '));
const readingTags = new Set([...noteTags, ...'H4 H5 H6 DL DT DD PRE KBD SAMP SUP SUB FIGURE FIGCAPTION IMG HR TABLE THEAD TBODY TFOOT CAPTION TR TH TD SPAN ABBR Q CITE'.split(' ')]);
const blockedTags = new Set('SCRIPT STYLE TEMPLATE NOSCRIPT SVG IFRAME INPUT BUTTON AUDIO VIDEO'.split(' '));

function cleanHtml(html, base) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const fragment = document.createDocumentFragment();
  const tags = base ? readingTags : noteTags;

  function copy(node, parent) {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(document.createTextNode(node.textContent));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || blockedTags.has(node.tagName) || node.hidden) return;
    if (base && (node.matches('.mw-editsection, .hatnote, .navbox, .metadata, .ambox, .sistersitebox, .noprint, .shortdescription') || node.getAttribute('aria-hidden') === 'true')) return;
    if (!tags.has(node.tagName)) {
      for (const child of node.childNodes) copy(child, parent);
      return;
    }
    const output = document.createElement(node.tagName.toLowerCase());
    if (base && node.id && node.id.length < 250) output.id = 'article-' + node.id;
    if (node.tagName === 'A') {
      const href = node.getAttribute('href');
      const noteId = node.getAttribute('data-note-id');
      const link = href ? webUrl(href, base) : null;
      if (!base && allowedNoteId(noteId)) {
        output.dataset.noteId = noteId;
        output.href = '#carnet-' + noteId;
        output.contentEditable = 'false';
      } else if (base && href?.startsWith('#')) {
        output.setAttribute('href', href);
        output.dataset.articleAnchor = href.slice(1);
      } else if (link) {
        output.href = link.href;
        output.target = '_blank';
        output.rel = 'noopener noreferrer';
        if (base && wikiArticle(link)) output.dataset.articleLink = link.href;
      } else {
        for (const child of node.childNodes) copy(child, parent);
        return;
      }
    }
    if (node.tagName === 'IMG') {
      const src = webUrl(node.getAttribute('src'), base);
      if (!src || !/^https:\/\/(?:[a-z]+\.)?wikimedia\.org\//i.test(src.href)) return;
      output.src = src.href;
      output.alt = node.getAttribute('alt') || '';
      output.loading = 'lazy';
      output.referrerPolicy = 'no-referrer';
    }
    if (['TH', 'TD'].includes(node.tagName)) {
      if (node.colSpan > 1 && node.colSpan <= 50) output.colSpan = node.colSpan;
      if (node.rowSpan > 1 && node.rowSpan <= 50) output.rowSpan = node.rowSpan;
    }
    for (const child of node.childNodes) copy(child, output);
    if (node.tagName === 'TABLE') {
      const wrapper = document.createElement('div');
      wrapper.className = 'table-wrap';
      wrapper.append(output);
      parent.append(wrapper);
    } else {
      parent.append(output);
    }
  }

  for (const child of parsed.body.childNodes) copy(child, fragment);
  return fragment;
}

export function cleanedNote(html) {
  const container = document.createElement('div');
  container.append(cleanHtml(html || ''));
  return container.innerHTML;
}

export async function readWikipedia(address, signal) {
  const article = wikiArticle(address);
  if (!article) throw new Error('Adresse Wikipédia invalide.');
  const api = new URL('https://' + article.host + '/w/api.php');
  api.search = new URLSearchParams({
    action: 'parse', format: 'json', formatversion: '2',
    origin: '*', prop: 'text|revid', redirects: '1', disableeditsection: '1',
    ...(article.url.searchParams.get('oldid') ? { oldid: article.url.searchParams.get('oldid') } : { page: article.title }),
  });
  const response = await fetch(api, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error('Wikipédia est momentanément inaccessible.');
  const result = await response.json();
  if (typeof result.parse?.text !== 'string') throw new Error('Cet article est indisponible.');
  const title = result.parse.title || article.title.replace(/_/g, ' ');
  const original = new URL('/wiki/' + encodeURIComponent(title.replace(/ /g, '_')), api);
  const revision = result.parse.revid ? new URL('/w/index.php?oldid=' + result.parse.revid, api) : original;
  return { title, original, revision, fragment: cleanHtml(result.parse.text, original.href) };
}

export function markdownReading(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let activeList = '';
  function inline(value) {
    return escape(value).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  for (const line of lines) {
    const heading = line.match(/^(#{1,5})\s+(.+)/);
    const item = line.match(/^\s*([-*]|\d+\.)\s+(.+)/);
    const list = item ? (/\d/.test(item[1]) ? 'ol' : 'ul') : '';
    if (list !== activeList) {
      if (activeList) blocks.push('</' + activeList + '>');
      if (list) blocks.push('<' + list + '>');
      activeList = list;
    }
    if (item) blocks.push('<li>' + inline(item[2]) + '</li>');
    else if (heading) {
      const tag = 'h' + (heading[1].length + 1);
      blocks.push('<' + tag + '>' + inline(heading[2]) + '</' + tag + '>');
    } else if (line.trim()) blocks.push('<p>' + inline(line) + '</p>');
  }
  if (activeList) blocks.push('</' + activeList + '>');
  return blocks.join('');
}

export function noteMarkdown(html, titles) {
  const root = document.createElement('div');
  root.innerHTML = cleanedNote(html);
  const plain = node => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    const value = [...node.childNodes].map(plain).join('');
    switch (node.tagName) {
      case 'H2': return '\n## ' + value + '\n\n';
      case 'H3': return '\n### ' + value + '\n\n';
      case 'DIV':
      case 'P': return value + '\n\n';
      case 'BR': return '\n';
      case 'B':
      case 'STRONG': return '**' + value + '**';
      case 'EM':
      case 'I': return '*' + value + '*';
      case 'LI': return (node.parentElement.tagName === 'OL' ? '1. ' : '- ') + value.trim() + '\n';
      case 'OL':
      case 'UL': return '\n' + value + '\n';
      case 'BLOCKQUOTE': return value.trim().split('\n').map(line => '> ' + line).join('\n') + '\n\n';
      case 'A': return node.dataset.noteId
        ? '[[' + (titles.get(node.dataset.noteId) || value) + ']]' : '[' + value + '](' + node.href + ')';
      default: return value;
    }
  };
  return plain(root).trim().replace(/\n{3,}/g, '\n\n');
}
