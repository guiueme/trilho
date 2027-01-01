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
  db => { db.createObjectStore('tarefas', { keyPath: 'id' }); },
];

let db = null;
const memoria = {};
// O iPhone pode deixar um pedido sem resposta: ao fim de 3 segundos conta como falhado.
const comLimite = p => Promise.race([p, new Promise((_, erro) => setTimeout(() => erro(new Error('sem resposta')), 3000))]);
const promessa = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });

async function ligar() {
  const pedido = indexedDB.open(NOME, MIGRACOES.length);
  pedido.onupgradeneeded = e => { for (let v = e.oldVersion; v < MIGRACOES.length; v++) MIGRACOES[v](pedido.result); };
  db = await comLimite(promessa(pedido));
  db.onversionchange = () => { db.close(); location.reload(); }; // outra janela já tem uma versão mais recente
}
// O que não se conseguiu gravar fica em localStorage até a base de dados voltar a responder.
const PENDENTES = 'trilho-pendentes', USADA = 'trilho-usada';
const local = { ler: k => { try { return localStorage.getItem(k); } catch { return null; } }, por: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
const pendentes = () => JSON.parse(local.ler(PENDENTES) || '{}');

// 'ok', 'memoria' (este navegador não deixa guardar) ou 'falhou' (há dados, mas agora não abrem).
export async function abrir() {
  for (let i = 0; i < 3; i++) {
    try {
      await ligar();
      await despachar();
      local.por(USADA, '1');
      navigator.storage?.persist?.().catch(() => {});
      return 'ok';
    } catch (e) { console.warn(e); }
  }
  if (local.ler(USADA)) return 'falhou';
  db = null; return 'memoria';
}
export async function todos(tabela) {
  if (!db) return Object.values(memoria[tabela] || {});
  return comLimite(promessa(db.transaction(tabela).objectStore(tabela).getAll()));
}
const tentar = (tabela, id, item) => comLimite(new Promise((ok, erro) => {
  const t = db.transaction(tabela, 'readwrite');
  if (item) t.objectStore(tabela).put(item); else t.objectStore(tabela).delete(id);
  t.oncomplete = () => ok(); t.onerror = t.onabort = () => erro(t.error);
}));
async function despachar() {
  const p = pendentes();
  for (const k in p) await tentar(p[k].tabela, p[k].id, p[k].item);
  if (Object.keys(p).length) local.por(PENDENTES, '{}');
}
// O iPhone pode fechar a ligação com a app em segundo plano: volta a ligar e tenta outra vez.
async function escrever(tabela, id, item) {
  if (!db) { const t = memoria[tabela] ||= {}; if (item) t[id] = item; else delete t[id]; return; }
  const p = pendentes(); // o que está à espera vai primeiro, para nunca passar por cima do mais recente
  const tudo = async () => { if (Object.keys(p).length) await despachar(); await tentar(tabela, id, item); };
  try { await tudo(); } catch (e) {
    console.warn(e);
    try { await ligar(); await tudo(); } catch (e2) {
      if (!local.por(PENDENTES, JSON.stringify({ ...pendentes(), [`${tabela}|${id}`]: { tabela, id, item } }))) throw e2;
    }
  }
}
export const guardar = (tabela, item) => escrever(tabela, item.id, item);
export const apagar = (tabela, id) => escrever(tabela, id, null);
export const novoId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
