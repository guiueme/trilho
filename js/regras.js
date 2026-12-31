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
  { id: 'andar', nome: '10 min a andar', tempo: true },
  { id: 'candidatura', nome: '1 candidatura' },
  { id: 'projeto', nome: '10 min de projeto', tempo: true, projeto: true },
];

// registo: { feitos, folga, mau, minimos }
export function estadoDoDia(dia, registo, nivel, candidaturasObrigatorias = true) {
  const util = diaUtil(dia, registo.folga);
  const alvo = alvoDoDia(nivel, util);
  const feitos = Object.values(registo.feitos).filter(Boolean).length;
  const faltaCandidaturas = util && candidaturasObrigatorias && !registo.feitos.candidaturas;
  const minimo = Boolean(registo.mau) && MINIMOS.every(m => registo.minimos[m.id]);
  return { util, alvo, feitos, faltaCandidaturas, cumprido: minimo || (feitos >= alvo && !faltaCandidaturas) };
}

const minutos = h => { const [a, b] = h.split(':').map(Number); return (a < HORA_VIRAGEM ? a + 24 : a) * 60 + b; };
// Por fazer, na ordem da lista. Os que não são para esta hora ficam no fim.
export function proximos(habitos, feitos, agora = new Date()) {
  const t = minutos(`${agora.getHours()}:${agora.getMinutes()}`);
  const naHora = h => (!h.das || t >= minutos(h.das)) && (!h.ate || t < minutos(h.ate));
  const falta = habitos.filter(h => !feitos[h.id]);
  return [...falta.filter(naHora), ...falta.filter(h => !naHora(h))];
}
export function proximoMarco(marcos, dia) {
  return marcos.filter(m => m.data >= dia).sort((a, b) => a.data.localeCompare(b.data))[0] || null;
}
