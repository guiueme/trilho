import * as R from './regras.js';
import { duracao, passarPrioridades } from './tarefas.js';
import { $, E, TABELAS, ACOES, FORMULARIOS, abrirFolha, acrescentar, aviso, curta, esc, fecharFolha, folha, gravar, gravarConfig, repor, tirar } from './nucleo.js';

const AVISO_COPIA = 14;
const domingo = () => R.somarDias(R.segundaDe(E.hoje), 6);
const porFazer = () => E.entregas.filter(e => !e.feita).sort((a, b) => a.prazo.localeCompare(b.prazo));
export const entregaAtual = () => porFazer()[0];
export const prazo = d => { const n = R.diasEntre(E.hoje, d); return n > 1 ? `Faltam ${n} dias` : n === 1 ? 'Falta 1 dia' : n === 0 ? 'É hoje' : `O prazo era ${curta(d)}`; };

// Ao domingo é a revisão desta semana. Nos outros dias, a da semana passada.
export function semanaARever() { const s = R.segundaDe(E.hoje); return E.hoje === domingo() ? s : R.somarDias(s, -7); }
export const revisaoPorFazer = () => { const s = semanaARever(); return s >= R.segundaDe(R.INICIO) && !E.revisoes.some(r => r.id === s); };

export function copiaAtrasada() {
  if (E.config.ultimaCopia) return R.diasEntre(E.config.ultimaCopia, E.hoje) > AVISO_COPIA;
  const primeiro = Object.values(E.dias).filter(d => d.fechado || Object.values(d.feitos).some(Boolean)).map(d => d.id).sort()[0];
  return Boolean(primeiro) && R.diasEntre(primeiro, E.hoje) > AVISO_COPIA;
}

function tempos() {
  const s = R.segundaDe(E.hoje), soma = {};
  for (const x of E.sessoes) if (x.fim && x.dia >= s && x.dia <= E.hoje) { const n = x.projeto || x.nome; soma[n] = (soma[n] || 0) + (x.fim - x.inicio) / 60e3; }
  return Object.entries(soma).map(([n, m]) => [n, Math.round(m)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
}

export function desenharSemana() {
  const e = porFazer()[0], feitas = E.entregas.filter(x => x.feita && x.feita >= R.segundaDe(E.hoje));
  const rev = [...E.revisoes].sort((a, b) => a.id.localeCompare(b.id)).at(-1), atual = rev && rev.id >= semanaARever() ? rev : null, t = tempos();
  $('#e-semana').innerHTML = `
    ${e ? `<p class="sub">Entrega da semana</p><h1>${esc(e.oque)}</h1>
      <dl class="entrega"><div><dt>Prazo</dt><dd>${prazo(e.prazo)}</dd></div>${e.pronta ? `<div><dt>Está feita quando</dt><dd>${esc(e.pronta)}</dd></div>` : ''}${e.recompensa ? `<div><dt>Recompensa</dt><dd>${esc(e.recompensa)}</dd></div>` : ''}</dl>
      <button class="botao" data-a="entregar" data-id="${e.id}">Entreguei</button><button class="ligacao" data-a="editar-entrega" data-id="${e.id}">Editar a entrega</button>`
    : `<h1>${feitas.length ? 'Entrega feita.' : 'O que queres entregar esta semana?'}</h1><p class="sub">${feitas.at(-1)?.recompensa ? `Recompensa: ${esc(feitas.at(-1).recompensa)}` : 'Uma só coisa, com um fim claro.'}</p><button class="botao" data-a="editar-entrega">Escolher a entrega</button>`}
    <section><h2>Revisão de domingo</h2>${atual ? `${atual.prioridades.some(Boolean) ? `<p class="sub">As minhas prioridades</p><ol class="prioridades">${atual.prioridades.filter(Boolean).map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
      <p class="sub">${[atual.energia && `Energia: ${atual.energia} de 5.`, atual.felicidade && `Felicidade: ${atual.felicidade} de 5.`].filter(Boolean).join(' ')}</p><button class="ligacao" data-a="rever" data-id="${atual.id}">Ver ou corrigir</button>`
    : revisaoPorFazer() ? `<p class="sub">Semana de ${curta(semanaARever())}</p><button class="botao leve" data-a="rever">Fazer a revisão</button>` : `<p class="sub">Fica disponível no domingo, ${curta(domingo())}.</p>`}${E.revisoes.length ? '<button class="ligacao" data-a="revisoes">Todas as revisões</button>' : ''}</section>
    ${t.length ? `<section><h2>Tempo esta semana</h2><ul class="barras">${t.map(([n, m]) => `<li><span>${esc(n)}</span><b>${duracao(m)}</b><i><i style="width:${m / t[0][1] * 100}%"></i></i></li>`).join('')}</ul><button class="ligacao" data-a="corrigir-tempos">Corrigir tempos</button></section>` : ''}
    <section><h2>Gerir</h2><ul class="lista gerir"><li><button class="texto" data-a="candidaturas">Candidaturas<small>${E.candidaturas.length} no total</small></button></li><li><button class="texto" data-a="entregas">Entregas<small>${porFazer().length} por fazer</small></button></li><li><button class="texto" data-a="marcos">Marcos<small>${E.marcos.filter(m => m.data >= E.hoje).length} por chegar</small></button></li>
      <li><button class="texto" data-a="pausas">Pausas<small>Viagem ou doença</small></button></li><li><button class="texto" data-a="copia">Guardar uma cópia<small>${E.config.ultimaCopia ? `Última: ${curta(E.config.ultimaCopia)}` : 'Ainda não há nenhuma'}</small></button></li></ul><p id="versao" class="sub"></p></section>`;
}

const datas = p => p.inicio === p.fim ? curta(p.inicio) : `${curta(p.inicio)} a ${curta(p.fim)}`;
const escala = (nome, titulo, valor) => `<fieldset><legend>${titulo}</legend><div class="escala">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="${nome}" value="${n}" ${valor === n ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>`;

Object.assign(ACOES, {
  candidaturas() {
    const l = [...E.candidaturas].sort((a, b) => b.dia.localeCompare(a.dia) || b.quando - a.quando);
    abrirFolha('Candidaturas', l.length ? `<ul class="lista">${l.map(c => `<li><button class="texto" data-a="editar-candidatura" data-id="${c.id}">${c.nota ? esc(c.nota) : '<span class="sub">Sem nota</span>'}<small>${R.porExtenso(c.dia)}</small></button></li>`).join('')}</ul>` : '<p class="sub">As candidaturas que somares no ecrã Hoje aparecem aqui.</p>');
  },
  'corrigir-tempos'() {
    const s = R.segundaDe(E.hoje), l = E.sessoes.filter(x => x.fim && x.dia >= s && x.dia <= E.hoje).sort((a, b) => b.inicio - a.inicio);
    abrirFolha('Corrigir tempos', l.length ? `<ul class="lista">${l.map(x => `<li><button class="texto" data-a="editar-tempo" data-id="${x.id}">${esc(x.nome)}${x.projeto ? `, ${esc(x.projeto)}` : ''}<small>${R.porExtenso(x.dia)}, ${duracao(Math.round((x.fim - x.inicio) / 60e3))}</small></button></li>`).join('')}</ul>` : '<p class="sub">Esta semana ainda não há tempos registados.</p>');
  },
  'editar-tempo'(id) {
    const x = E.sessoes.find(q => q.id === id);
    abrirFolha('Corrigir o tempo', `<p class="sub">${esc(x.nome)}, ${R.porExtenso(x.dia)}</p><form data-f="corrigir-tempo" data-id="${id}"><label>Minutos<input name="min" type="number" inputmode="numeric" min="1" max="900" required value="${Math.max(1, Math.round((x.fim - x.inicio) / 60e3))}"></label><button class="botao">Guardar</button></form>
      <button class="ligacao" data-a="apagar-tempo" data-id="${id}">Apagar este tempo</button><p class="sub">O hábito continua marcado.</p>`);
  },
  async 'apagar-tempo'(id) { const x = E.sessoes.find(q => q.id === id); await tirar('sessoes', id); ACOES['corrigir-tempos'](); aviso('Tempo apagado.', async () => { await repor('sessoes', x); if (folha.open) ACOES['corrigir-tempos'](); }); },
  'editar-candidatura'(id) {
    const c = E.candidaturas.find(x => x.id === id);
    abrirFolha('Corrigir a candidatura', `<form data-f="corrigir-candidatura" data-id="${id}"><label>Empresa ou nota (opcional)<input name="nota" maxlength="120" value="${esc(c.nota)}" autocomplete="off"></label><label>Dia<input type="date" name="dia" required max="${E.hoje}" value="${c.dia}"></label><button class="botao">Guardar</button></form>
      <button class="ligacao" data-a="apagar-candidatura" data-id="${id}">Apagar a candidatura</button>`);
  },
  async 'apagar-candidatura'(id) { const c = E.candidaturas.find(x => x.id === id); await tirar('candidaturas', id); ACOES.candidaturas(); aviso('Candidatura apagada.', async () => { await repor('candidaturas', c); if (folha.open) ACOES.candidaturas(); }); },
  entregas() {
    const feitas = E.entregas.filter(e => e.feita).sort((a, b) => b.feita.localeCompare(a.feita)).slice(0, 10);
    abrirFolha('Entregas', `<ul class="lista">${porFazer().map(e => `<li><button class="texto" data-a="editar-entrega" data-id="${e.id}">${esc(e.oque)}<small>${prazo(e.prazo)}</small></button></li>`).join('')}</ul>
      <button class="botao leve" data-a="editar-entrega">Nova entrega</button>${feitas.length ? `<h3>Feitas</h3><ul class="lista">${feitas.map(e => `<li><button class="texto" data-a="editar-entrega" data-id="${e.id}">${esc(e.oque)}<small>${curta(e.feita)}</small></button></li>`).join('')}</ul>` : ''}`);
  },
  'editar-entrega'(id) {
    const e = E.entregas.find(x => x.id === id) || { oque: '', pronta: '', recompensa: '', prazo: domingo() };
    abrirFolha(id ? 'Editar a entrega' : 'Nova entrega', `<form data-f="entrega" data-id="${id || ''}"><label>O que é<input name="oque" required maxlength="80" value="${esc(e.oque)}" autocomplete="off"></label>
      <label>Está feita quando<input name="pronta" maxlength="140" value="${esc(e.pronta)}" autocomplete="off"></label><label>Prazo<input type="date" name="prazo" required value="${e.prazo}"></label>
      <label>Recompensa<input name="recompensa" maxlength="80" value="${esc(e.recompensa)}" autocomplete="off"></label><button class="botao">Guardar</button></form>
      ${id ? `${e.feita ? `<button class="ligacao" data-a="reabrir" data-id="${id}">Voltar a pôr por fazer</button>` : ''}<button class="ligacao" data-a="apagar-entrega" data-id="${id}">Apagar a entrega</button>` : ''}`);
  },
  async entregar(id) {
    const e = E.entregas.find(x => x.id === id); e.feita = E.hoje; await gravar('entregas', e);
    aviso('Entrega feita.', async () => { e.feita = null; await gravar('entregas', e); });
  },
  async reabrir(id) { const e = E.entregas.find(x => x.id === id); e.feita = null; await gravar('entregas', e); fecharFolha(); },
  async 'apagar-entrega'(id) { const e = E.entregas.find(x => x.id === id); await tirar('entregas', id); fecharFolha(); aviso('Entrega apagada.', () => repor('entregas', e)); },
  pausas() {
    const l = [...E.pausas].sort((a, b) => b.inicio.localeCompare(a.inicio));
    abrirFolha('Pausas', `<p class="sub">Durante uma pausa, o nível, os dias seguidos e o trilho ficam como estão.</p>
      ${l.length ? `<ul class="lista">${l.map(p => `<li><span>${esc(p.motivo)}<small>${datas(p)}</small></span><button class="ligacao" data-a="apagar-pausa" data-id="${p.id}" aria-label="Apagar pausa de ${datas(p)}">Apagar</button></li>`).join('')}</ul>` : ''}
      <form data-f="pausa"><fieldset><legend>Motivo</legend><div class="escala dois">${['Viagem', 'Doença'].map((m, i) => `<label><input type="radio" name="motivo" value="${m}" ${i ? '' : 'checked'}><span>${m}</span></label>`).join('')}</div></fieldset>
      <div class="par"><label>Primeiro dia<input type="date" name="inicio" required value="${E.hoje}"></label><label>Último dia<input type="date" name="fim" required value="${E.hoje}"></label></div><button class="botao">Adicionar pausa</button></form>`);
  },
  async 'apagar-pausa'(id) { const p = E.pausas.find(x => x.id === id); await tirar('pausas', id); fecharFolha(); aviso('Pausa apagada.', () => repor('pausas', p)); },
  revisoes() {
    const l = [...E.revisoes].sort((a, b) => b.id.localeCompare(a.id));
    abrirFolha('Revisões', `<ul class="lista">${l.map(r => `<li><button class="texto" data-a="rever" data-id="${r.id}">Semana de ${curta(r.id)}</button></li>`).join('')}</ul>`);
  },
  rever(qual) {
    const id = qual || semanaARever(), r = E.revisoes.find(x => x.id === id) || { bem: '', falhou: '', prioridades: [] };
    abrirFolha('Revisão da semana', `<p class="sub">Semana de ${curta(id)}</p><form data-f="revisao" data-id="${id}"><label>O que correu bem<textarea name="bem" rows="2" maxlength="500">${esc(r.bem)}</textarea></label><label>O que falhou<textarea name="falhou" rows="2" maxlength="500">${esc(r.falhou)}</textarea></label>
      <fieldset><legend>3 prioridades para a próxima</legend><p class="sub">Passam para as tarefas da semana seguinte.</p>${[0, 1, 2].map(i => `<input name="p${i}" aria-label="Prioridade ${i + 1}" placeholder="${i + 1}." maxlength="80" value="${esc(r.prioridades[i] || '')}" autocomplete="off">`).join('')}</fieldset>
      ${escala('energia', 'Energia', r.energia)}${escala('felicidade', 'Felicidade', r.felicidade)}<button class="botao">Guardar a revisão</button></form>`);
  },
  async copia() {
    const dados = { app: 'trilho', formato: 1, exportado: new Date().toISOString(), config: E.config, dias: Object.values(E.dias), ...Object.fromEntries(TABELAS.map(t => [t, E[t]])) };
    const nome = `trilho-${E.hoje}.json`, ficheiro = new File([JSON.stringify(dados, null, 1)], nome, { type: 'application/json' });
    const descarregar = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(ficheiro); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };
    if (navigator.canShare?.({ files: [ficheiro] })) {
      try { await navigator.share({ files: [ficheiro] }); } catch (e) { if (e.name === 'AbortError') return; console.warn(e); descarregar(); }
    } else descarregar();
    E.config.ultimaCopia = E.hoje; await gravarConfig(); aviso('Cópia guardada.');
  },
});
Object.assign(FORMULARIOS, {
  async 'corrigir-candidatura'(x) { const c = E.candidaturas.find(q => q.id === x.dataset.id); Object.assign(c, { nota: x.nota.value.trim(), dia: x.dia.value }); await gravar('candidaturas', c); ACOES.candidaturas(); },
  async 'corrigir-tempo'(f) { const x = E.sessoes.find(q => q.id === f.dataset.id); x.fim = x.inicio + Number(f.min.value) * 60e3; await gravar('sessoes', x); ACOES['corrigir-tempos'](); },
  async entrega(x) {
    const e = { oque: x.oque.value.trim(), pronta: x.pronta.value.trim(), prazo: x.prazo.value, recompensa: x.recompensa.value.trim() }; if (!e.oque) return;
    const antiga = E.entregas.find(q => q.id === x.dataset.id);
    if (antiga) { Object.assign(antiga, e); await gravar('entregas', antiga); } else await acrescentar('entregas', { ...e, feita: null });
    fecharFolha();
  },
  async pausa(x) {
    if (x.fim.value < x.inicio.value) { x.fim.setCustomValidity('O último dia tem de ser igual ou depois do primeiro.'); x.fim.reportValidity(); x.fim.oninput = x.inicio.oninput = () => x.fim.setCustomValidity(''); return; }
    await acrescentar('pausas', { motivo: x.motivo.value, inicio: x.inicio.value, fim: x.fim.value }); fecharFolha();
  },
  async revisao(x) {
    const id = x.dataset.id, antes = E.revisoes.find(q => q.id === id)?.prioridades || [], prioridades = [0, 1, 2].map(i => x[`p${i}`].value.trim());
    await repor('revisoes', { id, bem: x.bem.value.trim(), falhou: x.falhou.value.trim(), prioridades, energia: Number(x.energia.value) || null, felicidade: Number(x.felicidade.value) || null });
    const n = await passarPrioridades(id, prioridades, antes);
    fecharFolha(); aviso(n ? `Revisão guardada. ${n === 1 ? 'A prioridade passou' : 'As prioridades passaram'} para as tarefas.` : 'Revisão guardada.');
  },
});
