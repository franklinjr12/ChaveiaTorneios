import { describe, expect, it } from 'vitest';
import { bracketOrder, buildKnockout, seedList } from './bracket';
import { computeEstimates, averageDuration, shownDelay } from './estimate';
import { configFrom, drawGroups, generateSchedule, groupCount, roundRobin, validateSchedule } from './schedule';
import { fromSets, isSetOver, randomSets, replay, validateFinalSets, woSets, formatLabel } from './scoring';
import { presetTournament, rng, seedPairs } from './seed';
import { computeStandings } from './standings';
import * as S from './state';
import { fmtMoney, fmtHM, parseHM } from './time';
import type { Match, Side } from './types';

const G18 = { sets: 1, points: [18] };
const BO3 = { sets: 3, points: [21, 21, 15] };

const pts = (s: string): Side[] => s.split('').map((c) => (c === 'a' ? 'A' : 'B'));
const rep = (c: string, n: number) => c.repeat(n);

function mk(partial: Partial<Match>): Match {
  return {
    id: partial.id ?? Math.random().toString(36),
    number: 0,
    categoryId: 'c',
    phase: 'group',
    court: 1,
    seq: 1,
    round: 1,
    scheduledStart: 480,
    status: 'agendado',
    points: [],
    ...partial,
  } as Match;
}

describe('pontuação de sets', () => {
  it('set termina no alvo com 2 de vantagem', () => {
    expect(isSetOver({ a: 18, b: 16 }, 18)).toBe('A');
    expect(isSetOver({ a: 18, b: 17 }, 18)).toBeNull();
    expect(isSetOver({ a: 19, b: 17 }, 18)).toBe('A');
    expect(isSetOver({ a: 25, b: 27 }, 18)).toBe('B');
  });

  it('1 set de 18: vence 18–15 e ignora pontos extras', () => {
    const sc = replay(pts(rep('b', 15) + rep('a', 18) + 'aaa'), G18);
    expect(sc.sets).toEqual([{ a: 18, b: 15 }]);
    expect(sc.winner).toBe('A');
  });

  it('17–17 exige vantagem de 2', () => {
    const base = rep('ab', 17);
    expect(replay(pts(base + 'a'), G18).winner).toBeNull();
    expect(replay(pts(base + 'ab'), G18).current).toEqual({ a: 18, b: 18 });
    expect(replay(pts(base + 'aa'), G18).winner).toBe('A');
  });

  it('melhor de 3 (21/21/15): troca de set automática e tie-break a 15', () => {
    const s1 = rep('a', 21); // 21–0
    const s2 = rep('b', 21); // 0–21
    const s3 = rep('a', 14) + rep('b', 14) + 'aa'; // 16–14
    const sc = replay(pts(s1 + s2 + s3), BO3);
    expect(sc.sets).toEqual([{ a: 21, b: 0 }, { a: 0, b: 21 }, { a: 16, b: 14 }]);
    expect(sc.setsWonA).toBe(2);
    expect(sc.winner).toBe('A');
    const mid = replay(pts(s1 + 'bbb'), BO3);
    expect(mid.setIndex).toBe(1);
    expect(mid.current).toEqual({ a: 0, b: 3 });
    expect(mid.winner).toBeNull();
  });

  it('desfazer = remover o último ponto do histórico (inclusive voltando de set)', () => {
    const p = pts(rep('a', 21));
    expect(replay(p, BO3).setIndex).toBe(1);
    expect(replay(p.slice(0, -1), BO3).current).toEqual({ a: 20, b: 0 });
  });

  it('valida placar final lançado manualmente', () => {
    expect(validateFinalSets([{ a: 18, b: 12 }], G18)).toBeNull();
    expect(validateFinalSets([{ a: 18, b: 17 }], G18)).toMatch(/2 pontos/);
    expect(validateFinalSets([{ a: 22, b: 18 }], G18)).toMatch(/diferença/);
    expect(validateFinalSets([{ a: 21, b: 15 }], BO3)).toMatch(/Faltam/);
    expect(validateFinalSets([{ a: 21, b: 15 }, { a: 19, b: 21 }, { a: 15, b: 9 }], BO3)).toBeNull();
    expect(validateFinalSets([{ a: 21, b: 15 }, { a: 21, b: 19 }, { a: 15, b: 9 }], BO3)).toMatch(/não deveria/);
  });

  it('W.O. e placares aleatórios são sempre válidos', () => {
    expect(fromSets(woSets('A', BO3), BO3).winner).toBe('B');
    const r = rng(7);
    for (let i = 0; i < 300; i++) {
      expect(validateFinalSets(randomSets(BO3, r), BO3)).toBeNull();
      expect(validateFinalSets(randomSets(G18, r), G18)).toBeNull();
    }
  });

  it('rótulo do formato', () => {
    expect(formatLabel(G18)).toBe('1 set de 18');
    expect(formatLabel(BO3)).toBe('Melhor de 3: 21 / 21 / 15');
  });
});

describe('classificação do grupo', () => {
  const fin = (a: string, b: string, sa: number, sb: number): Match =>
    mk({ pairA: a, pairB: b, status: 'finalizado', manualSets: [{ a: sa, b: sb }] });

  it('ordena por vitórias', () => {
    const ms = [fin('p1', 'p2', 18, 10), fin('p1', 'p3', 18, 10), fin('p2', 'p3', 18, 10)];
    const st = computeStandings(['p3', 'p2', 'p1'], ms, G18);
    expect(st.map((r) => r.pairId)).toEqual(['p1', 'p2', 'p3']);
    expect(st[0]).toMatchObject({ wins: 2, losses: 0, pf: 36, pa: 20, played: 2 });
  });

  it('empate em vitórias decide no average de pontos', () => {
    // triplo empate 1-1: p1 average 34/34? montar com médias diferentes
    const ms = [fin('p1', 'p2', 18, 16), fin('p2', 'p3', 18, 5), fin('p3', 'p1', 18, 10)];
    const st = computeStandings(['p1', 'p2', 'p3'], ms, G18);
    // p1: 28/34 = 0,824 · p2: 34/23 = 1,478 · p3: 23/28 = 0,821
    expect(st.map((r) => r.pairId)).toEqual(['p2', 'p1', 'p3']);
    expect(st[0].average).toBeCloseTo(34 / 23);
  });

  it('mesmas vitórias e mesmo average decide no confronto direto', () => {
    // p1 e p2 com 2 vitórias e average idêntico; p1 venceu p2
    const ms = [
      fin('p1', 'p2', 18, 16),
      fin('p1', 'p3', 16, 18),
      fin('p1', 'p4', 18, 16),
      fin('p2', 'p3', 18, 16),
      fin('p2', 'p4', 18, 16),
      fin('p3', 'p4', 10, 18),
    ];
    const st = computeStandings(['p2', 'p1', 'p3', 'p4'], ms, G18);
    const p1 = st.find((r) => r.pairId === 'p1')!;
    const p2 = st.find((r) => r.pairId === 'p2')!;
    expect(p1.wins).toBe(p2.wins);
    expect(p1.average).toBeCloseTo(p2.average);
    expect(st[0].pairId).toBe('p1');
    expect(st[1].pairId).toBe('p2');
  });

  it('W.O. conta como vitória com placar padrão', () => {
    const ms = [mk({ pairA: 'p1', pairB: 'p2', status: 'wo', woLoser: 'A' })];
    const st = computeStandings(['p1', 'p2'], ms, G18);
    expect(st[0]).toMatchObject({ pairId: 'p2', wins: 1, pf: 18, pa: 0 });
  });
});

describe('chaveamento', () => {
  it('ordem padrão de chave', () => {
    expect(bracketOrder(4)).toEqual([1, 4, 2, 3]);
    expect(bracketOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it('2 grupos: 1ºA x 2ºB e 1ºB x 2ºA, final e 3º lugar', () => {
    const ko = buildKnockout('mb', 2, 2, true);
    expect(ko.map((k) => k.koShort)).toEqual(['SF1', 'SF2', 'F', '3º']);
    expect(ko[0].slotA).toMatchObject({ kind: 'group', group: 0, pos: 0 });
    expect(ko[0].slotB).toMatchObject({ kind: 'group', group: 1, pos: 1 });
    expect(ko[1].slotA).toMatchObject({ group: 1, pos: 0 });
    expect(ko[1].slotB).toMatchObject({ group: 0, pos: 1 });
    expect(ko[2].slotA).toEqual({ kind: 'winner', matchId: 'mb-ko-SF1' });
    expect(ko[3].slotB).toEqual({ kind: 'loser', matchId: 'mb-ko-SF2' });
  });

  it('1 grupo: final direta entre 1º e 2º, sem 3º lugar', () => {
    const ko = buildKnockout('mx', 1, 2, true);
    expect(ko).toHaveLength(1);
    expect(ko[0].koRound).toBe('Final');
  });

  it('3 grupos: byes e nenhum confronto do mesmo grupo na 1ª rodada', () => {
    const ko = buildKnockout('x', 3, 2, false);
    for (const k of ko) {
      if (k.slotA?.kind === 'group' && k.slotB?.kind === 'group') expect(k.slotA.group).not.toBe(k.slotB.group);
    }
    expect(ko.filter((k) => k.koRound === 'Final')).toHaveLength(1);
    expect(seedList('x', 3, 2)).toHaveLength(6);
  });

  it('4 grupos: quartas, 1ºA e 1ºB só se cruzam na final', () => {
    const ko = buildKnockout('x', 4, 2, true);
    const qf = ko.filter((k) => k.koRound === 'Quartas de final');
    expect(qf).toHaveLength(4);
    const half = (g: number) => Math.floor(qf.findIndex((k) => k.slotA?.kind === 'group' && k.slotA.group === g && k.slotA.pos === 0) / 2);
    expect(half(0)).not.toBe(half(1));
  });
});

describe('agenda automática', () => {
  const base = () => {
    const s = S.initialState(new Date(2026, 10, 30, 12).getTime());
    S.seedRegistrations(s);
    // confirma todas para ter 8 + 8 + 4
    s.pairs.forEach((p) => (p.status = 'pago'));
    return s;
  };

  it('rodízio completo', () => {
    expect(roundRobin(4).flat()).toHaveLength(6);
    expect(roundRobin(3).flat()).toHaveLength(3);
    expect(roundRobin(5).flat()).toHaveLength(10);
    expect(new Set(roundRobin(6).flat().map((p) => p.join('-'))).size).toBe(15);
  });

  it('quantidade e tamanho de grupos', () => {
    expect(groupCount(8, 4)).toBe(2);
    expect(groupCount(7, 4)).toBe(2);
    expect(groupCount(6, 4)).toBe(2);
    expect(groupCount(5, 4)).toBe(1);
    expect(groupCount(1, 4)).toBe(0);
    expect(drawGroups(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 4, rng(1)).map((g) => g.length)).toEqual([4, 3]);
  });

  it('respeita descanso, intervalo entre categorias e nunca põe atleta em duas quadras', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const s = base();
      S.drawAll(s, undefined, seed);
      const res = S.previewSchedule(s);
      const t = s.tournament!;
      expect(res.unscheduled).toBe(0);
      // Masc B 7 duplas (4+3): 9 · Fem B 8: 12 · Misto 4: 6 de grupo; 4 + 4 + 1 de mata-mata
      expect(res.matches).toHaveLength(36);
      expect(validateSchedule(res.matches, s.pairs, configFrom(t))).toEqual([]);
      // nenhuma quadra com dois jogos no mesmo horário
      const slots = new Set(res.matches.map((m) => `${m.court}@${m.scheduledStart}`));
      expect(slots.size).toBe(res.matches.length);
      expect(res.overflow).toBe(false);
    }
  });

  it('o atleta em duas categorias (Rafael) tem intervalo entre os jogos', () => {
    const s = base();
    S.drawAll(s, undefined, 3);
    const res = S.previewSchedule(s);
    const rafael = s.pairs.filter((p) => p.athletes.some((a) => a.name === 'Rafael Moreira'));
    expect(rafael).toHaveLength(2);
    const times = res.matches
      .filter((m) => rafael.some((p) => p.id === m.pairA || p.id === m.pairB))
      .map((m) => m.scheduledStart)
      .sort((a, b) => a - b);
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(25 + 15);
  });

  it('mata-mata vem depois dos grupos e a final depois das semis', () => {
    const s = base();
    S.drawAll(s, undefined, 5);
    const res = S.previewSchedule(s);
    const t = s.tournament!;
    for (const cat of ['mb', 'fb']) {
      const lastGroup = Math.max(...res.matches.filter((m) => m.categoryId === cat && m.phase === 'group').map((m) => m.scheduledStart));
      const semis = res.matches.filter((m) => m.categoryId === cat && m.koRound === 'Semifinal');
      const final = res.matches.find((m) => m.categoryId === cat && m.koShort === 'F')!;
      semis.forEach((sf) => expect(sf.scheduledStart).toBeGreaterThanOrEqual(lastGroup + t.matchDuration + t.minRest));
      semis.forEach((sf) => expect(final.scheduledStart).toBeGreaterThanOrEqual(sf.scheduledStart + t.matchDuration + t.minRest));
    }
  });

  it('árbitros: dupla da mesma categoria e livre no horário', () => {
    const s = base();
    S.drawAll(s, undefined, 9);
    const res = S.previewSchedule(s);
    const gm = res.matches.filter((x) => x.phase === 'group');
    expect(gm.filter((m) => m.referee).length).toBeGreaterThan(gm.length * 0.7);
    for (const m of gm.filter((x) => x.referee)) {
      expect([m.pairA, m.pairB]).not.toContain(m.referee);
      const clash = res.matches.some((o) => o.scheduledStart === m.scheduledStart && (o.pairA === m.referee || o.pairB === m.referee));
      expect(clash).toBe(false);
    }
  });
});

describe('estimativa de horário (regra 5.4)', () => {
  const q = () => [
    mk({ id: 'm1', seq: 1, scheduledStart: 480 }),
    mk({ id: 'm2', seq: 2, scheduledStart: 505 }),
    mk({ id: 'm3', seq: 3, scheduledStart: 530 }),
  ];

  it('nunca antes do horário previsto', () => {
    const e = computeEstimates(q(), 1, 400, 25);
    expect(e.get('m3')!.est).toBe(530);
    expect(e.get('m3')!.ahead).toBe(2);
  });

  it('agora + jogos à frente × duração média quando atrasado', () => {
    const e = computeEstimates(q(), 1, 500, 25);
    expect(e.get('m1')!.est).toBe(500);
    expect(e.get('m3')!.est).toBe(500 + 2 * 25);
    expect(e.get('m3')!.delay).toBe(20);
  });

  it('jogo em andamento conta o tempo restante; finalizados saem da fila', () => {
    const ms = q();
    ms[0].status = 'em_jogo';
    ms[0].startedAt = 480;
    let e = computeEstimates(ms, 1, 490, 25);
    expect(e.get('m2')!.est).toBe(505);
    expect(e.get('m2')!.ahead).toBe(1);
    ms[0].status = 'finalizado';
    ms[0].finishedAt = 500;
    e = computeEstimates(ms, 1, 500, 25);
    expect(e.get('m2')!.ahead).toBe(0);
  });

  it('atraso injetado na quadra empurra os horários', () => {
    const e = computeEstimates(q(), 1, 480, 25, { 1: 15 });
    expect(e.get('m1')!.delay).toBe(15);
    expect(e.get('m3')!.est).toBe(545);
    expect(shownDelay(15)).toBe(15);
    expect(shownDelay(3)).toBe(0);
  });

  it('recalcula ao trocar a ordem / mover de quadra', () => {
    const ms = q();
    ms[2].court = 2;
    ms[2].seq = 1;
    const e = computeEstimates(ms, 2, 480, 25);
    expect(e.get('m3')!.ahead).toBe(0);
  });

  it('duração média observada no dia (preset quando não há dados)', () => {
    expect(averageDuration([], 25)).toBe(25);
    const ms = [
      mk({ status: 'finalizado', startedAt: 480, finishedAt: 510 }),
      mk({ status: 'finalizado', startedAt: 480, finishedAt: 500 }),
      mk({ status: 'finalizado', startedAt: 480, finishedAt: 480 }), // ignorada (lançada sem cronômetro)
    ];
    expect(averageDuration(ms, 25)).toBe(25);
    expect(averageDuration(ms.slice(0, 1), 25)).toBe(30);
  });
});

describe('fluxo completo do estado', () => {
  it('inscrição → pagamento → chaves → grupos → mata-mata → pódio', () => {
    const s = S.initialState(new Date(2026, 10, 30, 12).getTime());
    S.createTournament(s, presetTournament(new Date(2026, 10, 30, 12).getTime()));
    S.seedRegistrations(s);
    let f = S.finance(s);
    expect(f).toMatchObject({ registered: 19, paid: 16, pending: 3 });
    const pair = S.registerPair(
      s,
      'mb',
      { name: 'Lucas Ferreira', age: 27, phone: '(41) 99876-5401', email: 'l@x.com' },
      { name: 'Diego Almeida', age: 29, phone: '(41) 99876-5402', email: 'd@x.com' },
    );
    expect(S.finance(s).receivable).toBe(4 * 120);
    S.setPairStatus(s, pair.id, 'pago', 'pix');
    f = S.finance(s);
    expect(f.collected).toBe(17 * 120);
    expect(S.platformFee(16, 120)).toBe(80);
    expect(S.platformFee(12, 120)).toBe(0);
    expect(S.platformFee(200, 120)).toBe(600);
    expect(S.registrationState(s, s.tournament!.categories[0])).toBe('esgotada');

    S.goToEventDay(s);
    expect(s.bracketsPublished).toBe(true);
    expect(S.nowMin(s)).toBe(parseHM('08:00'));
    // pendentes ficam fora
    const inDraw = new Set(Object.values(s.draft!.groups).flat(2));
    s.pairs.filter((p) => p.status === 'pendente').forEach((p) => expect(inDraw.has(p.id)).toBe(false));

    const sf = s.matches.find((m) => m.categoryId === 'mb' && m.koShort === 'SF1')!;
    expect(S.matchReady(s, sf)).toBe(false);
    expect(S.sideLabel(s, sf, 'A')).toBe('1º Grupo A');

    S.finishGroupStage(s, 'mb');
    expect(S.matchReady(s, sf)).toBe(true);
    const st = S.standingsOf(s, 'mb', 0);
    expect(S.matchPairs(s, sf)[0]).toBe(st[0].pairId);

    // semifinal ponto a ponto, melhor de 3
    for (let i = 0; i < 21; i++) S.addPoint(s, sf.id, 'A');
    expect(S.scoreOf(s, sf).setsWonA).toBe(1);
    for (let i = 0; i < 21; i++) S.addPoint(s, sf.id, 'B');
    for (let i = 0; i < 15; i++) S.addPoint(s, sf.id, 'A');
    expect(S.scoreOf(s, sf).winner).toBe('A');
    expect(sf.status).toBe('em_jogo');
    S.addPoint(s, sf.id, 'B'); // ignorado: aguardando finalizar
    expect(sf.points).toHaveLength(57);
    S.finishMatch(s, sf.id);
    expect(sf.status).toBe('finalizado');

    // completa o restante
    for (let i = 0; i < 10; i++) S.autoPlayNext(s);
    while (S.autoPlayNext(s)) { /* até acabar */ }
    const pod = S.podium(s, 'mb')!;
    expect(pod.first).toBeTruthy();
    expect(pod.third).toHaveLength(1);
    expect(S.podium(s, 'mx')!.third).toHaveLength(1);

    // correção de placar recalcula a final
    const final = s.matches.find((m) => m.categoryId === 'mb' && m.koShort === 'F')!;
    const before = S.winnerPair(s, final);
    const flipped = S.scoreOf(s, final).sets.map((x) => ({ a: x.b, b: x.a }));
    S.setFinalScore(s, final.id, flipped);
    expect(S.winnerPair(s, final)).not.toBe(before);
    expect(final.editedBy).toBe('Organizador');
  });

  it('trocar ordem e mover de quadra mantêm a sequência coerente', () => {
    const s = S.initialState(new Date(2026, 10, 30, 12).getTime());
    S.goToEventDay(s);
    const q1 = s.matches.filter((m) => m.court === 1).sort((a, b) => a.seq - b.seq);
    const [a, b] = q1;
    const ta = a.scheduledStart;
    S.swapOrder(s, a.id, 1);
    expect(a.seq).toBe(2);
    expect(b.seq).toBe(1);
    expect(b.scheduledStart).toBe(ta);
    S.moveToCourt(s, a.id, 2);
    const q2 = s.matches.filter((m) => m.court === 2).sort((x, y) => x.seq - y.seq);
    expect(q2.map((m) => m.seq)).toEqual(q2.map((_, i) => i + 1));
    expect(s.matches.filter((m) => m.court === 1).map((m) => m.seq).sort((x, y) => x - y)).toEqual(
      s.matches.filter((m) => m.court === 1).map((_, i) => i + 1),
    );
  });

  it('seed: 15 duplas (12 pagas, 3 pendentes) + Misto com atleta repetido', () => {
    const p = seedPairs(0, new Set(), new Set(['mb', 'fb', 'mx']));
    const main = p.filter((x) => x.categoryId !== 'mx');
    expect(main).toHaveLength(15);
    expect(main.filter((x) => x.status === 'pago')).toHaveLength(12);
    expect(main.filter((x) => x.status === 'pendente')).toHaveLength(3);
    const codes = p.flatMap((x) => x.athletes.map((a) => a.code));
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('formatação', () => {
  it('dinheiro e horas', () => {
    expect(fmtMoney(1560)).toBe('R$ 1.560,00');
    expect(fmtMoney(120)).toBe('R$ 120,00');
    expect(fmtHM(565)).toBe('09:25');
  });
});

describe('final depois do 3º lugar', () => {
  it('a final começa depois da disputa de 3º lugar', () => {
    const s = S.initialState(new Date(2026, 10, 30, 12).getTime());
    S.seedRegistrations(s);
    s.pairs.forEach((p) => (p.status = 'pago'));
    S.drawAll(s, undefined, 11);
    const res = S.previewSchedule(s);
    for (const cat of ['mb', 'fb']) {
      const f = res.matches.find((m) => m.categoryId === cat && m.koShort === 'F')!;
      const t3 = res.matches.find((m) => m.categoryId === cat && m.koShort === '3º')!;
      expect(f.scheduledStart).toBeGreaterThanOrEqual(t3.scheduledStart + 25);
    }
  });
});

describe('vários torneios', () => {
  const NOW = new Date(2026, 10, 30, 12).getTime();

  it('estado inicial: torneio atual + 2 torneios passados finalizados', () => {
    const r = S.initialRoot(NOW);
    expect(r.tournaments).toHaveLength(3);
    expect(r.activeId).toBe(S.CURRENT_ID);
    const st = r.tournaments.map((t) => S.tournamentStatus(t));
    expect(st.filter((x) => x === 'finalizado')).toHaveLength(2);
    expect(S.tournamentStatus(S.recById(r, S.CURRENT_ID)!)).toBe('inscricoes');
    for (const rec of r.tournaments.filter((t) => t.archived)) {
      expect(rec.tournament.date < '2026-11-30').toBe(true);
      const v = S.viewOf(r, rec.id);
      expect(S.isReadOnly(v)).toBe(true);
      for (const c of rec.tournament.categories) {
        const p = S.podium(v, c.id)!;
        expect(p.first).toBeTruthy();
        expect(p.second).toBeTruthy();
        expect(p.third).toHaveLength(1);
      }
      // horários plausíveis e placares válidos
      for (const m of rec.matches) {
        expect(m.finishedAt!).toBeGreaterThan(m.startedAt!);
        expect(validateFinalSets(m.manualSets!, S.formatFor(v, m))).toBeNull();
      }
      const names = rec.pairs.flatMap((p) => p.athletes.map((a) => S.firstName(a.name)));
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it('ações num torneio não afetam os outros', () => {
    const r = S.initialRoot(NOW);
    const before = JSON.stringify(r.tournaments.filter((t) => t.id !== S.CURRENT_ID));
    const v = S.viewOf(r, S.CURRENT_ID);
    S.seedRegistrations(v);
    S.goToEventDay(v);
    S.writeBack(r, v);
    const cur = S.recById(r, S.CURRENT_ID)!;
    expect(cur.pairs.length).toBe(19);
    expect(S.tournamentStatus(cur)).toBe('chaves');
    expect(JSON.stringify(r.tournaments.filter((t) => t.id !== S.CURRENT_ID))).toBe(before);
    // o relógio é global
    expect(r.clock).toEqual(v.clock);
    // partidas em andamento
    const v2 = S.viewOf(r, S.CURRENT_ID);
    S.callMatch(v2, v2.matches[0].id);
    S.writeBack(r, v2);
    expect(S.tournamentStatus(S.recById(r, S.CURRENT_ID)!)).toBe('andamento');
  });

  it('criar novo torneio (rascunho → publicado) e torná-lo o ativo', () => {
    const r = S.initialRoot(NOW);
    const t = { ...S.newTournamentPreset(NOW), name: 'Desafio de Verão' };
    const id = S.addTournament(r, t, false);
    expect(r.tournaments).toHaveLength(4);
    expect(r.activeId).toBe(id);
    expect(S.tournamentStatus(S.recById(r, id)!)).toBe('rascunho');
    const v = S.viewOf(r, id);
    v.published = true;
    S.writeBack(r, v);
    expect(S.tournamentStatus(S.recById(r, id)!)).toBe('inscricoes');
    expect(S.viewOf(r, id).tournament!.name).toBe('Desafio de Verão');
    // visão de id inexistente: vazia, sem criar nada
    const ghost = S.viewOf(r, 'nao-existe');
    expect(ghost.tournament).toBeNull();
    S.writeBack(r, ghost);
    expect(r.tournaments).toHaveLength(4);
  });
});

describe('pontuação personalizada', () => {
  it('set de 25 pontos e 3º set de 9', () => {
    const f = { sets: 3, points: [25, 25, 9] };
    expect(isSetOver({ a: 25, b: 23 }, 25)).toBe('A');
    expect(isSetOver({ a: 24, b: 22 }, 25)).toBeNull();
    const sc = replay(pts(rep('a', 25) + rep('b', 25) + rep('a', 8)), f);
    expect(sc.setsWonA).toBe(1);
    expect(sc.setsWonB).toBe(1);
    expect(sc.winner).toBeNull();
    const fin = replay(pts(rep('a', 25) + rep('b', 25) + rep('a', 9)), f);
    expect(fin.winner).toBe('A');
    expect(fin.sets[2]).toEqual({ a: 9, b: 0 });
    expect(validateFinalSets([{ a: 25, b: 20 }, { a: 20, b: 25 }, { a: 11, b: 9 }], f)).toBeNull();
    expect(validateFinalSets([{ a: 21, b: 19 }, { a: 25, b: 20 }], f)).toMatch(/25/);
    expect(formatLabel(f)).toBe('Melhor de 3: 25 / 25 / 9');
  });

  it('placares simulados válidos para qualquer alvo', () => {
    const rnd = rng(7);
    for (const t of [1, 2, 5, 7, 13, 25, 30, 50]) {
      for (const sets of [1, 3]) {
        const f = { sets, points: sets === 1 ? [t] : [t, t, Math.max(1, t - 4)] };
        for (let i = 0; i < 30; i++) expect(validateFinalSets(randomSets(f, rnd), f)).toBeNull();
      }
    }
  });

  it('torneio completo com pontuação personalizada', () => {
    const s = S.blankView(new Date(2026, 10, 30, 12).getTime(), 'custom');
    const t = presetTournament(new Date(2026, 10, 30, 12).getTime());
    t.format = { ...t.format, group: { sets: 1, points: [11] }, knockout: { sets: 3, points: [25, 25, 9] } };
    t.categories = t.categories.map((c) => (c.id === 'mx' ? { ...c, level: 'Amador 30+', name: 'Misto Amador 30+' } : c));
    S.createTournament(s, t);
    S.seedRegistrations(s);
    S.goToEventDay(s);
    const g = s.matches.find((m) => m.phase === 'group' && S.matchReady(s, m))!;
    for (let i = 0; i < 10; i++) S.addPoint(s, g.id, 'A');
    for (let i = 0; i < 10; i++) S.addPoint(s, g.id, 'B');
    expect(S.scoreOf(s, g).winner).toBeNull(); // 10–10: precisa de 2 de vantagem
    S.addPoint(s, g.id, 'A');
    S.addPoint(s, g.id, 'A');
    expect(S.scoreOf(s, g).winner).toBe('A');
    S.finishMatch(s, g.id);
    while (S.autoPlayNext(s)) { /* até acabar */ }
    expect(S.tournamentStatus(s)).toBe('finalizado');
    expect(S.isReadOnly(s)).toBe(false); // só os torneios passados de exemplo são somente leitura
    const final = s.matches.find((m) => m.categoryId === 'mb' && m.koShort === 'F')!;
    const sets = S.scoreOf(s, final).sets;
    expect(Math.max(sets[0].a, sets[0].b)).toBeGreaterThanOrEqual(25);
    expect(S.podium(s, 'mx')).not.toBeNull();
    expect(S.catById(s, 'mx')!.level).toBe('Amador 30+');
  });
});
