import * as R from './regras.js';
import { $, E, ACOES, FORMULARIOS, TROCAS, abrirFolha, acrescentar, camposHumor, candidaturasDaSemana, curta, dia, esc, estado, fecharFolha, gravarDia, linha, marcar, marcarMinimo, minimosDe, tirar, troca } from './nucleo.js';

// ---------- mapa do ano ----------
let ano = null, mes = null;
const dois = n => String(n).padStart(2, '0');
const diasDoMes = (a, m) => new Date(a, m + 1, 0).getDate();
const vazios = (a, m) => (new Date(a, m, 1).getDay() + 6) % 7;
const nomeMes = (m, estilo) => new Intl.DateTimeFormat('pt-PT', { month: estilo }).format(new Date(2027, m, 1)).replace('.', '');

export function grau(d) {
  const r = E.dias[d];
  if (!r || d > E.hoje) return 0;
  const e = estado(d);
  if (e.cumprido) return 3;
  const parte = r.mau ? minimosDe(d).length / 3 : e.feitos / e.alvo;
  return parte === 0 ? 0 : parte < .5 ? 1 : 2;
}
export const TEXTO_GRAU = ['nada marcado', 'começado', 'quase', 'cumprido'];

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

// Ao abrir o ecrã, volta ao mês atual.
export const mesAtual = () => { ano = null; };
export function desenharAno() {
  if (ano === null) { ano = Number(E.hoje.slice(0, 4)); mes = Number(E.hoje.slice(5, 7)) - 1; }
  const p = E.percurso;
  $('#e-ano').innerHTML = `<h1>${p.trocos === R.TROCOS ? 'Chegaste ao cume' : `${p.trocos} de ${R.TROCOS} semanas`}</h1>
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
