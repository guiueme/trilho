import * as R from './regras.js';
import { $, E, ACOES, FORMULARIOS, TROCAS, abrirFolha, acrescentar, camposHumor, candidaturasDaSemana, curta, dia, esc, estado, fecharFolha, gravarConfig, gravarDia, linha, marcar, marcarMinimo, minimosDe, tirar, troca } from './nucleo.js';

// ---------- montanha ----------
const f = n => n.toFixed(1);
const caminho = p => 'M' + p.map(q => `${f(q[0])} ${f(q[1])}`).join('L');
const PICO = 58, BASE = 452, EIXO = 196;

function serra(y, a, s) {
  const p = [];
  for (let x = -80; x <= 473; x += 6) p.push([x, y + a * (Math.sin(x / 62 + s) + .5 * Math.sin(x / 25 + s * 2) + .2 * Math.sin(x / 10 + s))]);
  return `${caminho(p)}L473 470L-80 470Z`;
}
// Ziguezague até ao cume, dividido em troços com o mesmo comprimento.
const TRILHO = (() => {
  const p = [], c = [0];
  for (let i = 0; i <= 600; i++) { const u = i / 600, y = 430 - (430 - PICO - 3) * u; p.push([EIXO + (y - PICO) * .33 * Math.sin(u * Math.PI * 9 + .4), y]); }
  for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const total = c.at(-1);
  return t => {
    const s = t / R.TROCOS * total; let i = c.findIndex(x => x >= s); if (i < 1) i = i < 0 ? p.length - 1 : 1;
    const k = (s - c[i - 1]) / (c[i] - c[i - 1]);
    return [0, 1].map(j => p[i - 1][j] + k * (p[i][j] - p[i - 1][j]));
  };
})();

function montanha(feitos, novo) {
  const largura = y => (y - PICO) * .46 + Math.min(1, (y - PICO) / 90) * 7 * Math.sin(y / 24);
  const esq = [], dir = [];
  for (let y = PICO; y <= BASE; y += 6) { esq.unshift([EIXO - largura(y), y]); dir.push([EIXO + largura(y) * 1.06 + Math.min(1, (y - PICO) / 90) * 4 * Math.sin(y / 11), y]); }
  const trocos = Array.from({ length: R.TROCOS }, (_, i) =>
    `<path class="${i < feitos ? 'sim' : ''}${novo && i === feitos - 1 ? ' novo' : ''}" d="${caminho([.12, .3, .5, .7, .88].map(k => TRILHO(i + k)))}"/>`).join('');
  const [x, y] = TRILHO(feitos);
  return `<svg class="montanha" viewBox="0 0 393 460" role="img" aria-label="Montanha com 53 troços. Subiste ${feitos}.">
    <circle class="astro" cx="318" cy="112" r="32"/><path class="r1" d="${serra(206, 18, 1)}"/><path class="r2" d="${serra(268, 20, 3.2)}"/>
    <path class="r3" d="${caminho(esq.concat(dir))}Z"/><path class="r4" d="${caminho(dir.concat([[EIXO - 12, BASE], [EIXO + 36, 330], [EIXO + 2, 236], [EIXO + 17, 136]]))}Z"/>
    <path class="r0" d="${serra(446, 6, 2)}"/><g class="trocos">${trocos}</g>
    <path class="bandeira" d="M${EIXO} ${PICO + 2}V${PICO - 26}l17 6.500-17 6.500"/>
    ${feitos < R.TROCOS ? `<circle class="eu" cx="${f(x)}" cy="${f(y)}" r="9"/>` : ''}</svg>`;
}

// ---------- mapa do ano ----------
let ano = null, mes = null;
const dois = n => String(n).padStart(2, '0');
const diasDoMes = (a, m) => new Date(a, m + 1, 0).getDate();
const vazios = (a, m) => (new Date(a, m, 1).getDay() + 6) % 7;
const nomeMes = (m, estilo) => new Intl.DateTimeFormat('pt-PT', { month: estilo }).format(new Date(2027, m, 1)).replace('.', '');

function grau(d) {
  const r = E.dias[d];
  if (!r || d > E.hoje) return 0;
  const e = estado(d);
  if (e.cumprido) return 3;
  const parte = r.mau ? minimosDe(d).length / 3 : e.feitos / e.alvo;
  return parte === 0 ? 0 : parte < .5 ? 1 : 2;
}
const TEXTO_GRAU = ['nada marcado', 'começado', 'quase', 'cumprido'];

function mapa() {
  const primeiro = Math.min(Number(E.hoje.slice(0, 4)), ...Object.keys(E.dias).map(d => Number(d.slice(0, 4))));
  const ultimo = Math.max(2027, Number(E.hoje.slice(0, 4)));
  const mini = m => `<button data-a="mes" data-id="${m}" aria-pressed="${m === mes}" aria-label="${nomeMes(m, 'long')}"><span>${nomeMes(m, 'short')}</span><i class="mini">${'<b class="v"></b>'.repeat(vazios(ano, m))}${
    Array.from({ length: diasDoMes(ano, m) }, (_, i) => `<b class="g${grau(`${ano}-${dois(m + 1)}-${dois(i + 1)}`)}"></b>`).join('')}</i></button>`;
  const celula = n => {
    const d = `${ano}-${dois(mes + 1)}-${dois(n)}`, r = E.dias[d], g = grau(d);
    return `<button class="g${g}${d === E.hoje ? ' hoje' : ''}${R.emPausa(d, E.pausas) ? ' pausa' : ''}" data-a="dia" data-id="${d}" ${d > E.hoje ? 'disabled' : ''} aria-label="${curta(d)}, ${TEXTO_GRAU[g]}">${n}${r?.humor ? `<i class="ponto" style="--n:${r.humor - 1}"></i>` : ''}</button>`;
  };
  return `<div class="ano"><h2>O ano por meses</h2><div>${ano > primeiro ? `<button class="seta" data-a="ano" data-id="-1" aria-label="Ano anterior"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>` : ''}<b>${ano}</b>${ano < ultimo ? `<button class="seta" data-a="ano" data-id="1" aria-label="Ano seguinte"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>` : ''}</div></div>
    <div class="meses">${Array.from({ length: 12 }, (_, m) => mini(m)).join('')}</div>
    <h3>${nomeMes(mes, 'long')}</h3>
    <div class="semana" aria-hidden="true">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(x => `<span>${x}</span>`).join('')}</div>
    <div class="calendario">${'<span></span>'.repeat(vazios(ano, mes))}${Array.from({ length: diasDoMes(ano, mes) }, (_, i) => celula(i + 1)).join('')}</div>
    <p class="sub legenda">Quanto mais forte a cor, mais cumpriste. O ponto é o humor: quanto mais alto, melhor. Toca num dia para o corrigir.</p>`;
}

// ---------- esta semana ----------
const diasDaSemana = () => Array.from({ length: 7 }, (_, i) => R.somarDias(R.segundaDe(E.hoje), i));
function textoSemana(s) {
  if (E.hoje < R.INICIO) return 'Ensaio. Conta a partir de 1 de janeiro.';
  if (s.ganha) return noCume() ? 'Semana cumprida.' : 'Semana cumprida. Subiste um troço.';
  if (s.alvo === null) return 'Semana em pausa. Nada se perde.';
  const falta = s.alvo - s.cumpridos;
  const restam = diasDaSemana().filter(d => d >= E.hoje && !R.emPausa(d, E.pausas) && !(d === E.hoje && estado(d).cumprido)).length;
  if (falta > restam) return 'Na segunda-feira começa uma semana nova.';
  return falta === 1 ? 'Falta 1 dia cumprido para subires um troço.' : `Faltam ${falta} dias cumpridos para subires um troço.`;
}
const noCume = () => E.percurso.trocos === R.TROCOS;
function estaSemana() {
  return `<ol class="esta-semana" aria-label="Esta semana">${diasDaSemana().map((d, i) => {
    const g = grau(d), pausa = R.emPausa(d, E.pausas), nome = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'][i];
    const texto = pausa ? 'em pausa' : d > E.hoje ? 'por chegar' : TEXTO_GRAU[g];
    return `<li class="${g === 3 ? 'sim' : ''}${d === E.hoje ? ' hoje' : ''}${pausa ? ' pausa' : ''}${d < R.INICIO ? ' ensaio' : ''}" aria-label="${curta(d)}, ${texto}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg></i>${nome}</li>`;
  }).join('')}</ol>`;
}

// Ao abrir o ecrã, volta ao mês atual.
export const mesAtual = () => { ano = null; };
export function desenharTrilho() {
  if (ano === null) { ano = Number(E.hoje.slice(0, 4)); mes = Number(E.hoje.slice(5, 7)) - 1; }
  const p = E.percurso, s = p.semanas.at(-1), novo = p.trocos > E.config.trocosVistos;
  if (p.trocos !== E.config.trocosVistos) { E.config.trocosVistos = p.trocos; gravarConfig(); }
  $('#e-trilho').innerHTML = `<div class="topo"><h1>${p.trocos === R.TROCOS ? 'Chegaste ao cume' : `${p.trocos} de ${R.TROCOS} semanas`}</h1><p>${textoSemana(s)}</p></div>${estaSemana()}
    ${montanha(p.trocos, novo)}
    <dl class="numeros"><div><dt>nível</dt><dd>${p.nivel}</dd></div><div><dt>${p.seguidos === 1 ? 'dia seguido' : 'dias seguidos'}</dt><dd>${p.seguidos}</dd><dd class="sub">melhor: ${p.melhor}</dd></div><div><dt>candidaturas</dt><dd>${candidaturasDaSemana()} <small>de ${R.META_CANDIDATURAS}</small></dd></div></dl>${mapa()}`;
}

// ---------- corrigir um dia ----------
function folhaDia(d) {
  const r = dia(d), x = `data-dia="${d}"`, n = E.candidaturas.filter(c => c.dia === d).length;
  const pausa = R.emPausa(d, E.pausas);
  abrirFolha(R.porExtenso(d), `<p id="resumo-dia" class="sub">${resumo(d)}</p>${pausa ? '<p class="sub">Este dia está em pausa e não conta.</p>' : ''}
    <ul class="lista">${(r.mau ? R.MINIMOS : E.config.habitos).map(h => linha(h, r.mau ? 'dia-minimo' : 'dia-marcar', r.mau ? minimosDe(d).includes(h.id) : r.feitos[h.id], x)).join('')}</ul>
    ${troca('dia-mau', 'Dia mau', 'Conta só a versão mínima.', r.mau, x)}${troca('dia-folga', 'Folga', '', r.folga, x)}
    <div class="troca"><span>Candidaturas</span><span class="passo-a-passo"><button data-a="menos-cand" data-id="${d}" aria-label="Menos uma candidatura" ${n ? '' : 'disabled'}><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button><b>${n}</b><button data-a="mais-cand" data-id="${d}" aria-label="Mais uma candidatura"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></span></div>
    <form data-f="dia" data-id="${d}">${camposHumor(r)}<button class="botao">Guardar</button></form>`);
}
function resumo(d) {
  const e = estado(d), r = dia(d);
  if (e.cumprido) return 'Dia cumprido.';
  if (r.mau) return `${minimosDe(d).length} de 3 na versão mínima.`;
  return e.feitos >= e.alvo ? 'Falta só o hábito das candidaturas.' : `${e.feitos} de ${e.alvo} para cumprir o dia.`;
}
// Mantém a posição da folha ao redesenhar.
function refazer(d) { const y = $('#folha').scrollTop, a = document.activeElement?.id; folhaDia(d); $('#folha').scrollTop = y; if (a) document.getElementById(a)?.focus({ preventScroll: true }); }

Object.assign(ACOES, {
  mes(m) { mes = Number(m); }, ano(n) { ano += Number(n); }, dia: folhaDia,
  async 'dia-marcar'(id, b) { const d = b.dataset.dia, v = !dia(d).feitos[id]; await marcar(id, v, d); b.setAttribute('aria-pressed', v); $('#resumo-dia').textContent = resumo(d); },
  async 'dia-minimo'(id, b) { const d = b.dataset.dia; await marcarMinimo(id, !dia(d).minimos[id], d); b.setAttribute('aria-pressed', minimosDe(d).includes(id)); $('#resumo-dia').textContent = resumo(d); },
  async 'mais-cand'(d) { await acrescentar('candidaturas', { dia: d, quando: Date.now(), nota: '' }); refazer(d); },
  async 'menos-cand'(d) { const c = E.candidaturas.filter(x => x.dia === d).at(-1); if (c) await tirar('candidaturas', c.id); refazer(d); },
});
FORMULARIOS.dia = async x => { const d = x.dataset.id; Object.assign(dia(d), { humor: Number(x.humor.value) || null, boa: x.boa.value.trim(), fechado: dia(d).fechado || Date.now() }); await gravarDia(d); fecharFolha(); };
TROCAS['dia-mau'] = async (v, i) => { const d = i.dataset.dia; dia(d).mau = v; await gravarDia(d); refazer(d); };
TROCAS['dia-folga'] = async (v, i) => { const d = i.dataset.dia; dia(d).folga = v; await gravarDia(d); refazer(d); };
