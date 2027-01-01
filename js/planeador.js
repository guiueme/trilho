// Tarefas: perceber o que foi escrito, estimar a duração e distribuir pelo dia.
// Funções puras e isoladas. Para juntar IA um dia, basta trocar `interpretar`, `estimar` ou `planear`
// por versões que recebam e devolvam o mesmo formato. O resto da app não muda.
import { diasEntre, diaUtil, minutos, segundaDe, somarDias } from './regras.js';

export const PARTES = [
  { id: 'manha', nome: 'Manhã', de: 540, ate: 780 }, // 9h às 13h
  { id: 'tarde', nome: 'Tarde', de: 780, ate: 1140 }, // 13h às 19h
  { id: 'noite', nome: 'Noite', de: 1140, ate: 1350 }, // 19h às 22h30
];
export const LIVRE = .3; // parte do tempo que fica sempre por ocupar
export const CURTA = 15, BLOCO = 45, PARADA = 14, ADIAR = 7, SEM_PISTA = 30;
const REFEICOES = [{ nome: 'almoc', de: 780, min: 60 }, { nome: 'jant', de: 1200, min: 60 }];
// Tempo guardado para hábitos. Candidaturas e projeto são protegidos: se a parte do dia já passou, mudam para a seguinte.
const RESERVAS = [
  { id: 'candidaturas', parte: 'manha', min: 60, protegido: true },
  { id: 'projeto', parte: 'tarde', min: 60, protegido: true },
  { id: 'caminhar', parte: 'manha', min: 25 },
  { id: 'treino', parte: 'tarde', min: 30 },
];
export const reservasDe = (feitos, util) => RESERVAS.filter(r => !feitos[r.id] && (util || !r.protegido));

// Sem acentos e em minúsculas, com o mesmo comprimento do original.
export const simples = s => Array.from({ length: s.length }, (_, i) => s[i].normalize('NFD')[0].toLowerCase()[0]).join('');

// ---------- duração ----------
const DURACOES = [
  [/\b(jant(ar|a)|almoc(o|ar)|festa|concerto|cinema|aniversario|teatro|jogo)\b/, 120],
  [/\b(entrevista|reuniao|consulta|medico|dentista|exame|aula|oficina|cabeleireiro|limpar a casa|limpezas|aspirar|cozinhar|estudar)\b/, 60],
  [/\b(compras|comprar|supermercado|correios|banco|financas|farmacia|ginasio|loja|ir a|ir ao|levantar|buscar|visitar)\b/, 45],
  [/\b(roupa|loica|cv|curriculo|carta|relatorio|preparar|arrumar|rever|escrever)\b/, 30],
  [/\b(ler|regar|lixo|inscrever|preencher|digitalizar|organizar)\b/, 15],
  [/\b(telefonar|ligar|email|e-mail|mail|mensagem|responder|marcar|confirmar|enviar|mandar|avisar|perguntar|agendar|pedir)\b/, 10],
  [/\b(pagar|imprimir|transferir|transferencia|renovar|cancelar|descarregar|ver)\b/, 5],
];
// "Telefonar ao dentista" é um telefonema: se a frase começa por um verbo conhecido, ele decide.
// historico: tarefas em que o Gui corrigiu a duração. A mesma frase volta a ter a mesma duração.
export function estimar(texto, historico = []) {
  const s = simples(texto).trim();
  const igual = historico.filter(t => t.minDito && simples(t.texto).trim() === s).at(-1);
  if (igual) return igual.min;
  const inicio = DURACOES.find(([r]) => s.search(r) === 0);
  return (inicio || DURACOES.find(([r]) => r.test(s)))?.[1] ?? SEM_PISTA;
}

// ---------- perceber uma linha ----------
const SEMANA = ['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo'];
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dois = n => String(n).padStart(2, '0');
const existe = (a, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(a, m, 0).getDate();
const noMes = (a, m, d) => `${a}-${dois(m)}-${dois(Math.min(d, new Date(a, m, 0).getDate()))}`;

// agora: minutos desde a meia-noite (as horas antes das 4h contam como 24h ou mais).
export function interpretar(linha, hoje, agora = 0, historico = []) {
  let s = linha.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+/, '').replace(/\s+/g, ' ').trim();
  const original = s, r = { dia: null, hora: null, min: null, parte: null, repete: null };
  const tirar = (regra, usar) => {
    const m = regra.exec(simples(s));
    if (!m || usar(m) === false) return false;
    s = `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`;
    return true;
  };
  const diaSemana = (nome, comHoje) => { const d = somarDias(segundaDe(hoje), SEMANA.indexOf(nome)); return d > hoje || (comHoje && d === hoje) ? d : somarDias(d, 7); };

  // repetições
  tirar(/\btodos os dias uteis\b|\bnos dias uteis\b|\bde segunda a sexta\b/, () => { r.repete = 'uteis'; })
    || tirar(/\btodos os dias (\d{1,2}) d[eo] (?:cada )?mes\b/, m => { if (!existe(2028, 1, +m[1])) return false; r.repete = 'mes'; r.dia = diaDoMes(+m[1]); })
    || tirar(/\btodos os dias\b|\bdiariamente\b/, () => { r.repete = 'dia'; })
    || tirar(/\btod[ao]s [ao]s (segunda|terca|quarta|quinta|sexta|sabado|domingo)s?(?:[- ]feiras?)?\b/, m => { r.repete = 'semana'; r.dia = diaSemana(m[1], true); })
    || tirar(/\btodas as semanas\b|\bsemanalmente\b/, () => { r.repete = 'semana'; })
    || tirar(/\btodos os meses\b|\bmensalmente\b/, () => { r.repete = 'mes'; });
  function diaDoMes(d) {
    let [a, m] = hoje.split('-').map(Number);
    if (noMes(a, m, d) < hoje) { m++; if (m > 12) { m = 1; a++; } }
    return noMes(a, m, d);
  }

  // horas
  const porHora = (h, m, quando, certa) => {
    h = Number(h); m = Number(m || 0);
    if (h > 24 || m > 59) return false;
    if (h < 12 && (quando === 'tarde' || quando === 'noite')) h += 12;
    else if (!quando && !certa && h >= 1 && h < 7) h += 12; // "às 3h" é de tarde
    r.hora = `${dois(h % 24)}:${dois(m)}`;
  };
  tirar(/\b(?:as|pelas|a partir das) (\d{1,2}) ?(?:h|:|horas\b)(\d{2})?\b(?: da (manha|tarde|noite)\b)?/, m => porHora(m[1], m[2], m[3]))
    || tirar(/\b(?:as|pelas) (\d{1,2})(?: da (manha|tarde|noite)\b|(?= ?(?:$|,|com |na |no |em |hoje\b|amanha\b)))/, m => porHora(m[1], 0, m[2]))
    || tirar(/\bao meio[- ]dia\b/, () => porHora(12, 0))
    || tirar(/\b(\d{1,2}):(\d{2})\b/, m => porHora(m[1], m[2], null, true))
    || tirar(/\b(\d{1,2}) ?h(\d{2})?\b/, m => (Number(m[1]) < 7 ? false : porHora(m[1], m[2])));

  // duração escrita
  const porMin = n => { if (n < 1 || n > 600) return false; r.min = n; };
  const ANTES = '(?:\\b(?:durante|cerca de|por) )?';
  tirar(new RegExp(`${ANTES}\\b(\\d{1,2}) ?h(?:oras?)?(?: ?e)? ?(\\d{2})? ?(?:min(?:utos)?)?\\b`), m => porMin(m[1] * 60 + Number(m[2] || 0)))
    || tirar(new RegExp(`${ANTES}\\b(\\d{1,3}) ?(?:minutos?|mins?)\\b`), m => porMin(Number(m[1])))
    || tirar(new RegExp(`${ANTES}\\bmeia hora\\b`), () => porMin(30))
    || tirar(new RegExp(`${ANTES}\\buma hora\\b`), () => porMin(60));

  // parte do dia
  tirar(/\b(?:logo |hoje |esta |de |pela |ja )?(a )?(manha|tarde|noite)\b/, m => {
    const inicio = m[0].split(' ')[0];
    const acento = m[1] && /à/i.test(s.slice(m.index, m.index + m[0].length));
    if (!acento && !(inicio === 'esta' || inicio === 'logo' || (inicio === 'de' && m[2] === 'manha') || inicio === 'pela')) return false;
    r.parte = m[2];
    if (['esta', 'logo', 'hoje'].includes(inicio)) r.dia ||= hoje;
  });

  // dia
  const porData = (d, m, a) => {
    d = Number(d); m = Number(m);
    const ano = a ? Number(a) + (Number(a) < 100 ? 2000 : 0) : Number(hoje.slice(0, 4));
    if (!existe(ano, m, d)) return false;
    r.dia = `${ano}-${dois(m)}-${dois(d)}`;
    if (!a && r.dia < hoje) { if (!existe(ano + 1, m, d)) return false; r.dia = `${ano + 1}-${dois(m)}-${dois(d)}`; }
  };
  const EM = '(?:\\b(?:na|no|em|para|ate|a|ao) )?';
  tirar(/\bdepois de amanha\b/, () => { r.dia = somarDias(hoje, 2); })
    || tirar(/\bamanha\b/, () => { r.dia = somarDias(hoje, 1); })
    || tirar(/\bhoje\b/, () => { r.dia = hoje; })
    || tirar(new RegExp(`${EM}(?:\\bdia )?\\b(\\d{1,2}) de (${MESES.join('|')})(?: de (20\\d\\d))?\\b`), m => porData(m[1], MESES.indexOf(m[2]) + 1, m[3]))
    || tirar(new RegExp(`${EM}(?:\\bdia )?\\b(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?\\b`), m => porData(m[1], m[2], m[3]))
    || tirar(new RegExp(`${EM}\\bdia (\\d{1,2})\\b`), m => { if (!existe(2028, 1, +m[1])) return false; r.dia = diaDoMes(+m[1]); })
    || tirar(/\b(?:para a|na) (?:proxima )?semana(?: que vem)?\b|\bproxima semana\b/, () => { r.dia = somarDias(segundaDe(hoje), 7); })
    || tirar(/\b(?:n?o|este) fim[- ]de[- ]semana\b/, () => { const x = somarDias(segundaDe(hoje), 5); r.dia = x < hoje ? hoje : x; })
    || tirar(new RegExp(`${EM}(?:\\b(?:proxim[ao]|est[ea]) )?\\b(${SEMANA.join('|')})(-feira| feira)?\\b(?! (?:via|volta|vez|fase|parte|mao|opcao|d[aeo])\\b)`),
      m => { r.dia = diaSemana(m[1], Boolean(r.hora) && minutos(r.hora) > agora && !/proxim/.test(m[0])); });

  if (r.hora) { r.parte = null; r.dia ||= minutos(r.hora) > agora ? hoje : somarDias(hoje, 1); }
  if (r.repete && !r.dia) r.dia = r.repete === 'uteis' && !diaUtil(hoje) ? proximaVez({ repete: 'uteis', dia: hoje }, hoje) : hoje;

  s = s.replace(/\s+/g, ' ').replace(/ ([,.;:])/g, '$1').replace(/^[\s,;:.–-]+|[\s,;:–-]+$/g, '');
  for (let antes; antes !== s;) { antes = s; s = s.replace(/[\s,]+(?:às|as|na|no|em|de|da|do|para|até|ao|à|e|durante|pelas)$/i, ''); }
  s ||= original;
  const texto = s[0] ? s[0].toUpperCase() + s.slice(1) : '';
  return { texto, ...r, min: r.min ?? estimar(texto, historico), minDito: r.min !== null };
}
export const linhas = texto => texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

// ---------- repetir ----------
// Próxima data de uma tarefa que se repete, sempre depois de hoje.
export function proximaVez(t, hoje) {
  let d = t.dia || hoje;
  if (t.repete === 'dia') return somarDias(d > hoje ? d : hoje, 1);
  if (t.repete === 'uteis') { d = d > hoje ? d : hoje; do d = somarDias(d, 1); while (!diaUtil(d)); return d; }
  if (t.repete === 'semana') { do d = somarDias(d, 7); while (d <= hoje); return d; }
  const alvo = Number((t.ancora || d).slice(8)); // dia 31 volta ao 31 depois de um mês curto
  let [a, m] = d.split('-').map(Number);
  do { m++; if (m > 12) { m = 1; a++; } d = noMes(a, m, alvo); } while (d <= hoje);
  return d;
}

// ---------- escolher ----------
export const futura = (t, hoje) => Boolean((t.dia && t.dia > hoje) || (t.adiada && t.adiada > hoje));
export const porDespachar = (tarefas, hoje) => tarefas.filter(t => !t.feita && !futura(t, hoje));
const paraHoje = (t, hoje) => Boolean(t.dia) && t.dia <= hoje;
const marcada = (t, hoje) => Boolean(t.hora) && t.dia === hoje;
// Uma hora marcada que já passou de dia: não volta ao plano sozinha, a app pergunta.
export const perdida = (t, hoje) => Boolean(t.hora) && Boolean(t.dia) && t.dia < hoje && !t.repete;
const ordem = hoje => (a, b) => paraHoje(b, hoje) - paraHoje(a, hoje) || Boolean(b.parte) - Boolean(a.parte) || (a.dia || '').localeCompare(b.dia || '') || a.ordem - b.ordem;
// Telefonemas e lojas não se resolvem à noite.
const soDeDia = t => /\b(telefonar|banco|financas|correios|farmacia|camara|loja|dentista|medico)\b/.test(simples(t.texto));

export function curta(tarefas, hoje, saltar = [], max = CURTA) {
  const l = porDespachar(tarefas, hoje).filter(t => t.min <= max && !marcada(t, hoje) && !perdida(t, hoje)).sort(ordem(hoje));
  return l.find(t => !saltar.includes(t.id)) || l[0] || null;
}
export function paradas(tarefas, hoje) {
  return porDespachar(tarefas, hoje).filter(t => perdida(t, hoje) || (!t.repete && diasEntre(t.mexida, hoje) >= PARADA)).sort((a, b) => perdida(b, hoje) - perdida(a, hoje) || a.mexida.localeCompare(b.mexida) || a.ordem - b.ordem);
}

// ---------- distribuir pelo dia ----------
const parteDaHora = h => (PARTES.find(p => minutos(h) < p.ate) || PARTES.at(-1)).id;
const sobreposto = (de, min, a, b) => Math.max(0, Math.min(de + min, b) - Math.max(de, a));
const fixasDe = (tarefas, hoje) => porDespachar(tarefas, hoje).filter(t => marcada(t, hoje));
// Minutos que restam em cada parte do dia, sem as refeições, e quantos deles já têm hora marcada.
function tempos(fixas, agora) {
  return Object.fromEntries(PARTES.map(p => {
    const de = Math.max(p.de, agora);
    const refeicao = REFEICOES.filter(x => x.de >= p.de && x.de < p.ate && !fixas.some(t => simples(t.texto).includes(x.nome))).reduce((n, x) => n + sobreposto(x.de, x.min, de, p.ate), 0);
    const marcado = fixas.filter(t => parteDaHora(t.hora) === p.id && minutos(t.hora) + t.min > de).reduce((n, t) => n + t.min, 0);
    return [p.id, { ha: Math.max(0, p.ate - de - refeicao), marcado }];
  }));
}
// Junta as reservas à parte do dia onde ainda cabem, ao lado do que tem hora marcada.
export function colocarReservas(reservas, agora, fixas = []) {
  const sobra = Object.fromEntries(Object.entries(tempos(fixas, agora)).map(([id, x]) => [id, x.ha - x.marcado]));
  return reservas.flatMap(r => {
    const i = PARTES.findIndex(p => p.id === r.parte);
    const p = PARTES.slice(i, r.protegido ? undefined : i + 1).find(x => sobra[x.id] >= r.min);
    if (!p) return [];
    sobra[p.id] -= r.min;
    return [{ ...r, parte: p.id }];
  });
}
// Devolve { partes: { id: 'manha' | 'tarde' | 'noite' }, fora: [ids que ficam na lista] }.
// anterior: um plano já feito. O que lá está não muda de sítio, só se arruma o que é novo.
export function planear({ tarefas, hoje, agora, reservas = [], anterior = { partes: {}, fora: [] } }) {
  const ativas = porDespachar(tarefas, hoje), partes = {}, fora = [], curtas = {};
  const fixas = fixasDe(tarefas, hoje), postas = colocarReservas(reservas, agora, fixas), tempo = tempos(fixas, agora);
  const livre = {}, total = {};
  for (const p of PARTES) {
    const { ha, marcado } = tempo[p.id], ocupado = marcado + postas.filter(r => r.parte === p.id).reduce((n, r) => n + r.min, 0);
    livre[p.id] = ha * (1 - LIVRE) - ocupado; total[p.id] = ha - ocupado; curtas[p.id] = 0;
  }
  const por = (t, p) => { partes[t.id] = p; livre[p] -= t.min; total[p] -= t.min; if (t.min <= CURTA) curtas[p] += t.min; };
  for (const t of fixas) partes[t.id] = parteDaHora(t.hora);
  const novas = [];
  for (const t of ativas) {
    if (partes[t.id]) continue;
    if (perdida(t, hoje)) { fora.push(t.id); continue; }
    if (anterior.partes[t.id]) por(t, anterior.partes[t.id]);
    else if (anterior.fora.includes(t.id)) fora.push(t.id);
    else novas.push(t);
  }
  for (const t of novas.sort(ordem(hoje))) {
    // O que é mesmo para hoje pode usar a folga. O resto não.
    const cabe = p => (paraHoje(t, hoje) ? total : livre)[p] >= t.min;
    const desde = t.parte ? PARTES.findIndex(p => p.id === t.parte) : 0;
    const lugares = PARTES.slice(desde).map(p => p.id).filter(p => !(p === 'noite' && soDeDia(t) && t.parte !== 'noite')).filter(cabe);
    const bloco = t.min <= CURTA && !t.parte && lugares.find(p => curtas[p] > 0 && curtas[p] + t.min <= BLOCO);
    const p = bloco || lugares[0];
    if (p) por(t, p); else fora.push(t.id);
  }
  return { partes, fora };
}
// O plano pronto a mostrar: por cada parte do dia, horas marcadas, tempo protegido, blocos de curtas e o resto.
export function mostrar({ plano, tarefas, hoje, agora, reservas = [] }) {
  const postas = colocarReservas(reservas, agora, fixasDe(tarefas, hoje)).filter(r => r.protegido);
  return PARTES.map(p => {
    const daqui = tarefas.filter(t => plano.partes[t.id] === p.id).sort(ordem(hoje));
    const itens = [
      ...daqui.filter(t => marcada(t, hoje)).sort((a, b) => minutos(a.hora) - minutos(b.hora)).map(t => ({ tipo: 'hora', tarefas: [t], min: t.min })),
      ...postas.filter(r => r.parte === p.id).map(r => ({ tipo: 'protegido', habito: r.id, tarefas: [], min: r.min })),
    ];
    let bloco = null;
    for (const t of daqui.filter(x => !marcada(x, hoje) && x.min <= CURTA)) {
      if (!bloco || bloco.min + t.min > BLOCO) itens.push(bloco = { tipo: 'bloco', tarefas: [], min: 0 });
      bloco.tarefas.push(t); bloco.min += t.min;
    }
    itens.push(...daqui.filter(t => !marcada(t, hoje) && t.min > CURTA).map(t => ({ tipo: 'tarefa', tarefas: [t], min: t.min })));
    return { ...p, itens };
  });
}
