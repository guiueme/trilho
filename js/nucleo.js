// Estado em memória, gravação e peças comuns aos ecrãs.
import * as R from './regras.js';
import * as D from './dados.js';
import { estimar } from './planeador.js';

export const HABITOS = [
  { id: 'trabalho', nome: 'A trabalhar até às 10h30', ate: '10:30' },
  { id: 'caminhar', nome: 'Caminhar 25 min', tempo: true },
  { id: 'candidaturas', nome: 'Candidaturas 1h', tempo: true },
  { id: 'projeto', nome: 'Projeto da semana 1h', tempo: true, projeto: true },
  { id: 'foco', nome: 'Sem jogos nem scroll até às 13h', das: '13:00' },
  { id: 'casa', nome: 'Comer em casa', das: '13:00' },
  { id: 'refrigerantes', nome: 'Sem refrigerantes', das: '19:00' },
  { id: 'treino', nome: 'Treino ou alongar', tempo: true },
  { id: 'gosto', nome: 'Tempo a dois ou por gosto', das: '18:00' },
  { id: 'amanha', nome: 'Escolher a entrega de amanhã', das: '17:00' },
];
export const HUMORES = ['Em baixo', 'Assim-assim', 'Normal', 'Bem', 'Muito bem'];
export const TABELAS = ['sessoes', 'candidaturas', 'recados', 'marcos', 'projetos', 'pesos', 'entregas', 'revisoes', 'pausas', 'tarefas'];

export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const decimal = (n, casas = 1) => n.toLocaleString('pt-PT', { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const curta = d => R.porExtenso(d, { day: 'numeric', month: 'long' });

export const E = { config: null, dias: {}, hoje: R.diaDe(), percurso: null };
export function verDia() { const d = R.diaDe(); if (d === E.hoje) return false; E.hoje = d; return true; }

export async function carregar() {
  const guarda = await D.abrir();
  if (guarda === 'falhou') return guarda;
  for (const t of TABELAS) E[t] = await D.todos(t);
  E.recados.sort((a, b) => a.id.localeCompare(b.id));
  for (const d of await D.todos('dias')) E.dias[d.id] = d;
  const base = { id: 'geral', candidaturasObrigatorias: true, projeto: '', habitos: HABITOS, ganhas: [], objetivosPeso: [], ultimaCopia: null, trocosVistos: 0, plano: null, recadosPassados: false };
  E.config = { ...base, ...(await D.todos('config')).find(c => c.id === 'geral') };
  try { await passarRecados(); } catch (e) { console.error(e); } // fica para a próxima abertura
  return guarda;
}
// Os recados passam a tarefas, uma só vez. Os originais ficam guardados tal como estavam.
async function passarRecados() {
  if (E.config.recadosPassados) return;
  for (const [i, r] of E.recados.entries()) {
    if (E.tarefas.some(t => t.id === r.id)) continue;
    const t = novaTarefa({ texto: r.texto, min: estimar(r.texto), feita: r.riscado || null, criada: r.criado || E.hoje, ordem: i });
    t.id = r.id; E.tarefas.push(t);
    await D.guardar('tarefas', t);
  }
  E.config.recadosPassados = true;
  await D.guardar('config', E.config);
}
// mexida: último dia em que se mexeu na tarefa. Ao fim de 14 dias parada, a app pergunta o que fazer.
export const novaTarefa = x => ({ dia: null, hora: null, parte: null, repete: null, minDito: false, feita: null, adiada: null, criada: E.hoje, mexida: E.hoje, ordem: Date.now(), ...x });

// ---------- gravar ----------
export async function gravar(tabela, item) {
  try { await D.guardar(tabela, item); } catch (e) { console.error(e); aviso('Não foi possível guardar. Verifica se o iPhone tem espaço livre.'); }
}
export async function acrescentar(tabela, item) { const novo = { id: D.novoId(), ...item }; E[tabela].push(novo); await gravar(tabela, novo); return novo; }
// Substitui o registo com o mesmo id, ou cria-o.
export async function repor(tabela, item) { E[tabela] = E[tabela].filter(x => x.id !== item.id).concat(item); await gravar(tabela, item); }
export async function tirar(tabela, id) {
  E[tabela] = E[tabela].filter(x => x.id !== id);
  try { await D.apagar(tabela, id); } catch (e) { console.error(e); aviso('Não foi possível apagar.'); }
}
export const gravarDia = (d = E.hoje) => gravar('dias', dia(d));
export const gravarConfig = () => gravar('config', E.config);

// ---------- dias ----------
// Cada dia guarda o nível e a regra que tinha, para as correções não mudarem dias antigos.
const nivelEm = d => E.percurso?.semanas.find(s => s.segunda === R.segundaDe(d))?.nivel ?? R.NIVEL_INICIAL;
export function dia(d = E.hoje) {
  return E.dias[d] ||= { id: d, feitos: {}, minimos: {}, mau: false, folga: false, nivel: nivelEm(d), obrigatorias: E.config.candidaturasObrigatorias, descarrilei: [] };
}
export const candidaturasDe = d => E.candidaturas.filter(c => c.dia === d).length;
export const minimosDe = (d = E.hoje) => R.minimosFeitos(dia(d), candidaturasDe(d));
export function estado(d = E.hoje, nivel = nivelEm(d)) {
  const r = E.dias[d] || { feitos: {}, minimos: {} };
  return R.estadoDoDia(d, r, r.nivel ?? nivel, r.obrigatorias ?? E.config.candidaturasObrigatorias, candidaturasDe(d));
}
export function recalcular() {
  E.percurso = R.percurso({ hoje: E.hoje, pausas: E.pausas, ganhas: E.config.ganhas, cumprido: (d, n) => Boolean(E.dias[d]) && estado(d, n).cumprido });
  const h = E.dias[E.hoje];
  if (h && h.nivel !== E.percurso.nivel) { h.nivel = E.percurso.nivel; gravarDia(); return recalcular(); }
  const novas = E.percurso.semanas.filter(s => s.fechada && s.ganha && !E.config.ganhas.includes(s.segunda)).map(s => s.segunda);
  if (novas.length) { E.config.ganhas.push(...novas); gravarConfig(); }
}
export const aberta = () => E.sessoes.find(s => !s.fim);
export const habito = id => E.config.habitos.find(h => h.id === id);
export const candidaturasDaSemana = () => { const s = R.segundaDe(E.hoje); return E.candidaturas.filter(c => c.dia >= s && c.dia <= E.hoje).length; };
export async function marcar(id, valor, d = E.hoje) { dia(d).feitos[id] = valor; await gravarDia(d); }
export async function marcarMinimo(id, valor, d = E.hoje) { dia(d).minimos[id] = valor; await gravarDia(d); }

// ---------- peças ----------
export const anel = (acao, id, nome, feito, extra = '') =>
  `<button class="anel" data-a="${acao}" data-id="${id}" ${extra} aria-pressed="${Boolean(feito)}" aria-label="${esc(nome)}, feito"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg></button>`;
// comecar: mostra também o botão Comecei, nos passos com tempo.
export const linha = (h, acao, feito, extra, comecar) => `<li><span>${esc(h.nome)}</span>${comecar && h.tempo && !feito ? `<button class="ligacao" data-a="comecar" data-id="${h.id}" ${comecar === 'min' ? 'data-min="1"' : ''} aria-label="Comecei: ${esc(h.nome)}">Comecei</button>` : ''}${anel(acao, h.id, h.nome, feito, extra)}</li>`;
export const troca = (id, texto, nota, ligado, extra = '') => `<label class="troca"><span>${texto}${nota ? `<small>${nota}</small>` : ''}</span><input type="checkbox" id="${id}" ${extra} ${ligado ? 'checked' : ''}></label>`;
export const camposHumor = d => `<fieldset><legend>Como estou</legend><div class="humor">${HUMORES.map((h, i) => `<label><input type="radio" name="humor" value="${i + 1}" ${d.humor === i + 1 ? 'checked' : ''}><i style="--n:${i}"></i><span>${h}</span></label>`).join('')}</div></fieldset>
  <label>Uma coisa boa<input name="boa" maxlength="200" value="${esc(d.boa || '')}" autocomplete="off"></label>`;

// Cada ecrã regista aqui as suas ações, formulários e trocas.
export const ACOES = {}, FORMULARIOS = {}, TROCAS = {};

// ---------- folha e aviso ----------
export const folha = $('#folha');
export function abrirFolha(titulo, corpo) {
  $('#folha-titulo').textContent = titulo;
  $('#folha-corpo').innerHTML = corpo;
  if (!folha.open) folha.showModal();
  folha.scrollTop = 0;
}
export const fecharFolha = () => folha.open && folha.close();
folha.addEventListener('close', () => document.body.append($('#aviso')));
folha.addEventListener('click', e => { if (e.target === folha) fecharFolha(); });

let relogioAviso, anular = null;
export function limparAviso() { anular = null; $('#aviso').classList.remove('ver'); }
export async function desfazer() { const f = anular; limparAviso(); if (f) await f(); }
export function aviso(texto, comAnular = null) {
  anular = comAnular;
  (folha.open ? folha : document.body).append($('#aviso')); // por cima da folha, se estiver aberta
  $('#aviso').innerHTML = `<span>${esc(texto)}</span>${comAnular ? '<button data-a="anular">Anular</button>' : ''}`;
  $('#aviso').classList.add('ver');
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(limparAviso, 6000);
}

