const DB_NAME = 'lecture-et-apprentissage';
const TYPES = ['sources', 'folders'];
let connection;

const defaultFolders = [
  { id: 'f-management', title: 'Management', color: 'violet' },
  { id: 'f-economie', title: 'Économie', color: 'mint' },
  { id: 'f-revisions', title: 'Révisions concours', color: 'peach' },
];

const now = Date.now();
const examples = [
  {
    id: 'demo-agence', kind: 'wiki', title: 'Théorie de l’agence', folder: 'f-management',
    url: 'https://fr.wikipedia.org/wiki/Th%C3%A9orie_de_l%27agence',
    status: 'progress', updated: now,
    note: '<h2>La relation d’agence</h2><p>Le principal délègue une mission à un agent. Leurs intérêts peuvent diverger et l’agent dispose parfois de plus d’informations.</p><ul><li>Exemple à mobiliser : actionnaires et dirigeants.</li><li>Question de révision : comment le conseil réduit-il les coûts d’agence ?</li></ul><p><a data-note-id="demo-gouvernance" href="#carnet-demo-gouvernance">Voir la fiche Gouvernance d’entreprise</a></p>',
  },
  {
    id: 'demo-gouvernance', kind: 'note', title: 'Gouvernance d’entreprise', folder: 'f-revisions',
    status: 'review', updated: now - 1000,
    note: '<h2>À retenir</h2><p>La gouvernance organise les pouvoirs de décision et de contrôle au sein de l’entreprise.</p><p>Pour réviser : comparer le rôle du conseil, celui des actionnaires et celui de la direction.</p>',
  },
  {
    id: 'demo-inflation', kind: 'wiki', title: 'Inflation', folder: 'f-economie',
    url: 'https://fr.wikipedia.org/wiki/Inflation', status: 'todo', updated: now - 2000, note: '',
  },
];

function openDatabase() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const sources = request.result.createObjectStore('sources', { keyPath: 'id' });
      const folders = request.result.createObjectStore('folders', { keyPath: 'id' });
      examples.forEach(source => sources.add(source));
      defaultFolders.forEach(folder => folders.add(folder));
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Ferme les autres onglets de l’application.'));
  });
  return connection;
}

async function transaction(stores, mode, run) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || new Error('Écriture interrompue.'));
    try {
      run(tx, value => { result = value; });
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}

export function listRecords() {
  return transaction(TYPES, 'readonly', (tx, result) => {
    const records = {};
    result(records);
    for (const type of TYPES) {
      const request = tx.objectStore(type).getAll();
      request.onsuccess = () => { records[type] = request.result; };
    }
  });
}

export function addRecord(type, data) {
  return transaction(type, 'readwrite', tx => tx.objectStore(type).add(data));
}

export function patchRecord(type, id, changes) {
  return transaction(type, 'readwrite', (tx, result) => {
    const store = tx.objectStore(type);
    const request = store.get(id);
    request.onsuccess = () => {
      if (!request.result) return;
      const data = { ...request.result, ...changes };
      store.put(data);
      result(data);
    };
  });
}

export function removeSource(id) {
  return transaction('sources', 'readwrite', tx => tx.objectStore('sources').delete(id));
}

export function removeFolder(id) {
  return transaction(TYPES, 'readwrite', tx => {
    tx.objectStore('folders').delete(id);
    const request = tx.objectStore('sources').openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      if (cursor.value.folder === id) cursor.update({ ...cursor.value, folder: '' });
      cursor.continue();
    };
  });
}
