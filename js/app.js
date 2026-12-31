import * as R from './regras.js';
import * as D from './dados.js';

const HABITOS = [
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
const HUMORES = ['Em baixo', 'Assim-assim', 'Normal', 'Bem', 'Muito bem'];
const ESQUECIDO = 3 * 3600e3; // acima disto, confirma o tempo ao acabar

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const E = { config: null, dias: {}, sessoes: [], candidaturas: [], recados: [], marcos: [], projetos: [] };
let hoje = R.diaDe();

// ---------- estado ----------
const dia = (d = hoje) => E.dias[d] ||= { id: d, feitos: {}, minimos: {}, mau: false, folga: false, nivel: E.config.nivel, descarrilei: [] };
const estado = () => R.estadoDoDia(hoje, dia(), dia().nivel, E.config.candidaturasObrigatorias);
const aberta = () => E.sessoes.find(s => !s.fim);
const habito = id => E.config.habitos.find(h => h.id === id);
const nesta = () => { const s = R.segundaDe(hoje); return E.candidaturas.filter(c => c.dia >= s && c.dia <= hoje).length; };

async function gravar(tabela, item) {
  try { await D.guardar(tabela, item); } catch (e) { console.error(e); aviso('Não foi possível guardar. Verifica se o iPhone tem espaço livre.'); }
}
const gravarDia = (d = hoje) => gravar('dias', dia(d));
const gravarConfig = () => gravar('config', E.config);
async function acrescentar(tabela, item) { const novo = { id: D.novoId(), ...item }; E[tabela].push(novo); await gravar(tabela, novo); return novo; }
async function tirar(tabela, id) {
  E[tabela] = E[tabela].filter(x => x.id !== id);
  try { await D.apagar(tabela, id); } catch (e) { console.error(e); aviso('Não foi possível apagar.'); }
}

// ---------- ecrã ----------
const anel = (acao, id, nome, feito) =>
  `<button class="anel" data-a="${acao}" data-id="${id}" aria-pressed="${Boolean(feito)}" aria-label="${esc(nome)}, feito"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg></button>`;

function desenharMarco() {
  const m = R.proximoMarco(E.marcos, hoje);
  const n = m && R.diasEntre(hoje, m.data);
  $('#marco').innerHTML = m
    ? `<strong>${n === 0 ? 'É hoje' : n === 1 ? 'Amanhã' : `${n} dias`}</strong><span>${n > 1 ? 'até ' : ''}${esc(m.nome)}</span>`
    : '<strong class="vazio">Próximo marco</strong><span class="sub">Adicionar nome e data</span>';
  // O sol acompanha a hora do dia.
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  const t = Math.min(1, Math.max(0, (h - 7) / 13));
  $('#sol').setAttribute('transform', `translate(${(250 + 78 * t).toFixed(0)} ${(150 - 72 * Math.sin(Math.PI * t)).toFixed(0)})`);
}

function trilhoDoDia(feitos, total) {
  const n = Math.max(total, feitos), v = 300 / n;
  return `<svg class="passos" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden="true">${Array.from({ length: n }, (_, i) =>
    `<path class="${i < feitos ? 'sim' : ''}" d="M${(i * v + 4).toFixed(1)} 7H${((i + 1) * v - 4).toFixed(1)}"/>`).join('')}</svg>`;
}

const relogio = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), d = n => String(n).padStart(2, '0'); return `${h ? `${h}:` : ''}${d(Math.floor(s / 60) % 60)}:${d(s % 60)}`; };

function grande(h, acao) {
  return `<div class="nome"><h1>${esc(h.nome)}</h1>${h.tempo ? anel(acao, h.id, h.nome, false) : ''}</div>
    <button class="botao" data-a="${h.tempo ? 'comecar' : acao}" data-id="${h.id}"${acao === 'minimo' ? ' data-min="1"' : ''}>${h.tempo ? 'Comecei' : 'Feito'}</button>`;
}
const linha = (h, acao, feito) => `<li><span>${esc(h.nome)}</span>${anel(acao, h.id, h.nome, feito)}</li>`;

function desenharAgora() {
  const d = dia(), s = aberta(), e = estado();
  let falta = d.mau ? R.MINIMOS.filter(m => !d.minimos[m.id]) : R.proximos(E.config.habitos, d.feitos);
  const acao = d.mau ? 'minimo' : 'marcar';
  let html = '';
  if (s) {
    falta = falta.filter(h => !(h.id === s.habito && Boolean(s.minimo) === d.mau && s.dia === hoje));
    html = `<p class="sub">A decorrer</p><h1>${esc(s.nome)}</h1>
      <p class="tempo" id="tempo" role="timer">${relogio(Date.now() - s.inicio)}</p>
      ${s.comProjeto ? `<button class="ligacao" data-a="projetos">${s.projeto ? `Projeto: ${esc(s.projeto)}` : 'Escolher o projeto'}</button>` : ''}
      <button class="botao" data-a="acabar">Acabei</button>
      <button class="ligacao" data-a="cancelar">Cancelar, não comecei</button>`;
  } else if (falta.length) {
    html = `<p class="sub">${d.mau ? 'Hoje chega isto' : 'Agora'}</p>${grande(falta[0], acao)}`;
    falta = falta.slice(1);
  } else {
    html = `<h1>${d.mau ? 'Dia cumprido.' : 'Está tudo feito.'}</h1><p class="sub">${d.mau ? 'O mínimo está feito. O resto do dia é para descansar.' : 'Os 10 hábitos de hoje estão marcados.'}</p>`;
  }
  const lista = falta.slice(0, 2);
  $('#agora').innerHTML = html + (lista.length ? `<ul class="lista">${lista.map(h => linha(h, acao, false)).join('')}</ul>` : '');

  const feitosMin = R.MINIMOS.filter(m => d.minimos[m.id]).length;
  const texto = d.mau ? (e.cumprido ? 'Dia cumprido' : `${feitosMin} de 3 na versão mínima`)
    : e.cumprido ? 'Dia cumprido'
      : e.feitos >= e.alvo ? `Falta ${esc(habito('candidaturas').nome)} para cumprir o dia`
        : `${e.feitos} de ${e.alvo} para cumprir o dia`;
  $('#progresso').innerHTML = `${d.mau ? trilhoDoDia(e.cumprido ? 3 : feitosMin, 3) : trilhoDoDia(e.feitos, e.alvo)}<p>${texto}</p>
    <button class="ligacao" data-a="${d.mau ? 'normal' : 'lista'}">${d.mau ? 'Voltar ao dia normal' : 'Ver a lista toda'}</button>`;
  $('#acoes').innerHTML = `<button data-a="candidatura">+1 candidatura<small>${nesta()} de ${R.META_CANDIDATURAS} esta semana</small></button>${d.mau ? '' : '<button data-a="descarrilei">Descarrilei</button>'}`;
  $('#acoes').classList.toggle('uma', d.mau);
}

function desenharRecados() {
  const lista = E.recados.filter(r => !r.riscado || r.riscado === hoje);
  $('#recados').innerHTML = lista.map(r => `<li class="${r.riscado ? 'riscado' : ''}"><span>${esc(r.texto)}</span>${anel('riscar', r.id, r.texto, r.riscado)}</li>`).join('');
}
function desenharFecho() {
  const d = dia();
  $('#fecho').innerHTML = d.fechado
    ? `<p><b>Dia fechado.</b> ${d.humor ? `Como estou: ${HUMORES[d.humor - 1].toLowerCase()}.` : ''}</p>${d.boa ? `<p>${esc(d.boa)}</p>` : ''}<button class="ligacao" data-a="fechar">Corrigir</button>`
    : '<button class="botao leve" data-a="fechar">Fechar o dia</button>';
}
function desenhar() {
  $('#data').textContent = R.porExtenso(hoje) + (hoje < R.INICIO ? ' (ensaio)' : dia().folga ? ' (folga)' : '');
  desenharMarco(); desenharAgora(); desenharRecados(); desenharFecho();
}

// ---------- folha e aviso ----------
const folha = $('#folha');
function abrirFolha(titulo, corpo) {
  $('#folha-titulo').textContent = titulo;
  $('#folha-corpo').innerHTML = corpo;
  if (!folha.open) folha.showModal();
  folha.scrollTop = 0;
}
const fecharFolha = () => folha.open && folha.close();
folha.addEventListener('click', e => { if (e.target === folha) fecharFolha(); });

let relogioAviso, anular = null;
function aviso(texto, desfazer = null) {
  anular = desfazer;
  $('#aviso').innerHTML = `<span>${esc(texto)}</span>${desfazer ? '<button data-a="anular">Anular</button>' : ''}`;
  $('#aviso').classList.add('ver');
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => { $('#aviso').classList.remove('ver'); anular = null; }, 6000);
}

const FOLHAS = {
  lista() {
    const d = dia();
    abrirFolha('Hoje', `<ul class="lista">${E.config.habitos.map(h => linha(h, 'marcar-lista', d.feitos[h.id])).join('')}</ul>
      <label class="troca"><span>Hoje é folga<small>Baixa o objetivo em 2 hábitos.</small></span><input type="checkbox" id="folga" ${d.folga ? 'checked' : ''}></label>
      <button class="ligacao" data-a="editar">Editar os hábitos</button>`);
  },
  editar() {
    abrirFolha('Editar os hábitos', `<ul class="lista">${E.config.habitos.map((h, i) => `<li><button class="texto" data-a="editar-um" data-id="${h.id}">${esc(h.nome)}</button>
      <button class="mover" data-a="subir" data-id="${h.id}" aria-label="Subir ${esc(h.nome)}" ${i ? '' : 'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 14l6-6 6 6"/></svg></button></li>`).join('')}</ul>
      <label class="troca"><span>Candidaturas obrigatórias<small>Nos dias úteis, o dia só fica cumprido com este hábito.</small></span><input type="checkbox" id="obrigatorias" ${E.config.candidaturasObrigatorias ? 'checked' : ''}></label>`);
  },
  editarUm(id) {
    const h = habito(id);
    abrirFolha('Editar hábito', `<form data-f="habito" data-id="${id}"><label>Nome<input name="nome" value="${esc(h.nome)}" required maxlength="60" autocomplete="off"></label>
      <div class="par"><label>Mostrar a partir das<input type="time" name="das" value="${h.das || ''}"></label><label>Mostrar até às<input type="time" name="ate" value="${h.ate || ''}"></label></div>
      <p class="sub">Fora destas horas, o hábito passa para o fim da lista. As horas são opcionais.</p>
      <label class="troca"><span>Usar Comecei e Acabei</span><input type="checkbox" name="tempo" ${h.tempo ? 'checked' : ''}></label>
      <button class="botao">Guardar</button></form>`);
  },
  marcos() {
    const lista = [...E.marcos].sort((a, b) => a.data.localeCompare(b.data)).filter(m => m.data >= hoje);
    abrirFolha('Marcos', `${lista.length ? `<ul class="lista">${lista.map(m => `<li><span>${esc(m.nome)}<small>${R.porExtenso(m.data, { day: 'numeric', month: 'long', year: 'numeric' })}</small></span><button class="ligacao" data-a="apagar-marco" data-id="${m.id}" aria-label="Apagar ${esc(m.nome)}">Apagar</button></li>`).join('')}</ul>` : '<p class="sub">O marco mais próximo aparece no topo do ecrã, com os dias que faltam.</p>'}
      <form data-f="marco"><label>Nome<input name="nome" required maxlength="60" autocomplete="off"></label><label>Data<input type="date" name="data" min="${hoje}" required></label><button class="botao">Adicionar marco</button></form>`);
  },
  projetos() {
    abrirFolha('Projeto', `${E.projetos.length ? `<ul class="lista">${E.projetos.map(p => `<li><button class="texto" data-a="usar-projeto" data-id="${p.id}">${esc(p.nome)}</button></li>`).join('')}</ul>` : ''}
      <form data-f="projeto"><label>Novo projeto<input name="nome" required maxlength="60" autocomplete="off"></label><button class="botao">Usar este projeto</button></form>`);
  },
  candidatura(c) {
    abrirFolha('Candidatura somada', `<p>${nesta()} de ${R.META_CANDIDATURAS} esta semana.</p><form data-f="candidatura" data-id="${c.id}"><label>Empresa ou nota (opcional)<input name="nota" maxlength="120" autocomplete="off"></label>
      <button class="botao">Guardar</button></form><button class="ligacao" data-a="anular-candidatura" data-id="${c.id}">Anular esta candidatura</button>`);
  },
  descarrilei() {
    abrirFolha('O que aconteceu?', `<div class="opcoes">${Object.entries(DESVIOS).map(([id, d]) => `<button data-a="desvio" data-id="${id}">${d.nome}</button>`).join('')}</div>`);
  },
  tempo(s) {
    abrirFolha('Quanto tempo foi?', `<p>O relógio está ligado há mais de 3 horas. Escreve os minutos que fizeste.</p><form data-f="tempo"><label>Minutos<input name="min" type="number" inputmode="numeric" min="1" max="${Math.floor((Date.now() - s.inicio) / 60e3)}" required></label><button class="botao">Guardar</button></form>`);
  },
  fechar() {
    const d = dia(), falta = E.config.habitos.filter(h => !d.feitos[h.id]);
    const minimos = R.MINIMOS.filter(m => !d.minimos[m.id]);
    const itens = d.mau ? minimos.map(h => linha(h, 'minimo-fecho', false)) : falta.map(h => linha(h, 'marcar-fecho', false));
    abrirFolha('Fechar o dia', `${itens.length ? `<p class="sub">Fizeste mais algum?</p><ul class="lista">${itens.join('')}</ul>` : ''}
      <form data-f="fechar"><fieldset><legend>Como estou</legend><div class="humor">${HUMORES.map((h, i) => `<label><input type="radio" name="humor" value="${i + 1}" ${d.humor === i + 1 ? 'checked' : ''}><i style="--n:${i}"></i><span>${h}</span></label>`).join('')}</div></fieldset>
      <label>Uma coisa boa<input name="boa" maxlength="200" value="${esc(d.boa || '')}" autocomplete="off"></label><button class="botao">Fechar o dia</button></form>`);
  },
};

const DESVIOS = {
  manha: { nome: 'Perdi a manhã', texto: h => `O dia começa agora. Faz só o próximo passo: <b>${h}</b>.`, comecar: true },
  jogo: { nome: 'Abri um jogo', texto: () => 'Fecha o jogo, deixa o telemóvel noutra divisão e anda 10 minutos.' },
  apetece: { nome: 'Não me apetece', texto: h => `Faz só 5 minutos: <b>${h}</b>. Depois decides se continuas.`, comecar: true },
  comida: { nome: 'Ia encomendar comida', texto: () => 'Bebe um copo de água e abre o frigorífico. Ovos, massa ou uma sopa contam como comer em casa.' },
  mau: { nome: 'Dia mau' },
};

// ---------- ações ----------
async function marcar(id, valor, d = hoje) { dia(d).feitos[id] = valor; await gravarDia(d); }
async function marcarMinimo(id, valor, d = hoje) { dia(d).minimos[id] = valor; await gravarDia(d); }

async function comecar(id, minimo) {
  if (aberta()) return aviso('Já tens um passo a decorrer. Acaba esse primeiro.');
  const h = minimo ? R.MINIMOS.find(m => m.id === id) : habito(id);
  const usaProjeto = Boolean(h.projeto);
  await acrescentar('sessoes', { dia: hoje, habito: id, minimo: Boolean(minimo), nome: h.nome, comProjeto: usaProjeto, projeto: usaProjeto ? E.config.projeto || '' : '', inicio: Date.now(), fim: null });
}
async function acabar(s, fim = Date.now()) {
  s.fim = fim; await gravar('sessoes', s);
  const antes = s.minimo ? dia(s.dia).minimos[s.habito] : dia(s.dia).feitos[s.habito];
  const por = v => s.minimo ? marcarMinimo(s.habito, v, s.dia) : marcar(s.habito, v, s.dia);
  await por(true);
  const min = Math.round((s.fim - s.inicio) / 60e3);
  aviso(`${s.nome}: ${min < 1 ? 'menos de 1 min' : `${min} min`}.`, async () => { s.fim = null; await gravar('sessoes', s); await por(Boolean(antes)); });
}

const ACOES = {
  marcos: () => FOLHAS.marcos(), lista: () => FOLHAS.lista(), editar: () => FOLHAS.editar(), projetos: () => FOLHAS.projetos(),
  fechar: () => FOLHAS.fechar(), descarrilei: () => FOLHAS.descarrilei(), 'fechar-folha': fecharFolha,
  'editar-um': id => FOLHAS.editarUm(id),
  async marcar(id) { await marcar(id, true); aviso(`${habito(id).nome}: feito.`, () => marcar(id, false)); },
  async minimo(id) { await marcarMinimo(id, true); aviso('Feito.', () => marcarMinimo(id, false)); },
  async 'marcar-lista'(id, b) { const v = !dia().feitos[id]; await marcar(id, v); b.setAttribute('aria-pressed', v); },
  async 'marcar-fecho'(id, b) { const v = !dia().feitos[id]; await marcar(id, v); b.setAttribute('aria-pressed', v); },
  async 'minimo-fecho'(id, b) { const v = !dia().minimos[id]; await marcarMinimo(id, v); b.setAttribute('aria-pressed', v); },
  async comecar(id, b) { await comecar(id, b.dataset.min); fecharFolha(); },
  async acabar() { const s = aberta(); if (!s) return; if (Date.now() - s.inicio > ESQUECIDO) FOLHAS.tempo(s); else await acabar(s); },
  async cancelar() { const s = aberta(); if (!s) return; await tirar('sessoes', s.id); aviso('Tempo cancelado.', async () => { E.sessoes.push(s); await gravar('sessoes', s); }); },
  async candidatura() {
    const c = await acrescentar('candidaturas', { dia: hoje, quando: Date.now(), nota: '' });
    if (dia().mau && !dia().minimos.candidatura) { c.marcouMinimo = true; await gravar('candidaturas', c); await marcarMinimo('candidatura', true); }
    FOLHAS.candidatura(c);
  },
  async 'anular-candidatura'(id) {
    const c = E.candidaturas.find(x => x.id === id);
    await tirar('candidaturas', id);
    if (c?.marcouMinimo) await marcarMinimo('candidatura', false, c.dia);
    fecharFolha();
  },
  async riscar(id) { const r = E.recados.find(x => x.id === id); r.riscado = r.riscado ? null : hoje; await gravar('recados', r); },
  async 'apagar-marco'(id) { const m = E.marcos.find(x => x.id === id); await tirar('marcos', id); fecharFolha(); aviso(`${m.nome}: apagado.`, async () => { E.marcos.push(m); await gravar('marcos', m); }); },
  async 'usar-projeto'(id) { await usarProjeto(E.projetos.find(p => p.id === id).nome); },
  async subir(id) {
    const h = E.config.habitos, i = h.findIndex(x => x.id === id);
    if (i > 0) [h[i - 1], h[i]] = [h[i], h[i - 1]];
    await gravarConfig(); FOLHAS.editar(); $(`[data-a=subir][data-id="${id}"]`)?.focus();
  },
  async desvio(id) {
    dia().descarrilei.push({ id, quando: Date.now() });
    if (id === 'mau') { dia().mau = true; await gravarDia(); fecharFolha(); return; }
    await gravarDia();
    const d = DESVIOS[id], h = R.proximos(E.config.habitos, dia().feitos)[0];
    const comBotao = d.comecar && h?.tempo && !aberta();
    abrirFolha(d.nome, `<p class="passo">${h || !d.comecar ? d.texto(h ? esc(h.nome) : '') : 'Já fizeste tudo o que havia para hoje. Podes descansar.'}</p>
      <button class="botao" data-a="${comBotao ? 'comecar' : 'fechar-folha'}" data-id="${h?.id || ''}">${comBotao ? 'Comecei' : 'Vou fazer isto'}</button>`);
  },
  async normal() { dia().mau = false; await gravarDia(); },
  async anular() { const f = anular; anular = null; $('#aviso').classList.remove('ver'); if (f) await f(); },
  em_breve: () => aviso('Este ecrã é construído depois de aprovares o Hoje.'),
};
async function usarProjeto(nome) {
  E.config.projeto = nome; await gravarConfig();
  const s = aberta(); if (s) { s.projeto = nome; await gravar('sessoes', s); }
  fecharFolha();
}

const FORMULARIOS = {
  async recado(f) { const t = f.texto.value.trim(); if (!t) return; f.reset(); await acrescentar('recados', { texto: t, criado: hoje, riscado: null }); },
  async marco(f) { const nome = f.nome.value.trim(); if (!nome) return; await acrescentar('marcos', { nome, data: f.data.value }); fecharFolha(); },
  async projeto(f) {
    const nome = f.nome.value.trim(); if (!nome) return;
    if (!E.projetos.some(p => p.nome === nome)) await acrescentar('projetos', { nome });
    await usarProjeto(nome);
  },
  async candidatura(f) { const c = E.candidaturas.find(x => x.id === f.dataset.id); c.nota = f.nota.value.trim(); await gravar('candidaturas', c); fecharFolha(); },
  async habito(f) {
    const h = habito(f.dataset.id), nome = f.nome.value.trim(); if (!nome) return;
    Object.assign(h, { nome, das: f.das.value, ate: f.ate.value, tempo: f.tempo.checked });
    await gravarConfig(); FOLHAS.editar();
  },
  async tempo(f) { const s = aberta(); if (s) await acabar(s, s.inicio + Number(f.min.value) * 60e3); fecharFolha(); },
  async fechar(f) {
    Object.assign(dia(), { humor: Number(f.humor.value) || null, boa: f.boa.value.trim(), fechado: Date.now() });
    await gravarDia(); fecharFolha();
  },
};

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  verDia();
  await ACOES[b.dataset.a]?.(b.dataset.id, b);
  desenhar();
});
document.addEventListener('submit', async e => {
  e.preventDefault(); verDia();
  await FORMULARIOS[e.target.dataset.f]?.(e.target);
  desenhar();
});
document.addEventListener('change', async e => {
  if (e.target.id === 'folga') { dia().folga = e.target.checked; await gravarDia(); desenhar(); }
  if (e.target.id === 'obrigatorias') { E.config.candidaturasObrigatorias = e.target.checked; await gravarConfig(); desenhar(); }
});

function verDia() { const d = R.diaDe(); if (d === hoje) return false; hoje = d; return true; }
let minuto = -1;
function bater() {
  const s = aberta();
  if (s && $('#tempo')) $('#tempo').textContent = relogio(Date.now() - s.inicio);
  const m = new Date().getMinutes();
  if (m !== minuto && !folha.open) { minuto = m; verDia(); if (!$('#agora').contains(document.activeElement)) desenhar(); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (verDia()) fecharFolha(); desenhar(); } });
// Mantém a folha acima do teclado do iPhone.
visualViewport?.addEventListener('resize', () => document.documentElement.style.setProperty('--teclado', `${Math.max(0, innerHeight - visualViewport.height)}px`));

const guarda = await D.abrir();
for (const t of ['sessoes', 'candidaturas', 'recados', 'marcos', 'projetos']) E[t] = await D.todos(t);
E.recados.sort((a, b) => a.id.localeCompare(b.id));
for (const d of await D.todos('dias')) E.dias[d.id] = d;
const base = { id: 'geral', nivel: R.NIVEL_INICIAL, candidaturasObrigatorias: true, projeto: '', habitos: HABITOS };
E.config = { ...base, ...(await D.todos('config')).find(c => c.id === 'geral') };
desenhar();
setInterval(bater, 1000);
if (!guarda) $('#sem-dados').hidden = false;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(e => console.info('Sem modo offline:', e.message));
// Em ecrãs largos (Mac) mostra mais serra, em vez de a ampliar.
const largo = matchMedia('(min-width:560px)');
const ajustarSerra = () => $('.serra').setAttribute('viewBox', largo.matches ? '-60 0 520 270' : '0 0 393 270');
largo.addEventListener('change', ajustarSerra); ajustarSerra();
