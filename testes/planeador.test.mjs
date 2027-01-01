import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/planeador.js';
import { horaDeLuz, eNoite } from '../js/regras.js';

const SEXTA = '2027-01-08', SEGUNDA = '2027-01-11'; // dias úteis
const ler = (s, hoje = SEXTA, agora = 600) => P.interpretar(s, hoje, agora);
const confere = (s, esperado, hoje, agora) => { const r = ler(s, hoje, agora); for (const k in esperado) assert.equal(r[k], esperado[k], `"${s}": ${k}`); };
let n = 0;
const t = (x = {}) => ({ id: `t${++n}`, texto: 'Coisa', min: 30, dia: null, hora: null, parte: null, repete: null, feita: null, adiada: null, mexida: SEXTA, ordem: n, ...x });
const plano = (tarefas, x = {}) => P.planear({ tarefas, hoje: SEXTA, agora: 480, ...x });

test('uma tarefa simples não ganha dia nem hora', () => {
  confere('telefonar ao dentista', { texto: 'Telefonar ao dentista', dia: null, hora: null, parte: null, min: 10, minDito: false });
  confere('- comprar pão', { texto: 'Comprar pão', min: 45 });
  confere('2. ver a segunda via do cartão', { texto: 'Ver a segunda via do cartão', dia: null });
  confere('visitar a Quinta da Regaleira', { texto: 'Visitar a Quinta da Regaleira', dia: null });
  confere('ir as 2 lojas', { texto: 'Ir as 2 lojas', hora: null });
  confere('aproveitar a tarde', { texto: 'Aproveitar a tarde', parte: null });
});
test('horas', () => {
  confere('jantar sexta às 20h', { texto: 'Jantar', dia: SEXTA, hora: '20:00', min: 120 });
  confere('jantar sexta às 20h', { dia: '2027-01-15' }, SEXTA, 1260); // a hora já passou
  confere('jantar com amigos sábado às 20h30', { texto: 'Jantar com amigos', dia: '2027-01-09', hora: '20:30' });
  confere('reunião às 15', { texto: 'Reunião', hora: '15:00', dia: SEXTA });
  confere('consulta às 3h', { hora: '15:00' });
  confere('consulta às 9 da manhã', { texto: 'Consulta', hora: '09:00', dia: '2027-01-09' });
  confere('festa às 9 da noite', { hora: '21:00' });
  confere('comboio 14:05 amanhã', { texto: 'Comboio', hora: '14:05', dia: '2027-01-09' });
  confere('almoço ao meio-dia', { hora: '12:00' });
  confere('chamada 18h', { texto: 'Chamada', hora: '18:00' });
  confere('chamada às 99h', { hora: null });
});
test('duração escrita não é hora', () => {
  confere('estudar 1h30', { texto: 'Estudar', min: 90, minDito: true, hora: null });
  confere('estudar 2h sábado', { texto: 'Estudar', min: 120, hora: null, dia: '2027-01-09' });
  confere('ler 20 min', { texto: 'Ler', min: 20, hora: null });
  confere('ler durante meia hora', { texto: 'Ler', min: 30 });
  confere('reunião às 15h 45 min', { texto: 'Reunião', hora: '15:00', min: 45 });
  confere('reunião às 15h, 40 minutos', { texto: 'Reunião', hora: '15:00', min: 40 });
});
test('dias', () => {
  confere('levar o lixo hoje', { texto: 'Levar o lixo', dia: SEXTA });
  confere('levar o lixo amanhã de manhã', { texto: 'Levar o lixo', dia: '2027-01-09', parte: 'manha' });
  confere('ir ao banco depois de amanhã', { texto: 'Ir ao banco', dia: '2027-01-10' });
  confere('entregar o relatório na segunda-feira', { texto: 'Entregar o relatório', dia: SEGUNDA });
  confere('passear sexta', { dia: '2027-01-15' });
  confere('renda dia 5', { texto: 'Renda', dia: '2027-02-05' });
  confere('renovar o passe 15 de fevereiro', { texto: 'Renovar o passe', dia: '2027-02-15' });
  confere('exame 3/1', { texto: 'Exame', dia: '2028-01-03' });
  confere('coisa 31/2', { texto: 'Coisa 31/2', dia: null });
  confere('arrumar papéis para a semana', { texto: 'Arrumar papéis', dia: SEGUNDA });
  confere('ligar à avó logo à noite', { texto: 'Ligar à avó', dia: SEXTA, parte: 'noite' });
  confere('hoje', { texto: 'Hoje', dia: SEXTA });
});
test('repetições', () => {
  confere('regar as plantas todas as segundas', { texto: 'Regar as plantas', repete: 'semana', dia: SEGUNDA });
  confere('lixo todas as sextas', { repete: 'semana', dia: SEXTA });
  confere('ler todos os dias 20 min', { texto: 'Ler', repete: 'dia', min: 20, dia: SEXTA });
  confere('ver emails todos os dias úteis', { texto: 'Ver emails', repete: 'uteis', dia: SEGUNDA }, '2027-01-09');
  confere('pagar o ginásio todos os meses dia 31', { texto: 'Pagar o ginásio', repete: 'mes', dia: '2027-01-31' });
  const p = (repete, dia, hoje, x) => P.proximaVez({ repete, dia, ...x }, hoje);
  assert.equal(p('dia', '2027-01-01', SEXTA), '2027-01-09');
  assert.equal(p('uteis', SEXTA, SEXTA), SEGUNDA);
  assert.equal(p('semana', '2026-12-28', SEXTA), SEGUNDA);
  assert.equal(p('mes', '2027-01-31', '2027-01-31'), '2027-02-28');
  assert.equal(p('mes', '2027-02-28', '2027-02-28', { ancora: '2027-01-31' }), '2027-03-31');
});
test('uma duração corrigida fica para a mesma frase', () => {
  assert.equal(P.estimar('Comprar pão', [{ texto: 'comprar pão', min: 15, minDito: true }]), 15);
  assert.equal(P.estimar('Algo sem pista'), 30);
});
test('várias linhas', () => assert.deepEqual(P.linhas('a\n\n  b \r\nc'), ['a', 'b', 'c']));

const soma = (p, l, parte) => l.filter(x => p.partes[x.id] === parte).reduce((s, x) => s + x.min, 0);
test('deixa 30% livre e protege candidaturas e projeto', () => {
  const l = Array.from({ length: 30 }, () => t()), semReservas = plano(l);
  assert.ok(soma(semReservas, l, 'manha') <= 240 * .7); assert.ok(soma(semReservas, l, 'tarde') <= 300 * .7); assert.ok(soma(semReservas, l, 'noite') <= 150 * .7);
  const reservas = P.reservasDe({}, true), com = plano(l, { reservas });
  assert.ok(soma(com, l, 'manha') <= 240 * .7 - 85); assert.ok(soma(com, l, 'tarde') <= 300 * .7 - 90);
  assert.equal(Object.keys(com.partes).length + com.fora.length, 30);
});
test('reservas: feitas ou em folga não ocupam, e as protegidas mudam de parte', () => {
  assert.deepEqual(P.reservasDe({ candidaturas: true }, true).map(r => r.id), ['projeto', 'caminhar', 'treino']);
  assert.deepEqual(P.reservasDe({}, false).map(r => r.id), ['caminhar', 'treino']);
  const c = P.colocarReservas(P.reservasDe({}, true), 800);
  assert.deepEqual(c.map(r => `${r.id} ${r.parte}`), ['candidaturas tarde', 'projeto tarde', 'treino tarde']);
  assert.deepEqual(P.colocarReservas(P.reservasDe({}, true), 1400), []);
  // com jantar marcado às 20h, às 18h30 já só cabe uma hora protegida
  const jantar = t({ texto: 'Jantar', hora: '20:00', dia: SEXTA, min: 120 });
  assert.deepEqual(P.colocarReservas(P.reservasDe({}, true), 1110, [jantar]).map(r => `${r.id} ${r.parte}`), ['candidaturas noite', 'treino tarde']);
});
test('hora marcada fica sempre no sítio, mesmo num dia cheio', () => {
  const j = t({ hora: '20:00', dia: SEXTA, min: 120 }), l = [...Array.from({ length: 20 }, () => t({ dia: SEXTA })), j];
  assert.equal(plano(l).partes[j.id], 'noite');
  assert.equal(plano([t({ hora: '01:00', dia: SEXTA })]).fora.length, 0);
});
test('tarefas curtas juntam-se em blocos até 45 minutos', () => {
  const l = [t({ min: 10 }), t({ min: 60 }), t({ min: 15 }), t({ min: 15 }), t({ min: 15 })], p = plano(l);
  const blocos = P.mostrar({ plano: p, tarefas: l, hoje: SEXTA, agora: 480 }).flatMap(x => x.itens).filter(i => i.tipo === 'bloco');
  assert.equal(blocos.reduce((s, b) => s + b.tarefas.length, 0), 4);
  assert.ok(blocos.every(b => b.min <= 45)); assert.equal(blocos[0].tarefas.length, 3);
});
test('o que é para hoje vem primeiro e pode usar a folga', () => {
  const antigas = Array.from({ length: 30 }, () => t()), hoje = t({ dia: SEXTA }), atrasada = t({ dia: '2027-01-06' }), perdida = t({ dia: '2027-01-06', hora: '10:00' });
  const p = plano([...antigas, hoje, atrasada, perdida]);
  assert.equal(p.partes[hoje.id], 'manha'); assert.equal(p.partes[atrasada.id], 'manha');
  assert.ok(p.fora.includes(perdida.id)); assert.deepEqual(P.paradas([perdida], SEXTA), [perdida]);
});
test('parte do dia pedida, telefonemas só de dia, futuras de fora', () => {
  const a = t({ parte: 'noite' }), b = t({ texto: 'Telefonar ao banco', min: 10 }), c = t({ dia: SEGUNDA }), d = t({ adiada: SEGUNDA }), p = plano([a, b, c, d]);
  assert.equal(p.partes[a.id], 'noite');
  assert.ok(!(c.id in p.partes) && !p.fora.includes(c.id) && !(d.id in p.partes));
  assert.deepEqual(plano([b], { agora: 1150 }).fora, [b.id]);
});
test('uma tarefa nova não muda as outras de sítio', () => {
  const l = [t(), t({ min: 60 }), t({ min: 10 })], antes = plano(l), nova = t({ dia: SEXTA });
  const depois = plano([nova, ...l], { agora: 900, anterior: antes });
  for (const x of l) assert.equal(depois.partes[x.id], antes.partes[x.id]);
  assert.equal(depois.partes[nova.id], 'tarde');
});
test('"Perdi-me" só usa o tempo que resta', () => {
  const l = Array.from({ length: 12 }, () => t()), p = plano(l, { agora: 1020 });
  assert.ok(!Object.values(p.partes).includes('manha')); assert.ok(soma(p, l, 'tarde') <= 120 * .7); assert.ok(p.fora.length > 0);
  assert.equal(plano(l, { agora: 1500 }).fora.length, 12);
});
test('"Tenho 15 minutos" escolhe uma curta, primeiro a de hoje', () => {
  const a = t({ min: 10 }), b = t({ min: 15, dia: SEXTA }), l = [t(), a, b, t({ min: 5, dia: SEXTA, hora: '18:00' }), t({ min: 5, feita: SEXTA })];
  assert.equal(P.curta(l, SEXTA), b); assert.equal(P.curta(l, SEXTA, [b.id]), a); assert.equal(P.curta(l, SEXTA, [a.id, b.id]), b);
  assert.equal(P.curta([t()], SEXTA), null);
});
test('parada há 14 dias', () => {
  const v = t({ mexida: '2026-12-25' });
  assert.deepEqual(P.paradas([v, t({ mexida: '2026-12-26' }), t({ mexida: '2026-12-01', dia: SEGUNDA }), t({ mexida: '2026-12-01', adiada: SEGUNDA }), t({ mexida: '2026-12-01', repete: 'dia', dia: SEXTA })], SEXTA), [v]);
});
test('a luz segue o sol, no inverno e no verão', () => {
  const l = (m, d, h) => horaDeLuz(new Date(2027, m, d, h));
  for (const m of [0, 5]) for (let h = 5, antes = 0; h < 28; h++) { const x = l(m, 15, h); assert.ok(x >= antes && x <= 23); antes = x; }
  assert.equal(eNoite(l(0, 15, 12)), false); assert.equal(eNoite(l(0, 15, 19)), true); assert.equal(eNoite(l(5, 21, 2)), true);
});
