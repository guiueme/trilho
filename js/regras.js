// Regras do dia. Funções puras, sem acesso a dados nem ao ecrã.

export const INICIO = '2027-01-01'; // antes disto é ensaio
export const HORA_VIRAGEM = 4; // o dia muda às 4h
export const NIVEL_INICIAL = 3;
export const META_CANDIDATURAS = 8;

const dois = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
// Meio-dia local evita erros na mudança da hora.
const deISO = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };

export function diaDe(agora = new Date()) {
  const d = new Date(agora);
  if (d.getHours() < HORA_VIRAGEM) d.setDate(d.getDate() - 1);
  return iso(d);
}
export function somarDias(dia, n) { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); }
export function diasEntre(a, b) { return Math.round((deISO(b) - deISO(a)) / 864e5); }
export function segundaDe(dia) { return somarDias(dia, -((deISO(dia).getDay() + 6) % 7)); }
export function porExtenso(dia, opcoes = { weekday: 'long', day: 'numeric', month: 'long' }) {
  return new Intl.DateTimeFormat('pt-PT', opcoes).format(deISO(dia));
}

function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const x = h + l - 7 * m + 114;
  return `${ano}-${dois(Math.floor(x / 31))}-${dois((x % 31) + 1)}`;
}
// Os 13 feriados nacionais obrigatórios. Carnaval e municipal marcam-se como folga.
export function feriados(ano) {
  const p = pascoa(ano);
  return ['01-01', '04-25', '05-01', '06-10', '08-15', '10-05', '11-01', '12-01', '12-08', '12-25']
    .map(d => `${ano}-${d}`).concat(somarDias(p, -2), p, somarDias(p, 60)).sort();
}
export function diaUtil(dia, folga = false) {
  const s = deISO(dia).getDay();
  return !folga && s !== 0 && s !== 6 && !feriados(Number(dia.slice(0, 4))).includes(dia);
}
export function alvoDoDia(nivel, util) { return util ? nivel : Math.max(2, nivel - 2); }

export const MINIMOS = [
  { id: 'andar', nome: '10 min a andar', habito: 'caminhar', tempo: true },
  { id: 'candidatura', nome: '1 candidatura', habito: 'candidaturas' },
  { id: 'projeto', nome: '10 min de projeto', habito: 'projeto', tempo: true, projeto: true },
];

// Na versão mínima conta também o que já se fez nesse dia: o hábito completo, ou uma candidatura somada.
export function minimosFeitos(registo, candidaturas = 0) {
  return MINIMOS.filter(m => registo.minimos[m.id] || registo.feitos[m.habito] || (m.id === 'candidatura' && candidaturas > 0)).map(m => m.id);
}
// registo: { feitos, folga, mau, minimos }. candidaturas: quantas foram somadas nesse dia.
export function estadoDoDia(dia, registo, nivel, candidaturasObrigatorias = true, candidaturas = 0) {
  const util = diaUtil(dia, registo.folga);
  const alvo = alvoDoDia(nivel, util);
  const feitos = Object.values(registo.feitos).filter(Boolean).length;
  const faltaCandidaturas = util && candidaturasObrigatorias && !registo.feitos.candidaturas;
  const minimo = Boolean(registo.mau) && minimosFeitos(registo, candidaturas).length === MINIMOS.length;
  return { util, alvo, feitos, faltaCandidaturas, cumprido: minimo || (feitos >= alvo && !faltaCandidaturas) };
}

// Minutos do dia. As horas antes das 4h ainda são do dia anterior: 1h conta como 25h.
export const minutos = h => { const [a, b] = h.split(':').map(Number); return (a < HORA_VIRAGEM ? a + 24 : a) * 60 + b; };
// Hábitos de trabalho: em dias de folga não são prioridade. Pode mudar-se em cada hábito.
const DE_TRABALHO = ['trabalho', 'candidaturas', 'projeto'];
export const soDiasUteis = h => h.soUteis ?? DE_TRABALHO.includes(h.id);
// Por fazer, na ordem da lista. Os que não são para esta hora vão para o fim e, nas folgas, os de trabalho ficam em último.
export function proximos(habitos, feitos, agora = new Date(), util = true) {
  const t = minutos(`${agora.getHours()}:${agora.getMinutes()}`);
  const naHora = h => (!h.das || t >= minutos(h.das)) && (!h.ate || t < minutos(h.ate));
  const grupo = h => (!util && soDiasUteis(h) ? 2 : naHora(h) ? 0 : 1);
  return habitos.filter(h => !feitos[h.id]).sort((a, b) => grupo(a) - grupo(b));
}
// Os hábitos a mostrar em destaque: os que o dia pede, no mínimo 5, pela ordem da lista. Não mudam ao longo do dia,
// e os que já estão feitos aparecem sempre. Nas folgas, os de trabalho ficam para o fim.
export const DESTAQUE = 5;
export function habitosDoDia(habitos, feitos, { util, alvo, faltaCandidaturas }) {
  const peso = h => (util ? (h.id === 'candidaturas' && (faltaCandidaturas || feitos.candidaturas) ? 0 : 1) : soDiasUteis(h) ? 1 : 0);
  const primeiros = [...habitos].sort((a, b) => peso(a) - peso(b)).slice(0, Math.max(DESTAQUE, alvo));
  return habitos.filter(h => primeiros.includes(h) || feitos[h.id]);
}
export function proximoMarco(marcos, dia) {
  return marcos.filter(m => m.data >= dia).sort((a, b) => a.data.localeCompare(b.data))[0] || null;
}

// ---------- semanas, nível, trilho e sequência ----------
export const TROCOS = 53;
export const NIVEL_MAXIMO = 8;
const PROPORCAO = 5 / 7;

export const emPausa = (dia, pausas) => pausas.find(p => dia >= p.inicio && dia <= p.fim) || null;
// Dias a cumprir para a semana contar. null: a semana não conta, nem a favor nem contra.
export function precisos(disponiveis) {
  return disponiveis < 3 ? null : Math.round(disponiveis * PROPORCAO);
}
export function nivelSeguinte(nivel, cumpridos, disponiveis) {
  if (cumpridos >= 5) return Math.min(NIVEL_MAXIMO, nivel + 1);
  if (disponiveis === 7 && cumpridos <= 2) return Math.max(NIVEL_INICIAL, nivel - 1);
  return nivel;
}

// Conta tudo a partir dos dias guardados.
// cumprido(dia, nivelDaSemana) diz se o dia ficou cumprido. ganhas: segundas-feiras já contadas (o trilho nunca desce).
export function percurso({ hoje, cumprido, pausas = [], ganhas = [] }) {
  const semanas = [], conta = new Set(ganhas);
  let nivel = NIVEL_INICIAL, seguidos = 0, melhor = 0;
  for (let s = segundaDe(INICIO); s <= hoje; s = somarDias(s, 7)) {
    const dias = Array.from({ length: 7 }, (_, i) => somarDias(s, i)).filter(d => d >= INICIO && !emPausa(d, pausas));
    let cumpridos = 0;
    for (const d of dias) {
      if (d > hoje) break;
      if (cumprido(d, nivel)) { cumpridos++; seguidos++; melhor = Math.max(melhor, seguidos); }
      else if (d < hoje) seguidos = 0; // hoje ainda pode ser cumprido
    }
    const alvo = precisos(dias.length), ganha = alvo !== null && cumpridos >= alvo, fechada = somarDias(s, 6) < hoje;
    if (ganha) conta.add(s);
    semanas.push({ segunda: s, nivel, cumpridos, disponiveis: dias.length, alvo, ganha, fechada });
    if (fechada) nivel = nivelSeguinte(nivel, cumpridos, dias.length);
  }
  return { nivel, seguidos, melhor, semanas, trocos: Math.min(TROCOS, conta.size) };
}

// ---------- peso ----------
// pesos: [{ dia, kg }]. Olha para as pesagens das últimas 3 semanas (4 pesagens semanais).
export function tendenciaPeso(pesos) {
  const p = [...pesos].sort((a, b) => a.dia.localeCompare(b.dia));
  const fim = p.at(-1);
  if (!fim) return null;
  const janela = p.map(x => ({ x: diasEntre(fim.dia, x.dia) / 7, y: x.kg })).filter(q => q.x >= -3.9);
  if (janela.length < 3 || janela[0].x > -2.1) return null;
  const mx = janela.reduce((s, q) => s + q.x, 0) / janela.length, my = janela.reduce((s, q) => s + q.y, 0) / janela.length;
  const porSemana = janela.reduce((s, q) => s + (q.x - mx) * (q.y - my), 0) / janela.reduce((s, q) => s + (q.x - mx) ** 2, 0);
  const completa = janela[0].x <= -2.7;
  return {
    porSemana,
    inicio: { dia: somarDias(fim.dia, Math.round(janela[0].x * 7)), kg: my + porSemana * (janela[0].x - mx) },
    fim: { dia: fim.dia, kg: my - porSemana * mx },
    rapido: completa && porSemana < -1,
    estagnado: completa && Math.abs(porSemana * 3) < 0.3,
  };
}
export function objetivoCumprido(objetivo, pesos) {
  return pesos.some(p => p.dia >= objetivo.desde && (objetivo.de >= objetivo.kg ? p.kg <= objetivo.kg : p.kg >= objetivo.kg));
}

// ---------- luz ----------
// Hora de luz para a cena: 7 é o nascer do sol, 13 o meio do dia, 18.75 o pôr do sol. Calculada para o centro de Portugal.
export function horaDeLuz(agora = new Date()) {
  const ano = agora.getFullYear(), n = Math.round((new Date(ano, agora.getMonth(), agora.getDate(), 12) - new Date(ano, 0, 1, 12)) / 864e5);
  const inclinacao = -23.44 * Math.cos((n + 10) * 2 * Math.PI / 365) * Math.PI / 180, lat = 39.5 * Math.PI / 180;
  const meioDia = 12.55 - agora.getTimezoneOffset() / 60, meio = Math.acos(-Math.tan(lat) * Math.tan(inclinacao)) * 12 / Math.PI + .08;
  const h = (agora.getHours() < HORA_VIRAGEM ? 24 : 0) + agora.getHours() + agora.getMinutes() / 60;
  const pontos = [[0, 5], [meioDia - meio - .8, 6], [meioDia - meio, 7], [meioDia, 13], [meioDia + meio, 18.75], [meioDia + meio + 1.2, 21.5], [28, 23]];
  const i = pontos.findIndex(p => h <= p[0]), [a, b] = [pontos[i - 1], pontos[i]];
  return a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]);
}
export const eNoite = luz => luz < 6.75 || luz >= 19;
