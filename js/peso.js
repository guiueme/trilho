import * as R from './regras.js';
import { $, E, ACOES, FORMULARIOS, abrirFolha, aviso, curta, decimal, dia, esc, fecharFolha, gravarConfig, habito, repor, tirar } from './nucleo.js';

const LIGADOS = ['casa', 'refrigerantes', 'caminhar', 'treino'];
const IDEIAS = {
  casa: 'Cozinha uma vez a dobrar e guarda metade.',
  refrigerantes: 'Deixa uma garrafa de água fresca à mão.',
  caminhar: 'Sai para andar logo depois do almoço.',
  treino: 'Começa com 5 minutos a alongar.',
};
const kg = n => `${decimal(n)} kg`;
const ordenados = () => [...E.pesos].sort((a, b) => a.dia.localeCompare(b.dia));
const lerNumero = s => { const n = Number(String(s).trim().replace(',', '.')); return n >= 20 && n <= 400 ? Math.round(n * 10) / 10 : null; };

// Quantas vezes cumpri, nos últimos dias com a app em uso.
function vezes(id, dias) {
  const inicio = Object.values(E.dias).filter(d => Object.values(d.feitos).some(Boolean)).map(d => d.id).sort()[0] || E.hoje;
  let n = 0, total = 0;
  for (let i = 0; i < Math.min(dias, R.diasEntre(inicio, E.hoje) + 1); i++) {
    const d = R.somarDias(E.hoje, -i), feito = E.dias[d]?.feitos[id];
    if (R.emPausa(d, E.pausas) || (d === E.hoje && !feito)) continue;
    total++; if (feito) n++;
  }
  return { n, total };
}

function grafico(pesos, t, objetivo) {
  const p = pesos.slice(-12), W = 353, H = 210, e = 46, d = 12, c = 14, b = 32;
  const valores = p.map(x => x.kg), perto = objetivo && Math.abs(objetivo.kg - valores.at(-1)) <= 8;
  if (perto) valores.push(objetivo.kg);
  let min = Math.min(...valores), max = Math.max(...valores);
  const folga = Math.max(.5, (max - min) * .12); min -= folga; max += folga;
  const dias = Math.max(7, R.diasEntre(p[0].dia, p.at(-1).dia));
  const x = q => e + (W - e - d) * R.diasEntre(p[0].dia, q) / dias, y = v => c + (H - c - b) * (max - v) / (max - min);
  const passo = [.5, 1, 2, 5, 10, 20, 50].find(s => (max - min) / s <= 4) || 100;
  const grelha = []; for (let v = Math.ceil(min / passo) * passo; v <= max; v += passo) grelha.push(v);
  const pt = q => `${x(q.dia).toFixed(1)} ${y(q.kg).toFixed(1)}`;
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Últimas ${p.length} pesagens, de ${kg(p[0].kg)} a ${kg(p.at(-1).kg)}">
    ${grelha.map(v => `<path class="grelha" d="M${e} ${y(v).toFixed(1)}H${W - d}"/><text x="${e - 8}" y="${(y(v) + 5).toFixed(1)}" text-anchor="end">${decimal(v, passo < 1 ? 1 : 0)}</text>`).join('')}
    ${perto ? `<path class="meta" d="M${e} ${y(objetivo.kg).toFixed(1)}H${W - d}"/><text x="${W - d}" y="${(y(objetivo.kg) - 7).toFixed(1)}" text-anchor="end">objetivo ${kg(objetivo.kg)}</text>` : ''}
    ${p.length > 1 ? `<path class="ligar" d="M${p.map(pt).join('L')}"/>` : ''}
    ${t ? `<path class="tendencia" d="M${pt(t.inicio)}L${pt(t.fim)}"/>` : ''}
    ${p.map(q => `<circle cx="${x(q.dia).toFixed(1)}" cy="${y(q.kg).toFixed(1)}" r="5"/>`).join('')}
    <text x="${e}" y="${H - 8}">${curta(p[0].dia)}</text>${p.length > 1 ? `<text x="${W - d}" y="${H - 8}" text-anchor="end">${curta(p.at(-1).dia)}</text>` : ''}</svg>`;
}

function sugestao(t, faltaObjetivo) {
  if (t?.rapido) return '<div class="nota"><b>Estás a descer mais de 1 kg por semana há 3 semanas.</b> Fala com o teu médico, para confirmar que está tudo bem.</div>';
  if (!t?.estagnado || !faltaObjetivo) return '';
  const pior = LIGADOS.map(id => ({ id, ...vezes(id, 21) })).sort((a, b) => a.n / (a.total || 1) - b.n / (b.total || 1))[0];
  if (!pior.total) return '';
  return `<div class="nota"><b>O peso está parado há 3 semanas. Muda só uma coisa:</b> ${esc(habito(pior.id).nome.toLowerCase())}. Cumpriste ${pior.n} de ${pior.total} dias. ${IDEIAS[pior.id]}</div>`;
}

export function desenharPeso() {
  const p = ordenados(), ultimo = p.at(-1), t = R.tendenciaPeso(p), esta = E.pesos.find(x => x.id === R.segundaDe(E.hoje));
  const objetivos = E.config.objetivosPeso.map(o => ({ ...o, cumprido: R.objetivoCumprido(o, p) }));
  const proximo = objetivos.filter(o => !o.cumprido).sort((a, b) => Math.abs(a.kg - ultimo?.kg) - Math.abs(b.kg - ultimo?.kg))[0];
  const ritmo = !t ? (p.length ? 'A tendência aparece com 3 semanas de pesagens.' : '')
    : Math.abs(t.porSemana) < .1 ? 'Tendência: estável' : `Tendência: ${t.porSemana < 0 ? 'a descer' : 'a subir'} ${decimal(Math.abs(t.porSemana))} kg por semana`;
  $('#e-peso').innerHTML = `<h1 class="valor">${ultimo ? kg(ultimo.kg) : 'Sem pesagens'}</h1><p class="sub">${ultimo ? `${ritmo}` : 'Uma pesagem por semana chega. De preferência, sempre à mesma hora.'}</p>
    ${p.length ? grafico(p, t, proximo) : ''}
    <button class="botao${esta ? ' leve' : ''}" data-a="pesar">${esta ? 'Corrigir a pesagem' : 'Registar a pesagem'}</button>
    ${p.length ? '<button class="ligacao" data-a="pesagens">Ver todas as pesagens</button>' : ''}
    ${sugestao(t, !objetivos.length || proximo)}
    <section><h2>O que cumpri</h2><p class="sub">Últimas 4 semanas, sem contar as pausas</p>
      <ul class="barras">${LIGADOS.map(id => { const v = vezes(id, 28); return `<li><span>${esc(habito(id).nome)}</span><b>${v.total ? `${v.n} de ${v.total}` : 'sem dias'}</b><i><i style="width:${v.total ? v.n / v.total * 100 : 0}%"></i></i></li>`; }).join('')}</ul></section>
    <section><h2>Objetivos</h2>${objetivos.length ? `<ul class="lista">${objetivos.map(o => `<li><span>${kg(o.kg)}<small>${o.cumprido ? 'Cumprido' : ultimo ? `Faltam ${kg(Math.abs(o.kg - ultimo.kg))}` : ''}</small></span><button class="ligacao" data-a="apagar-objetivo" data-id="${o.id}" aria-label="Apagar objetivo ${kg(o.kg)}">Apagar</button></li>`).join('')}</ul>` : ''}
      <button class="ligacao" data-a="objetivo">Adicionar objetivo</button></section>`;
}

const campoKg = (nome, valor = '') => `<label>${nome}<input name="kg" inputmode="decimal" required maxlength="6" autocomplete="off" value="${valor}"></label>`;
Object.assign(ACOES, {
  pesar() { const x = E.pesos.find(q => q.id === R.segundaDe(E.hoje)); abrirFolha('Pesagem da semana', `<form data-f="peso">${campoKg('Peso, em kg', x ? decimal(x.kg) : '')}<label>Dia<input type="date" name="dia" required max="${E.hoje}" value="${x?.dia || E.hoje}"></label><p class="sub">Fica guardada uma pesagem por semana.</p><button class="botao">Guardar</button></form>`); },
  pesagens() { abrirFolha('Pesagens', `<ul class="lista">${ordenados().reverse().map(x => `<li><span>${kg(x.kg)}<small>${R.porExtenso(x.dia, { day: 'numeric', month: 'long', year: 'numeric' })}</small></span><button class="ligacao" data-a="apagar-peso" data-id="${x.id}" aria-label="Apagar pesagem de ${curta(x.dia)}">Apagar</button></li>`).join('')}</ul>`); },
  async 'apagar-peso'(id) { const x = E.pesos.find(q => q.id === id); await tirar('pesos', id); fecharFolha(); aviso('Pesagem apagada.', () => repor('pesos', x)); },
  objetivo() {
    if (!E.pesos.length) return aviso('Regista primeiro uma pesagem.');
    abrirFolha('Novo objetivo', `<form data-f="objetivo">${campoKg('Objetivo, em kg')}<button class="botao">Adicionar objetivo</button></form>`);
  },
  async 'apagar-objetivo'(id) { const antes = E.config.objetivosPeso; E.config.objetivosPeso = antes.filter(o => o.id !== id); await gravarConfig(); aviso('Objetivo apagado.', async () => { E.config.objetivosPeso = antes; await gravarConfig(); }); },
});
const invalido = x => { x.kg.setCustomValidity('Escreve o peso em kg, por exemplo 70,5'); x.kg.reportValidity(); x.kg.oninput = () => x.kg.setCustomValidity(''); };
Object.assign(FORMULARIOS, {
  async peso(x) { const n = lerNumero(x.kg.value); if (n === null) return invalido(x); await repor('pesos', { id: R.segundaDe(x.dia.value), dia: x.dia.value, kg: n }); fecharFolha(); },
  async objetivo(x) {
    const n = lerNumero(x.kg.value), u = ordenados().at(-1); if (n === null) return invalido(x);
    E.config.objetivosPeso.push({ id: `${Date.now()}`, kg: n, de: u.kg, desde: u.dia }); await gravarConfig(); fecharFolha();
  },
});
