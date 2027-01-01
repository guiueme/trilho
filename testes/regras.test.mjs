// Correr com: node --test testes/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as R from '../js/regras.js';

const reg = (feitos = [], extra = {}) => ({ feitos: Object.fromEntries(feitos.map(f => [f, true])), minimos: {}, ...extra });

test('o dia muda às 4h, em hora local', () => {
  assert.equal(R.diaDe(new Date(2027, 0, 1, 3, 59)), '2026-12-31');
  assert.equal(R.diaDe(new Date(2027, 0, 1, 4, 0)), '2027-01-01');
});
test('contas com datas atravessam a mudança da hora', () => {
  assert.equal(R.diasEntre('2027-03-27', '2027-03-29'), 2);
  assert.equal(R.somarDias('2027-10-30', 2), '2027-11-01');
  assert.equal(R.segundaDe('2027-01-03'), '2026-12-28');
});
test('13 feriados nacionais, com os móveis de 2027', () => {
  const f = R.feriados(2027);
  assert.equal(f.length, 13);
  for (const d of ['2027-03-26', '2027-03-28', '2027-05-27']) assert.ok(f.includes(d), d);
});
test('alvo: dia útil usa o nível, os outros menos 2 com mínimo 2', () => {
  assert.equal(R.alvoDoDia(3, true), 3);
  assert.equal(R.alvoDoDia(3, false), 2);
  assert.equal(R.alvoDoDia(8, false), 6);
  assert.equal(R.diaUtil('2027-01-01'), false);
  assert.equal(R.diaUtil('2027-01-02'), false);
  assert.equal(R.diaUtil('2027-01-04'), true);
  assert.equal(R.diaUtil('2027-01-04', true), false);
});
test('em dia útil as candidaturas são obrigatórias, a não ser que se desligue', () => {
  const tres = reg(['caminhar', 'casa', 'treino']);
  assert.equal(R.estadoDoDia('2027-01-04', tres, 3).cumprido, false);
  assert.equal(R.estadoDoDia('2027-01-04', tres, 3, false).cumprido, true);
  assert.equal(R.estadoDoDia('2027-01-04', reg(['caminhar', 'casa', 'candidaturas']), 3).cumprido, true);
  assert.equal(R.estadoDoDia('2027-01-02', reg(['caminhar', 'casa']), 3).cumprido, true);
});
test('dia mau fica cumprido com os 3 mínimos', () => {
  const m = { andar: true, candidatura: true };
  assert.equal(R.estadoDoDia('2027-01-04', reg([], { mau: true, minimos: m }), 8).cumprido, false);
  assert.equal(R.estadoDoDia('2027-01-04', reg([], { mau: true, minimos: { ...m, projeto: true } }), 8).cumprido, true);
});
test('dia mau conta o que já estava feito nesse dia', () => {
  const r = reg(['caminhar'], { mau: true, minimos: { projeto: true } });
  assert.deepEqual(R.minimosFeitos(r), ['andar', 'projeto']);
  assert.equal(R.estadoDoDia('2027-01-04', r, 8, true, 0).cumprido, false);
  assert.equal(R.estadoDoDia('2027-01-04', r, 8, true, 1).cumprido, true);
});
test('próximos passos respeitam a ordem e a hora', () => {
  const h = [{ id: 'a', ate: '10:30' }, { id: 'b' }, { id: 'c', das: '13:00' }, { id: 'd' }];
  const ids = (hora, feitos = {}) => R.proximos(h, feitos, new Date(2027, 0, 4, hora, 0)).map(x => x.id).join('');
  assert.equal(ids(9), 'abdc');
  assert.equal(ids(11), 'bdac');
  assert.equal(ids(14, { b: true }), 'cda');
  assert.equal(ids(1), 'bcda');
});
test('nas folgas, os hábitos de trabalho ficam no fim', () => {
  const h = [{ id: 'trabalho' }, { id: 'caminhar' }, { id: 'projeto', soUteis: false }, { id: 'casa', das: '13:00' }, { id: 'treino', soUteis: true }];
  const ids = util => R.proximos(h, {}, new Date(2027, 0, 2, 9, 0), util).map(x => x.id).join(' ');
  assert.equal(ids(false), 'caminhar projeto casa trabalho treino');
  assert.equal(ids(true), 'trabalho caminhar projeto treino casa');
});
test('quando um marco passa, mostra o seguinte', () => {
  const m = [{ nome: 'b', data: '2027-02-01' }, { nome: 'a', data: '2027-01-10' }];
  assert.equal(R.proximoMarco(m, '2027-01-10').nome, 'a');
  assert.equal(R.proximoMarco(m, '2027-01-11').nome, 'b');
  assert.equal(R.proximoMarco(m, '2027-02-02'), null);
});
// Ajuda: percurso com uma lista de dias cumpridos.
const dias = (inicio, n) => Array.from({ length: n }, (_, i) => R.somarDias(inicio, i));
const andar = (hoje, cumpridos, extra = {}) => { const c = new Set(cumpridos); return R.percurso({ hoje, cumprido: d => c.has(d), ...extra }); };

test('semana incompleta: proporção arredondada, com mínimo de 3 dias', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(R.precisos), [null, null, null, 2, 3, 4, 4, 5]);
});
test('nível: 5 sobe, 2 desce, entre 3 e 8', () => {
  assert.equal(R.nivelSeguinte(4, 5, 7), 5);
  assert.equal(R.nivelSeguinte(4, 4, 7), 4);
  assert.equal(R.nivelSeguinte(4, 3, 7), 4);
  assert.equal(R.nivelSeguinte(4, 2, 7), 3);
  assert.equal(R.nivelSeguinte(3, 0, 7), 3);
  assert.equal(R.nivelSeguinte(8, 7, 7), 8);
  assert.equal(R.nivelSeguinte(5, 0, 6), 5);
  assert.equal(R.nivelSeguinte(5, 5, 6), 6);
});
test('primeira semana: 3 dias disponíveis, 2 chegam, e o ensaio não conta', () => {
  assert.equal(andar('2026-12-31', dias('2026-12-28', 4)).trocos, 0);
  assert.equal(andar('2027-01-03', ['2027-01-01']).trocos, 0);
  const p = andar('2027-01-03', [...dias('2026-12-28', 4), '2027-01-01', '2027-01-03']);
  assert.equal(p.trocos, 1);
  assert.equal(p.semanas[0].cumpridos, 2);
  assert.equal(andar('2027-01-04', dias('2027-01-01', 3)).nivel, 3);
});
test('o nível só muda à segunda-feira', () => {
  const c = dias('2027-01-04', 5);
  assert.equal(andar('2027-01-10', c).nivel, 3);
  assert.equal(andar('2027-01-11', c).nivel, 4);
  assert.equal(andar('2027-01-18', c).nivel, 3);
});
test('um ano perfeito chega ao cume e ao nível 8', () => {
  const p = andar('2027-12-31', dias(R.INICIO, 365));
  assert.equal(p.trocos, 53); assert.equal(p.nivel, 8); assert.equal(p.melhor, 365);
});
test('se faltar uma semana, o trilho continua em 2028', () => {
  const c = dias(R.INICIO, 400).filter(d => R.segundaDe(d) !== '2027-06-07');
  assert.equal(andar('2027-12-31', c).trocos, 52);
  assert.equal(andar('2028-01-09', c).trocos, 53);
});
test('o trilho nunca desce, mesmo depois de corrigir um dia', () => {
  assert.equal(andar('2027-01-11', [], { ganhas: ['2027-01-04'] }).trocos, 1);
  assert.equal(andar('2027-01-11', dias('2027-01-04', 5), { ganhas: ['2027-01-04'] }).trocos, 1);
});
test('dia a dia, com dados ao acaso: trilho nunca desce, nível entre 3 e 8, sobe no máximo 1 por semana', () => {
  let x = 7; const acaso = () => (x = (x * 16807) % 2147483647) / 2147483647;
  for (let caso = 0; caso < 12; caso++) {
    const c = new Set(), ganhas = [], pausas = [{ inicio: R.somarDias(R.INICIO, 20 + caso * 5), fim: R.somarDias(R.INICIO, 24 + caso * 7) }], sorte = .3 + caso * .06;
    let antes = { trocos: 0, nivel: 3 };
    for (let i = 0; i < 150; i++) {
      const hoje = R.somarDias(R.INICIO, i); if (acaso() < sorte) c.add(hoje);
      const p = R.percurso({ hoje, cumprido: d => c.has(d), pausas, ganhas });
      assert.ok(p.trocos >= antes.trocos && p.trocos - antes.trocos <= 1);
      assert.ok(p.nivel >= 3 && p.nivel <= 8 && Math.abs(p.nivel - antes.nivel) <= 1);
      if (p.nivel !== antes.nivel) assert.equal(R.segundaDe(hoje), hoje);
      p.semanas.filter(s => s.fechada && s.ganha && !ganhas.includes(s.segunda)).forEach(s => ganhas.push(s.segunda));
      antes = p;
    }
  }
});
test('pausa congela nível, sequência e trilho', () => {
  const antes = dias('2027-01-04', 12), pausas = [{ inicio: '2027-01-16', fim: '2027-01-31' }];
  const p = andar('2027-02-01', antes, { pausas });
  assert.equal(p.seguidos, 12); assert.equal(p.nivel, 5); assert.equal(p.trocos, 2);
  assert.equal(p.semanas.at(-2).alvo, null);
  assert.equal(andar('2027-02-01', antes).seguidos, 0);
});
test('dias seguidos: hoje por cumprir não quebra, ontem por cumprir quebra', () => {
  assert.equal(andar('2027-01-06', dias('2027-01-04', 2)).seguidos, 2);
  const p = andar('2027-01-07', dias('2027-01-04', 2));
  assert.equal(p.seguidos, 0); assert.equal(p.melhor, 2);
});
const pesagens = (...kg) => kg.map((k, i) => ({ dia: R.somarDias('2027-01-04', i * 7), kg: k }));
test('peso: estagnado, a descer depressa e sem dados que cheguem', () => {
  assert.equal(R.tendenciaPeso(pesagens(50, 50.1)), null);
  assert.equal(R.tendenciaPeso(pesagens(50, 50.1, 49.9, 50)).estagnado, true);
  assert.equal(R.tendenciaPeso(pesagens(50, 49.7, 49.4, 49)).estagnado, false);
  assert.equal(R.tendenciaPeso(pesagens(50, 48.8, 47.5, 46.3)).rapido, true);
  assert.equal(R.tendenciaPeso(pesagens(50, 49.2, 48.4, 47.6)).rapido, false);
  assert.equal(R.tendenciaPeso(pesagens(50, 48, 46)), null);
});
test('objetivo de peso funciona nos dois sentidos', () => {
  const o = { kg: 48, de: 50, desde: '2027-01-04' };
  assert.equal(R.objetivoCumprido(o, pesagens(50, 49)), false);
  assert.equal(R.objetivoCumprido(o, pesagens(50, 48)), true);
  assert.equal(R.objetivoCumprido({ ...o, kg: 52 }, pesagens(50, 52.1)), true);
});
test('hábitos em destaque: pelo menos 5, os obrigatórios entram, os feitos ficam', () => {
  const h = ['trabalho', 'caminhar', 'foco', 'casa', 'treino', 'gosto', 'projeto', 'candidaturas'].map(id => ({ id }));
  const ids = (feitos, x) => R.habitosDoDia(h, feitos, { util: true, alvo: 3, faltaCandidaturas: !feitos.candidaturas, ...x }).map(q => q.id);
  assert.deepEqual(ids({}), ['trabalho', 'caminhar', 'foco', 'casa', 'candidaturas']);
  assert.deepEqual(ids({ candidaturas: true }), ids({}));
  assert.deepEqual(ids({ gosto: true }), ['trabalho', 'caminhar', 'foco', 'casa', 'gosto', 'candidaturas']);
  assert.deepEqual(ids({}, { util: false, alvo: 2, faltaCandidaturas: false }), ['caminhar', 'foco', 'casa', 'treino', 'gosto']);
  assert.equal(ids({}, { alvo: 7 }).length, 7);
});
test('a versão do modo offline corresponde aos ficheiros', () => {
  const raiz = new URL('../', import.meta.url), sw = readFileSync(new URL('sw.js', raiz), 'utf8');
  const lista = [...sw.match(/FICHEIROS = \[(.*?)\]/s)[1].matchAll(/'(.+?)'/g)].map(m => m[1]).filter(f => f !== './');
  const h = createHash('sha256');
  for (const f of lista) h.update(readFileSync(new URL(f, raiz)));
  assert.equal(sw.match(/VERSAO = '(.*?)'/)[1], h.digest('hex').slice(0, 10), 'atualiza VERSAO em sw.js');
});
