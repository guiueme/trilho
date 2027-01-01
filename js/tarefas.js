import * as R from './regras.js';
import { entregaAtual } from './semana.js';
import * as P from './planeador.js';
import { $, E, ACOES, FORMULARIOS, abrirFolha, acrescentar, anel, aviso, curta as dataCurta, dia, esc, estado, fecharFolha, gravar, gravarConfig, habito, novaTarefa, repor, tirar } from './nucleo.js';

const agoraMin = () => { const d = new Date(); return R.minutos(`${d.getHours()}:${d.getMinutes()}`); };
const reservas = () => (dia().mau || R.emPausa(E.hoje, E.pausas) ? [] : P.reservasDe(dia().feitos, estado().util));
const tarefa = id => E.tarefas.find(t => t.id === id);
export const duracao = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
export const quantas = () => { const n = P.porDespachar(E.tarefas, E.hoje).length; return n ? `${n} por despachar` : 'Tudo despachado'; };

// ---------- plano do dia ----------
// Fica guardado, para as tarefas não mudarem de sítio. As novas entram onde cabem.
export async function arrumar(recomecar = false) {
  const p = E.config.plano, atual = !recomecar && p?.dia === E.hoje ? p : null;
  const novo = P.planear({ tarefas: E.tarefas, hoje: E.hoje, agora: agoraMin(), reservas: reservas(), anterior: atual || undefined });
  for (const t of E.tarefas) if (t.feita === E.hoje && p?.dia === E.hoje && p.partes[t.id]) novo.partes[t.id] = p.partes[t.id];
  if (atual && JSON.stringify([novo.partes, novo.fora]) === JSON.stringify([atual.partes, atual.fora])) return;
  E.config.plano = { dia: E.hoje, ...novo }; await gravarConfig();
}
const planoDeHoje = () => (E.config.plano?.dia === E.hoje ? E.config.plano : { partes: {}, fora: [] });
const soltar = id => { const p = E.config.plano; if (p) { delete p.partes[id]; p.fora = p.fora.filter(x => x !== id); } };
const partesDeHoje = () => P.mostrar({ plano: planoDeHoje(), tarefas: E.tarefas.filter(t => !t.feita || t.feita === E.hoje), hoje: E.hoje, agora: agoraMin(), reservas: reservas() });

// ---------- linhas ----------
const REPETE = { dia: 'todos os dias', uteis: 'dias úteis', semana: 'todas as semanas', mes: 'todos os meses' };
function quando(d) {
  const n = R.diasEntre(E.hoje, d);
  return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n > 1 && n < 7 ? R.porExtenso(d, { weekday: 'long' }).replace('-feira', '') : dataCurta(d);
}
function nota(t, comDia) {
  const l = [];
  if (comDia && t.dia && !t.feita) l.push(t.dia < E.hoje ? `era para ${dataCurta(t.dia)}` : quando(t.dia));
  if (comDia && !t.dia && t.adiada > E.hoje) l.push(`volta ${quando(t.adiada)}`);
  if (t.hora && (t.dia === E.hoje || comDia)) l.push(t.hora.replace(/^0/, ''));
  l.push(duracao(t.min));
  if (t.repete) l.push(REPETE[t.repete]);
  return l.join(', ');
}
const linhaTarefa = (t, editavel, comDia) => `<li class="${t.feita ? 'riscado' : ''}">${editavel
  ? `<button class="texto" data-a="editar-tarefa" data-id="${t.id}"><span>${esc(t.texto)}</span><small>${nota(t, comDia)}</small></button>`
  : `<span>${esc(t.texto)}<small>${nota(t, comDia)}</small></span>`}${anel('despachar', t.id, t.texto, t.feita)}</li>`;

// No ecrã Hoje mostra só tarefas. No ecrã Tarefas mostra também o tempo protegido e os blocos.
export function htmlPartes(completo) {
  const mau = dia().mau, partes = partesDeHoje();
  return partes.map(p => {
    const itens = p.itens.filter(i => (completo || i.tipo !== 'protegido') && (!mau || i.tipo === 'hora'));
    if (!itens.length) return '';
    return `<h3 class="parte">${p.nome}</h3><ul class="lista">${itens.map(i => {
      if (i.tipo === 'protegido') return `<li class="protegido"><span>${esc(habito(i.habito).nome)}<small>Tempo protegido${habito(i.habito).projeto && entregaAtual() ? `: ${esc(entregaAtual().oque)}` : ''}</small></span></li>`;
      const l = i.tarefas.map(t => linhaTarefa(t, completo)).join('');
      return completo && i.tarefas.length > 1 ? `<li class="bloco"><p class="sub">Seguidas, ${duracao(i.min)}</p><ul class="lista">${l}</ul></li>` : l;
    }).join('')}</ul>`;
  }).join('');
}
export function desenharTarefasHoje() {
  const p = planoDeHoje(), ativas = P.porDespachar(E.tarefas, E.hoje), ha = ativas.length, mau = dia().mau;
  let html = htmlPartes(false);
  // Com pouco ou nada no plano (por exemplo à noite), mostra também as últimas da lista.
  const lista = ativas.filter(t => !p.partes[t.id]).sort((a, b) => b.ordem - a.ordem);
  if (!mau && lista.length && ha - lista.length < 3) html += `<h3 class="parte">Na lista</h3><ul class="lista">${lista.slice(0, 5).map(t => linhaTarefa(t, false, true)).join('')}</ul>`;
  $('#n-tarefas').textContent = quantas();
  $('#tarefas-hoje').innerHTML = html || `<p class="sub">${mau && ha ? 'Hoje as tarefas podem esperar.' : 'Escreve o que tens para fazer.'}</p>`;
}

// ---------- ecrã Tarefas ----------
export function desenharTarefas() {
  const p = planoDeHoje(), parada = P.paradas(E.tarefas, E.hoje)[0], plano = htmlPartes(true);
  const ativas = P.porDespachar(E.tarefas, E.hoje), lista = ativas.filter(t => !p.partes[t.id] || (dia().mau && !t.hora)).sort((a, b) => (a.dia || '9').localeCompare(b.dia || '9') || a.ordem - b.ordem);
  const depois = E.tarefas.filter(t => !t.feita && P.futura(t, E.hoje)), data = t => (t.adiada > (t.dia || '') ? t.adiada : t.dia);
  const feitas = E.tarefas.filter(t => t.feita === E.hoje && !p.partes[t.id]), minutos = ativas.filter(t => p.partes[t.id]).reduce((n, t) => n + t.min, 0);
  const grupo = (titulo, l, comDia) => (l.length ? `<section><h2>${titulo}</h2><ul class="lista">${l.map(t => linhaTarefa(t, true, comDia)).join('')}</ul></section>` : '');
  $('#e-tarefas').innerHTML = `<h1>${quantas()}</h1><p class="sub">${minutos && !dia().mau ? `${duracao(minutos)} de tarefas no plano de hoje.` : ativas.length ? 'Nenhuma está no plano de hoje.' : 'Escreve o que tens na cabeça. Eu arrumo pelo dia.'}</p>
    <button class="botao" data-a="adicionar">Adicionar tarefas</button>
    ${parada ? `<div class="nota parada"><p><b>${esc(parada.texto)}</b></p><p>${P.perdida(parada, E.hoje) ? `Estava marcada para ${R.diasEntre(parada.dia, E.hoje) === 1 ? 'ontem' : dataCurta(parada.dia)}.` : `Está na lista há ${R.diasEntre(parada.mexida, E.hoje)} dias.`} O que fazemos?</p><div><button data-a="parada-fazer" data-id="${parada.id}">Fazer hoje</button><button data-a="parada-adiar" data-id="${parada.id}">Adiar</button><button data-a="apagar-tarefa" data-id="${parada.id}">Apagar</button></div></div>` : ''}
    ${plano ? `<section><h2>Plano de hoje</h2>${plano}</section>` : ''}
    ${grupo('Na lista', lista, true)}${grupo('Mais à frente', depois.sort((a, b) => data(a).localeCompare(data(b)) || (a.hora || '').localeCompare(b.hora || '')), true)}${grupo('Feitas hoje', feitas)}`;
}

// ---------- mudar ----------
// As palavras escritas viram tarefas. Devolve as que criou.
async function criar(linhas) {
  const novas = [];
  for (const [i, l] of linhas.entries()) {
    const t = P.interpretar(l, E.hoje, agoraMin(), E.tarefas);
    if (t.repete === 'mes') t.ancora = t.dia;
    novas.push(await acrescentar('tarefas', novaTarefa({ ...t, ordem: Date.now() + i / 1000 })));
  }
  await arrumar();
  return novas;
}
function dizer(novas) {
  const hoje = novas.filter(t => planoDeHoje().partes[t.id]).length, t = novas[0];
  const onde = t.dia > E.hoje ? quando(t.dia) : P.PARTES.find(p => p.id === planoDeHoje().partes[t.id])?.nome.toLowerCase();
  const sitio = t.hora ? `${t.dia > E.hoje ? `${quando(t.dia)}, ` : ''}${t.hora.replace(/^0/, '')}` : onde ? (t.dia > E.hoje ? onde : `hoje, ${onde}`) : 'na lista';
  aviso(novas.length === 1 ? `Guardada: ${sitio}, ${duracao(t.min)}.` : `${novas.length} tarefas guardadas. ${hoje ? `${hoje} para hoje.` : 'Ficam na lista.'}`,
    async () => { for (const x of novas) { soltar(x.id); await tirar('tarefas', x.id); } });
}
async function despachar(t) {
  if (t.feita) {
    t.feita = null; await gravar('tarefas', t);
    const seguinte = t.seguinte && tarefa(t.seguinte);
    if (seguinte && !seguinte.feita) await tirar('tarefas', seguinte.id);
    return;
  }
  t.feita = E.hoje;
  if (t.repete) {
    const prox = P.proximaVez(t, E.hoje), raiz = t.raiz || t.id;
    t.seguinte = `${raiz}@${prox}`;
    if (!tarefa(t.seguinte)) await repor('tarefas', { ...t, id: t.seguinte, raiz, dia: prox, feita: null, seguinte: null, adiada: null, mexida: E.hoje });
  }
  await gravar('tarefas', t);
  aviso(`${t.texto}: feita.${t.repete ? ` Volta ${quando(t.seguinte.split('@')[1])}.` : ''}`, () => despachar(t));
}
// As prioridades da revisão passam a tarefas de segunda-feira. Ao corrigir a revisão, só muda o que mudou.
export async function passarPrioridades(semana, novas, antigas) {
  const segunda = R.somarDias(semana, 7); let n = 0;
  for (const [i, texto] of novas.entries()) {
    const id = `${semana}~p${i}`, t = tarefa(id);
    if (texto === (antigas[i] || '') || t?.feita) continue;
    soltar(id);
    if (!texto) { if (t) await tirar('tarefas', id); continue; }
    await repor('tarefas', t ? { ...t, texto, mexida: E.hoje } : novaTarefa({ id, texto, min: P.estimar(texto, E.tarefas), dia: segunda > E.hoje ? segunda : null }));
    n++;
  }
  await arrumar();
  return n;
}
async function mudar(t, x) { Object.assign(t, x, { mexida: E.hoje }); soltar(t.id); await gravar('tarefas', t); await arrumar(); }

const PARTE = [['', 'Tanto faz'], ...P.PARTES.map(p => [p.id, p.nome])];
const opcoes = (l, v) => l.map(([id, nome]) => `<option value="${id}" ${id === (v || '') ? 'selected' : ''}>${nome}</option>`).join('');
let vistas = [];
function folha15() {
  const t = P.curta(E.tarefas, E.hoje, vistas), outras = P.porDespachar(E.tarefas, E.hoje).filter(x => x.min <= P.CURTA && x.id !== t?.id).length;
  if (!t) return abrirFolha('Tenho 15 minutos', '<p class="passo">Não tens tarefas curtas. Anda 10 minutos ou descansa.</p><button class="botao" data-a="fechar-folha">Está bem</button>');
  if (vistas.includes(t.id)) vistas = [];
  vistas.push(t.id);
  abrirFolha('Tenho 15 minutos', `<p class="passo"><b>${esc(t.texto)}</b><small>${nota(t)}</small></p><button class="botao" data-a="despachar-15" data-id="${t.id}">Feito</button>${outras ? '<button class="ligacao" data-a="outra15">Mostrar outra</button>' : ''}`);
}

Object.assign(ACOES, {
  adicionar() {
    abrirFolha('Adicionar tarefas', `<form data-f="tarefas"><label>Uma por linha<textarea id="novas" name="texto" rows="5" maxlength="4000" autocapitalize="sentences"></textarea></label>
      <p class="sub">Podes juntar o dia, a hora ou a duração: "jantar sexta às 20h", "ler 20 min", "lixo todas as terças".</p><button class="botao">Guardar</button></form>`);
    $('#novas').focus();
  },
  'editar-tarefa'(id) {
    const t = tarefa(id);
    abrirFolha('Editar tarefa', `<form data-f="editar-tarefa" data-id="${id}"><label>O que é<input name="texto" required maxlength="200" value="${esc(t.texto)}" autocomplete="off"></label>
      <div class="par"><label>Dia<input type="date" name="dia" value="${t.dia || ''}"></label><label>Hora<input type="time" name="hora" value="${t.hora || ''}"></label></div>
      <div class="par"><label>Minutos<input type="number" inputmode="numeric" name="min" min="1" max="600" required value="${t.min}"></label><label>Parte do dia<select name="parte">${opcoes(PARTE, t.parte)}</select></label></div>
      <label>Repetir<select name="repete">${opcoes([['', 'Não'], ['dia', 'Todos os dias'], ['uteis', 'Dias úteis'], ['semana', 'Todas as semanas'], ['mes', 'Todos os meses']], t.repete)}</select></label>
      <button class="botao">Guardar</button></form><button class="ligacao" data-a="apagar-tarefa" data-id="${id}">Apagar a tarefa</button>`);
  },
  async 'apagar-tarefa'(id) {
    const t = tarefa(id); soltar(id); await tirar('tarefas', id); fecharFolha();
    aviso('Tarefa apagada.', async () => { await repor('tarefas', t); await arrumar(); });
  },
  async despachar(id) { await despachar(tarefa(id)); },
  async 'despachar-15'(id) { fecharFolha(); const t = tarefa(id); if (!t.feita) await despachar(t); },
  tenho15() { vistas = []; folha15(); }, outra15: folha15,
  async 'parada-fazer'(id) { await mudar(tarefa(id), { dia: E.hoje, hora: null, adiada: null }); aviso('Fica para hoje.'); },
  async 'parada-adiar'(id) { const t = tarefa(id), antes = { ...t }; await mudar(t, { adiada: R.somarDias(E.hoje, P.ADIAR), dia: null, hora: null }); aviso('Volta daqui a uma semana.', async () => { soltar(id); await repor('tarefas', antes); await arrumar(); }); },
});
Object.assign(FORMULARIOS, {
  async tarefa(f) { const l = P.linhas(f.texto.value); if (!l.length) return; f.reset(); dizer(await criar(l)); },
  async tarefas(f) { const l = P.linhas(f.texto.value); if (!l.length) return; f.reset(); fecharFolha(); dizer(await criar(l)); },
  async 'editar-tarefa'(f) {
    const t = tarefa(f.dataset.id), texto = f.texto.value.trim(), min = Number(f.min.value); if (!texto) return;
    const repete = f.repete.value || null, hora = f.hora.value || null, d = f.dia.value || (hora || repete ? E.hoje : null);
    await mudar(t, { texto, min, minDito: t.minDito || min !== t.min, dia: d, hora, parte: hora ? null : f.parte.value || null, repete, ancora: repete === 'mes' ? d : null, adiada: null });
    fecharFolha();
  },
});

// ---------- "Perdi-me" ----------
// Refaz o resto do dia a partir de agora. Devolve o que aconteceu, para o ecrã contar.
export async function refazerDia() {
  const antes = structuredClone(E.config.plano), tinha = P.porDespachar(E.tarefas, E.hoje).filter(t => antes?.partes[t.id]);
  await arrumar(true);
  const p = planoDeHoje();
  return {
    cabem: P.porDespachar(E.tarefas, E.hoje).filter(t => p.partes[t.id]).length,
    voltam: tinha.filter(t => !p.partes[t.id]).length,
    async repor() { E.config.plano = antes; await gravarConfig(); },
  };
}
