// Dados no iPhone, em IndexedDB.
// Uma atualização só pode ACRESCENTAR a MIGRACOES. Nunca apagar nem alterar uma migração já publicada.
const NOME = 'trilho';
const MIGRACOES = [
  db => {
    db.createObjectStore('config', { keyPath: 'id' });
    db.createObjectStore('dias', { keyPath: 'id' });
    for (const s of ['sessoes', 'candidaturas', 'recados', 'marcos', 'projetos']) db.createObjectStore(s, { keyPath: 'id' });
  },
  db => { for (const s of ['pesos', 'entregas', 'revisoes', 'pausas']) db.createObjectStore(s, { keyPath: 'id' }); },
];

let db = null;
const memoria = {};
const promessa = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });

async function ligar() {
  const pedido = indexedDB.open(NOME, MIGRACOES.length);
  pedido.onupgradeneeded = e => { for (let v = e.oldVersion; v < MIGRACOES.length; v++) MIGRACOES[v](pedido.result); };
  db = await promessa(pedido);
  db.onversionchange = () => { db.close(); location.reload(); }; // outra janela já tem uma versão mais recente
}
// Devolve false se este navegador não deixar guardar.
export async function abrir() {
  try { await ligar(); navigator.storage?.persist?.().catch(() => {}); return true; } catch (e) { console.error(e); return false; }
}
export async function todos(tabela) {
  if (!db) return Object.values(memoria[tabela] || {});
  return promessa(db.transaction(tabela).objectStore(tabela).getAll());
}
const tentar = (tabela, acao) => new Promise((ok, erro) => {
    const t = db.transaction(tabela, 'readwrite');
    acao(t.objectStore(tabela));
    t.oncomplete = () => ok(); t.onerror = t.onabort = () => erro(t.error);
  });
// O iPhone pode fechar a ligação com a app em segundo plano: volta a ligar e tenta outra vez.
async function escrever(tabela, acao) {
  try { await tentar(tabela, acao); } catch (e) { console.warn(e); await ligar(); await tentar(tabela, acao); }
}
export async function guardar(tabela, item) {
  if (!db) { (memoria[tabela] ||= {})[item.id] = item; return; }
  return escrever(tabela, s => s.put(item));
}
export async function apagar(tabela, id) {
  if (!db) { delete memoria[tabela]?.[id]; return; }
  return escrever(tabela, s => s.delete(id));
}
export const novoId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
