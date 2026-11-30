import { matchScore, pointTotals } from './scoring';
import type { Match, SetFormat } from './types';

export interface StandingRow {
  pairId: string;
  played: number;
  wins: number;
  losses: number;
  pf: number; // pontos pró
  pa: number; // pontos contra
  average: number; // pf / pa (Infinity se pa = 0 e pf > 0)
  sw: number; // sets vencidos
  sl: number;
}

export const isDone = (m: Match) => m.status === 'finalizado' || m.status === 'wo';

export function matchWinner(m: Match, f: SetFormat): 'A' | 'B' | null {
  if (!isDone(m)) return null;
  return matchScore(m, f).winner;
}

export function averageOf(pf: number, pa: number) {
  if (pa === 0) return pf > 0 ? Infinity : 0;
  return pf / pa;
}

/**
 * Classificação do grupo. Critérios: 1) vitórias, 2) average de pontos (pró / contra),
 * 3) confronto direto entre os empatados, 4) pontos pró, 5) ordem do sorteio.
 */
export function computeStandings(pairIds: string[], matches: Match[], f: SetFormat): StandingRow[] {
  const rows = new Map<string, StandingRow>();
  pairIds.forEach((id) =>
    rows.set(id, { pairId: id, played: 0, wins: 0, losses: 0, pf: 0, pa: 0, average: 0, sw: 0, sl: 0 }),
  );
  const done = matches.filter((m) => isDone(m) && m.pairA && m.pairB);
  for (const m of done) {
    const sc = matchScore(m, f);
    if (!sc.winner) continue;
    const t = pointTotals(sc);
    const a = rows.get(m.pairA!);
    const b = rows.get(m.pairB!);
    if (!a || !b) continue;
    a.played++;
    b.played++;
    a.pf += t.a;
    a.pa += t.b;
    b.pf += t.b;
    b.pa += t.a;
    a.sw += sc.setsWonA;
    a.sl += sc.setsWonB;
    b.sw += sc.setsWonB;
    b.sl += sc.setsWonA;
    if (sc.winner === 'A') {
      a.wins++;
      b.losses++;
    } else {
      b.wins++;
      a.losses++;
    }
  }
  for (const r of rows.values()) r.average = averageOf(r.pf, r.pa);

  const order = new Map(pairIds.map((id, i) => [id, i]));
  const base = [...rows.values()].sort((x, y) => y.wins - x.wins || y.average - x.average);

  // desempate por confronto direto dentro de blocos com mesmas vitórias e average
  const out: StandingRow[] = [];
  let i = 0;
  while (i < base.length) {
    let j = i + 1;
    while (j < base.length && base[j].wins === base[i].wins && sameAvg(base[j].average, base[i].average)) j++;
    const block = base.slice(i, j);
    if (block.length > 1) {
      const ids = new Set(block.map((r) => r.pairId));
      const h2h = new Map<string, number>(block.map((r) => [r.pairId, 0]));
      for (const m of done) {
        if (!ids.has(m.pairA!) || !ids.has(m.pairB!)) continue;
        const w = matchScore(m, f).winner;
        if (w) h2h.set(w === 'A' ? m.pairA! : m.pairB!, (h2h.get(w === 'A' ? m.pairA! : m.pairB!) ?? 0) + 1);
      }
      block.sort(
        (x, y) =>
          (h2h.get(y.pairId) ?? 0) - (h2h.get(x.pairId) ?? 0) ||
          y.pf - x.pf ||
          (order.get(x.pairId) ?? 0) - (order.get(y.pairId) ?? 0),
      );
    }
    out.push(...block);
    i = j;
  }
  return out;
}

function sameAvg(a: number, b: number) {
  if (a === Infinity || b === Infinity) return a === b;
  return Math.abs(a - b) < 1e-9;
}

export const fmtAverage = (v: number) => (v === Infinity ? '∞' : v.toFixed(3).replace('.', ','));
