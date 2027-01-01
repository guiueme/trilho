import * as R from './regras.js';
import { TEXTO_GRAU, grau } from './ano.js';
import { entregaAtual, prazo } from './semana.js';
import { desenharCena } from './cena.js';
import { desenharTarefasHoje, refazerDia } from './tarefas.js';
import { $, E, HABITOS, HUMORES, ACOES, FORMULARIOS, TROCAS, aberta, abrirFolha, acrescentar, aviso, camposHumor, candidaturasDaSemana, curta, desfazer, dia, esc, estado, fecharFolha, gravar, gravarConfig, gravarDia, habito, limparAviso, linha, minimosDe, marcar, marcarMinimo, tirar, troca } from './nucleo.js';

const ESQUECIDO = 3 * 3600e3; // acima disto, confirma o tempo ao acabar

// Nomes curtos para os círculos, enquanto o hábito tiver o nome original.
const CURTOS = { trabalho: 'Até às 10h30', caminhar: 'Caminhar', candidaturas: 'Candida\u00adturas', projeto: 'Projeto', foco: 'Sem scroll', casa: 'Comer em casa', refrigerantes: 'Sem refri\u00adgerantes', treino: 'Treino', gosto: 'Tempo por gosto', amanha: 'Entrega de amanhã' };
const nomeCurto = h => (HABITOS.find(x => x.id === h.id)?.nome === h.nome ? CURTOS[h.id] : h.nome);

// ---------- esta semana ----------
const diasDaSemana = () => Array.from({ length: 7 }, (_, i) => R.somarDias(R.segundaDe(E.hoje), i));
function textoSemana(s) {
  if (E.hoje < R.INICIO) return 'Ensaio. Conta a partir de 1 de janeiro.';
  if (s.ganha) return E.percurso.trocos === R.TROCOS ? 'Semana cumprida.' : 'Semana cumprida. Subiste um troço.';
  if (s.alvo === null) return 'Semana em pausa. Nada se perde.';
  const falta = s.alvo - s.cumpridos;
  const restam = diasDaSemana().filter(d => d >= E.hoje && !R.emPausa(d, E.pausas) && !(d === E.hoje && estado(d).cumprido)).length;
  if (falta > restam) return 'Na segunda-feira começa uma semana nova.';
  return falta === 1 ? 'Falta 1 dia cumprido para subires um troço.' : `Faltam ${falta} dias cumpridos para subires um troço.`;
}
function estaSemana() {
  return `<ol class="esta-semana" aria-label="Esta semana">${diasDaSemana().map((d, i) => {
    const g = grau(d), pausa = R.emPausa(d, E.pausas), nome = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'][i];
    const texto = pausa ? 'em pausa' : d > E.hoje ? 'por chegar' : TEXTO_GRAU[g];
    return `<li class="${g === 3 ? 'sim' : ''}${d === E.hoje ? ' hoje' : ''}${pausa ? ' pausa' : ''}${d < R.INICIO ? ' ensaio' : ''}" aria-label="${curta(d)}, ${texto}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg></i>${nome}</li>`;
  }).join('')}</ol>`;
}

// À segunda-feira, diz se o nível mudou. Sem comentários quando desce.
function avisoNivel() {
  const [antes, agora] = E.percurso.semanas.slice(-2);
  if (!agora || agora.segunda !== E.hoje || antes.nivel === agora.nivel) return '';
  return `${agora.nivel > antes.nivel ? 'Subiste de nível. ' : ''}Esta semana: ${agora.nivel} hábitos por dia útil.`;
}
function desenharEstaSemana() {
  const e = entregaAtual(), nivel = avisoNivel();
  $('#aviso-nivel').hidden = !nivel; $('#aviso-nivel').textContent = nivel;
  $('#esta-semana').innerHTML = `<h2>Esta semana</h2><p class="sub">${textoSemana(E.percurso.semanas.at(-1))}</p>${estaSemana()}
    ${e ? `<button class="entrega-hoje" data-a="ecra" data-id="semana"><small>Entrega da semana</small>${esc(e.oque)}<small>${prazo(e.prazo)}</small></button>` : ''}`;
}

// ---------- ecrã ----------
function desenharMarco() {
  const m = R.proximoMarco(E.marcos, E.hoje), n = m && R.diasEntre(E.hoje, m.data);
  $('#marco').textContent = !m ? 'Adicionar um marco' : n === 0 ? `É hoje: ${m.nome}` : n === 1 ? `Amanhã: ${m.nome}` : `${n} dias até ${m.nome}`;
}
function cena() {
  const d = dia(), e = estado(), p = E.percurso, luz = R.horaDeLuz();
  document.documentElement.classList.toggle('noite', R.eNoite(luz));
  const agua = e.cumprido ? 1 : d.mau ? minimosDe().length / 3 : Math.min(1, e.feitos / e.alvo);
  $('#cena').setAttribute('aria-label', `Serra com 53 troços. Subiste ${p.trocos}. Ver o ano.`);
  desenharCena($('#cena'), { luz, agua, trocos: p.trocos });
}
// Os círculos ficam no sítio ao redesenhar, para a água poder subir.
let habitosNoEcra = '';
function desenharHabitos() {
  const d = dia(), feitos = minimosDe(), lista = d.mau ? R.MINIMOS : R.habitosDoDia(E.config.habitos, d.feitos, estado()), chave = JSON.stringify([d.mau, lista.map(h => [h.id, h.nome])]);
  if (chave !== habitosNoEcra) {
    habitosNoEcra = chave;
    $('#habitos').innerHTML = lista.map(h => `<button data-a="${d.mau ? 'circulo-minimo' : 'circulo'}" data-id="${h.id}" aria-label="${esc(h.nome)}"><i><svg viewBox="0 0 50 50" aria-hidden="true"><g class="agua"><path d="M0 9q12-6 25 0t25 0v50H0z"/><path d="M0 14q12 6 25 0t25 0v50H0z"/></g><path class="visto" d="M16 26l6.500 6.500L34 19.500"/></svg></i><span>${esc(d.mau ? h.nome : nomeCurto(h))}</span></button>`).join('');
    $('#habitos').classList.toggle('tres', d.mau);
  }
  for (const b of $('#habitos').children) b.setAttribute('aria-pressed', d.mau ? feitos.includes(b.dataset.id) : Boolean(d.feitos[b.dataset.id]));
}

const relogio = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), d = n => String(n).padStart(2, '0'); return `${h ? `${h}:` : ''}${d(Math.floor(s / 60) % 60)}:${d(s % 60)}`; };

const notaEntrega = h => { const e = h.projeto && entregaAtual(); return e ? `<p class="sub entrega-nota">${esc(e.oque)}. ${prazo(e.prazo)}.</p>` : ''; };
function grande(h, acao) {
  return `<h1>${esc(h.nome)}</h1>${notaEntrega(h)}
    <button class="botao" data-a="${h.tempo ? 'comecar' : acao}" data-id="${h.id}"${acao === 'minimo' ? ' data-min="1"' : ''}>${h.tempo ? 'Comecei' : h.id === 'candidatura' ? 'Escrever a candidatura' : 'Feito'}</button>`;
}

function desenharAgora() {
  const d = dia(), s = aberta(), e = estado(), minimos = minimosDe();
  const falta = d.mau ? R.MINIMOS.filter(m => !minimos.includes(m.id)) : R.proximos(E.config.habitos, d.feitos, new Date(), e.util);
  const acao = d.mau ? 'minimo' : 'marcar';
  let html = '';
  if (s) {
    html = `<p class="sub">A decorrer</p><h1>${esc(s.nome)}</h1>${notaEntrega({ projeto: s.comProjeto })}
      <p class="tempo" id="tempo" role="timer">${relogio(Date.now() - s.inicio)}</p>
      ${s.comProjeto ? `<button class="ligacao" data-a="projetos">${s.projeto ? `Projeto: ${esc(s.projeto)}` : 'Escolher o projeto'}</button>` : ''}
      <button class="botao" data-a="acabar">Acabei</button>
      <button class="ligacao" data-a="cancelar">Cancelar, não comecei</button>`;
  } else if (falta.length) {
    html = `<p class="sub">${d.mau ? 'Hoje chega isto' : 'Agora'}</p>${grande(falta[0], acao)}`;
  } else {
    html = `<h1>${d.mau ? 'Dia cumprido.' : 'Está tudo feito.'}</h1><p class="sub">${d.mau ? 'O mínimo está feito. O resto do dia é para descansar.' : 'Os 10 hábitos de hoje estão marcados.'}</p>`;
  }
  $('#agora').innerHTML = html;

  const feitosMin = minimos.length;
  const texto = d.mau ? (e.cumprido ? 'Dia cumprido' : `${feitosMin} de 3 na versão mínima`)
    : e.cumprido ? 'Dia cumprido'
      : e.feitos >= e.alvo ? `Falta ${esc(habito('candidaturas').nome)} para cumprir o dia`
        : `${e.feitos} de ${e.alvo} para cumprir o dia`;
  $('#progresso').innerHTML = `<p>${texto}</p><button class="ligacao" data-a="${d.mau ? 'normal' : 'lista'}">${d.mau ? 'Voltar ao dia normal' : 'Ver a lista toda'}</button>`;
  $('#acoes').innerHTML = `${d.mau ? '' : '<button data-a="tenho15">Tenho 15 minutos</button><button data-a="perdi">Perdi-me</button>'}<button class="largo" data-a="candidatura">+1 candidatura<small>${candidaturasDaSemana()} de ${R.META_CANDIDATURAS} esta semana</small></button>`;
}
// A partir das 21h, "Fechar o dia" passa para o topo, até o dia ficar fechado.
const TARDE = 21 * 60;
function desenharFecho() {
  const d = dia(), t = new Date(), cedo = d.fechado || R.minutos(`${t.getHours()}:${t.getMinutes()}`) < TARDE, fecho = $('#fecho');
  if (cedo && fecho.nextElementSibling?.id === 'agora') $('#aviso-revisao').before(fecho);
  else if (!cedo && fecho.nextElementSibling?.id !== 'agora') $('#agora').before(fecho);
  $('#fecho').innerHTML = d.fechado
    ? `<p><b>Dia fechado.</b> ${d.humor ? `Como estou: ${HUMORES[d.humor - 1].toLowerCase()}.` : ''}</p>${d.boa ? `<p>${esc(d.boa)}</p>` : ''}<button class="ligacao" data-a="fechar">Corrigir</button>`
    : '<button class="botao leve" data-a="fechar">Fechar o dia</button>';
}
export function desenharHoje() {
  const pausa = R.emPausa(E.hoje, E.pausas);
  $('#data').textContent = R.porExtenso(E.hoje) + (E.hoje < R.INICIO ? ' (ensaio)' : pausa ? ` (em pausa até ${curta(pausa.fim)})` : R.feriados(Number(E.hoje.slice(0, 4))).includes(E.hoje) ? ' (feriado)' : dia().folga ? ' (folga)' : '');
  $('#semana-trilho').textContent = `${E.percurso.trocos} de ${R.TROCOS} semanas.`;
  cena(); desenharMarco(); desenharAgora(); desenharHabitos(); desenharEstaSemana(); desenharTarefasHoje(); desenharFecho();
}
export function baterRelogio() { const s = aberta(); if (s && $('#tempo')) $('#tempo').textContent = relogio(Date.now() - s.inicio); }

const FOLHAS = {
  lista() {
    const d = dia();
    abrirFolha('Hoje', `<ul class="lista">${E.config.habitos.map(h => linha(h, 'marcar-lista', d.feitos[h.id], '', !aberta() && 'sim')).join('')}</ul>
      ${troca('folga', 'Hoje é folga', 'Baixa o objetivo em 2 hábitos.', d.folga)}
      <button class="ligacao" data-a="editar">Editar os hábitos</button>`);
  },
  editar() {
    abrirFolha('Editar os hábitos', `<ul class="lista">${E.config.habitos.map((h, i) => `<li><button class="texto" data-a="editar-um" data-id="${h.id}">${esc(h.nome)}</button>
      <button class="mover" data-a="subir" data-id="${h.id}" aria-label="Subir ${esc(h.nome)}" ${i ? '' : 'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 14l6-6 6 6"/></svg></button></li>`).join('')}</ul>
      ${troca('obrigatorias', 'Candidaturas obrigatórias', 'Nos dias úteis, o dia só fica cumprido com este hábito.', E.config.candidaturasObrigatorias)}`);
  },
  editarUm(id) {
    const h = habito(id);
    abrirFolha('Editar hábito', `<form data-f="habito" data-id="${id}"><label>Nome<input name="nome" value="${esc(h.nome)}" required maxlength="60" autocomplete="off"></label>
      <div class="par"><label>Mostrar a partir das<input type="time" name="das" value="${h.das || ''}"></label><label>Mostrar até às<input type="time" name="ate" value="${h.ate || ''}"></label></div>
      <p class="sub">Fora destas horas, o hábito passa para o fim da lista. As horas são opcionais.</p>
      <label class="troca"><span>Usar Comecei e Acabei</span><input type="checkbox" name="tempo" ${h.tempo ? 'checked' : ''}></label>
      <label class="troca"><span>Só em dias úteis<small>Nas folgas, fica no fim da lista.</small></span><input type="checkbox" name="soUteis" ${R.soDiasUteis(h) ? 'checked' : ''}></label>
      <button class="botao">Guardar</button></form>`);
  },
  marcos() {
    const lista = [...E.marcos].sort((a, b) => a.data.localeCompare(b.data)).filter(m => m.data >= E.hoje);
    abrirFolha('Marcos', `${lista.length ? `<ul class="lista">${lista.map(m => `<li><span>${esc(m.nome)}<small>${R.porExtenso(m.data, { day: 'numeric', month: 'long', year: 'numeric' })}</small></span><button class="ligacao" data-a="apagar-marco" data-id="${m.id}" aria-label="Apagar ${esc(m.nome)}">Apagar</button></li>`).join('')}</ul>` : '<p class="sub">O marco mais próximo aparece no topo do ecrã, com os dias que faltam.</p>'}
      <form data-f="marco"><label>Nome<input name="nome" required maxlength="60" autocomplete="off"></label><label>Data<input type="date" name="data" min="${E.hoje}" required></label><button class="botao">Adicionar marco</button></form>`);
  },
  projetos() {
    abrirFolha('Projeto', `${E.projetos.length ? `<ul class="lista">${E.projetos.map(p => `<li><button class="texto" data-a="usar-projeto" data-id="${p.id}">${esc(p.nome)}</button></li>`).join('')}</ul>` : ''}
      <form data-f="projeto"><label>Novo projeto<input name="nome" required maxlength="60" autocomplete="off"></label><button class="botao">Usar este projeto</button></form>`);
  },
  candidatura() {
    abrirFolha('Nova candidatura', `<form data-f="candidatura"><label>Empresa ou nota (opcional)<input name="nota" maxlength="120" autocomplete="off"></label>
      <button class="botao">Guardar</button></form><button class="ligacao" data-a="candidaturas">Ver todas</button>`);
  },
  perdi({ cabem, voltam }) {
    const h = aberta() || R.proximos(E.config.habitos, dia().feitos, new Date(), estado().util)[0], t = new Date(), horas = `${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`;
    const contas = cabem || voltam ? [cabem && (cabem === 1 ? '1 tarefa cabe hoje.' : `${cabem} tarefas cabem hoje.`), voltam && (voltam === 1 ? '1 voltou à lista.' : `${voltam} voltaram à lista.`)].filter(Boolean).join(' ') : 'Não há tarefas para arrumar.';
    abrirFolha('Recomeça daqui', `<p>Refiz o dia a partir das ${horas}. ${contas}</p>
      ${h ? `<p class="passo">Agora faz só isto: <b>${esc(h.nome)}</b>.</p>` : ''}<button class="botao" data-a="${h?.tempo && !aberta() ? 'comecar' : 'fechar-folha'}" data-id="${h?.id || ''}">${h?.tempo && !aberta() ? 'Comecei' : 'Está bem'}</button>
      <button class="ligacao" data-a="repor-plano">Voltar ao plano que tinha</button>
      <h3>O que aconteceu? (opcional)</h3><div class="opcoes">${Object.entries(DESVIOS).map(([id, d]) => `<button data-a="desvio" data-id="${id}">${d.nome}</button>`).join('')}</div>`);
  },
  tempo(s) {
    abrirFolha('Quanto tempo foi?', `<p>O relógio está ligado há mais de 3 horas. Escreve os minutos que fizeste.</p><form data-f="tempo"><label>Minutos<input name="min" type="number" inputmode="numeric" min="1" max="${Math.floor((Date.now() - s.inicio) / 60e3)}" required></label><button class="botao">Guardar</button></form>`);
  },
  fechar() {
    const d = dia(), falta = E.config.habitos.filter(h => !d.feitos[h.id]);
    const minimos = R.MINIMOS.filter(m => !minimosDe().includes(m.id)), x = `data-dia="${E.hoje}"`;
    const itens = d.mau ? minimos.map(h => linha(h, 'minimo-fecho', false, x)) : falta.map(h => linha(h, 'marcar-fecho', false, x));
    abrirFolha('Fechar o dia', `${itens.length ? `<p class="sub">Fizeste mais algum?</p><ul class="lista">${itens.join('')}</ul>` : ''}
      <form data-f="fechar" data-id="${E.hoje}">${camposHumor(d)}<button class="botao">Fechar o dia</button></form>`);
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
let refeito = null;

async function comecar(id, minimo) {
  if (aberta()) return aviso('Já tens um passo a decorrer. Acaba esse primeiro.');
  const h = minimo ? R.MINIMOS.find(m => m.id === id) : habito(id);
  const usaProjeto = Boolean(h.projeto);
  limparAviso(); // já não se pode anular o passo anterior sem ficar com dois a decorrer
  await acrescentar('sessoes', { dia: E.hoje, habito: id, minimo: Boolean(minimo), nome: h.nome, comProjeto: usaProjeto, projeto: usaProjeto ? E.config.projeto || '' : '', inicio: Date.now(), fim: null });
}
async function acabar(s, fim = Date.now()) {
  s.fim = fim; await gravar('sessoes', s);
  const antes = s.minimo ? dia(s.dia).minimos[s.habito] : dia(s.dia).feitos[s.habito];
  const por = v => s.minimo ? marcarMinimo(s.habito, v, s.dia) : marcar(s.habito, v, s.dia);
  await por(true);
  const min = Math.round((s.fim - s.inicio) / 60e3);
  aviso(`${s.nome}: ${min < 1 ? 'menos de 1 min' : `${min} min`}.`, async () => { s.fim = null; await gravar('sessoes', s); await por(Boolean(antes)); });
}

Object.assign(ACOES, {
  marcos: () => FOLHAS.marcos(), lista: () => FOLHAS.lista(), editar: () => FOLHAS.editar(), projetos: () => FOLHAS.projetos(),
  fechar: () => FOLHAS.fechar(), 'fechar-folha': fecharFolha,
  'editar-um': id => FOLHAS.editarUm(id),
  async marcar(id) { await marcar(id, true); aviso(`${habito(id).nome}: feito.`, () => marcar(id, false)); },
  async minimo(id) { if (id === 'candidatura') return FOLHAS.candidatura(); await marcarMinimo(id, true); aviso('Feito.', () => marcarMinimo(id, false)); },
  async 'marcar-lista'(id, b) { const v = !dia().feitos[id]; await marcar(id, v); b.setAttribute('aria-pressed', v); b.closest('li').querySelector('[data-a=comecar]')?.toggleAttribute('hidden', v); },
  async 'marcar-fecho'(id, b) { const d = b.dataset.dia, v = !dia(d).feitos[id]; await marcar(id, v, d); b.setAttribute('aria-pressed', v); },
  async 'minimo-fecho'(id, b) { const d = b.dataset.dia, v = !dia(d).minimos[id]; await marcarMinimo(id, v, d); b.setAttribute('aria-pressed', v); },
  async comecar(id, b) { await comecar(id, b.dataset.min); fecharFolha(); },
  async acabar() { const s = aberta(); if (!s) return; if (Date.now() - s.inicio > ESQUECIDO) FOLHAS.tempo(s); else await acabar(s); },
  async cancelar() { const s = aberta(); if (!s) return; await tirar('sessoes', s.id); aviso('Tempo cancelado.', async () => { E.sessoes.push(s); await gravar('sessoes', s); }); },
  candidatura: () => FOLHAS.candidatura(),
  async circulo(id) { const v = !dia().feitos[id]; await marcar(id, v); if (v) aviso(`${habito(id).nome}: feito.`, () => marcar(id, false)); else limparAviso(); },
  async 'circulo-minimo'(id) { const v = !minimosDe().includes(id); if (v && id === 'candidatura') return FOLHAS.candidatura(); await marcarMinimo(id, v); },
  async perdi() { refeito = await refazerDia(); FOLHAS.perdi(refeito); },
  async 'repor-plano'() { await refeito?.repor(); fecharFolha(); },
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
    const d = DESVIOS[id], h = aberta() || R.proximos(E.config.habitos, dia().feitos, new Date(), estado().util)[0];
    const comBotao = d.comecar && h?.tempo && !aberta();
    abrirFolha(d.nome, `<p class="passo">${h || !d.comecar ? d.texto(h ? esc(h.nome) : '') : 'Já fizeste tudo o que havia para hoje. Podes descansar.'}</p>
      <button class="botao" data-a="${comBotao ? 'comecar' : 'fechar-folha'}" data-id="${h?.id || ''}">${comBotao ? 'Comecei' : 'Vou fazer isto'}</button>`);
  },
  async normal() { dia().mau = false; await gravarDia(); },
  anular: desfazer,
});
async function usarProjeto(nome) {
  E.config.projeto = nome; await gravarConfig();
  const s = aberta(); if (s) { s.projeto = nome; await gravar('sessoes', s); }
  fecharFolha();
}

Object.assign(FORMULARIOS, {
  async marco(f) { const nome = f.nome.value.trim(); if (!nome) return; await acrescentar('marcos', { nome, data: f.data.value }); fecharFolha(); },
  async projeto(f) {
    const nome = f.nome.value.trim(); if (!nome) return;
    if (!E.projetos.some(p => p.nome === nome)) await acrescentar('projetos', { nome });
    await usarProjeto(nome);
  },
  async candidatura(f) {
    const c = await acrescentar('candidaturas', { dia: E.hoje, quando: Date.now(), nota: f.nota.value.trim() });
    fecharFolha(); aviso(`Candidatura guardada. ${candidaturasDaSemana()} de ${R.META_CANDIDATURAS} esta semana.`, () => tirar('candidaturas', c.id));
  },
  async habito(f) {
    const h = habito(f.dataset.id), nome = f.nome.value.trim(); if (!nome) return;
    Object.assign(h, { nome, das: f.das.value, ate: f.ate.value, tempo: f.tempo.checked, soUteis: f.soUteis.checked });
    await gravarConfig(); FOLHAS.editar();
  },
  async tempo(f) { const s = aberta(); if (s) await acabar(s, s.inicio + Number(f.min.value) * 60e3); fecharFolha(); },
  async fechar(f) {
    const d = f.dataset.id;
    Object.assign(dia(d), { humor: Number(f.humor.value) || null, boa: f.boa.value.trim(), fechado: Date.now() });
    await gravarDia(d); fecharFolha();
  },
});
Object.assign(TROCAS, {
  async folga(v) { dia().folga = v; await gravarDia(); },
  async obrigatorias(v) { E.config.candidaturasObrigatorias = v; dia().obrigatorias = v; await gravarConfig(); await gravarDia(); },
});
