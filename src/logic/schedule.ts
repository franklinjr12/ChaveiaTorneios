import { buildKnockout, type KoSkeleton } from './bracket';
import { parseHM } from './time';
import type { Match, Pair, Tournament } from './types';

export interface ScheduleConfig {
  courts: number;
  start: number; // minutos
  end: number; // minutos
  duration: number;
  minRest: number;
  multiCatBuffer: number;
}

export const configFrom = (t: Tournament): ScheduleConfig => ({
  courts: t.courts,
  start: parseHM(t.startTime),
  end: parseHM(t.endTime),
  duration: t.matchDuration,
  minRest: t.minRest,
  multiCatBuffer: t.multiCatBuffer,
});

/** Chave de identidade de um atleta (telefone; senão nome normalizado). */
export const personKey = (a: { phone: string; name: string }) =>
  a.phone ? `tel:${a.phone.replace(/\D/g, '')}` : `nome:${normalizeName(a.name)}`;

export const normalizeName = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Rodízio (todos contra todos) pelo método do círculo. Retorna rodadas de pares de índices. */
export function roundRobin(n: number): [number, number][][] {
  if (n === 4)
    return [
      [[0, 3], [1, 2]],
      [[0, 2], [1, 3]],
      [[0, 1], [2, 3]],
    ];
  if (n === 3) return [[[0, 1]], [[1, 2]], [[0, 2]]];
  const ids: (number | null)[] = Array.from({ length: n }, (_, i) => i);
  if (n % 2 === 1) ids.push(null);
  const m = ids.length;
  const rounds: [number, number][][] = [];
  for (let r = 0; r < m - 1; r++) {
    const round: [number, number][] = [];
    for (let i = 0; i < m / 2; i++) {
      const a = ids[i];
      const b = ids[m - 1 - i];
      if (a != null && b != null) round.push(a < b ? [a, b] : [b, a]);
    }
    rounds.push(round);
    ids.splice(1, 0, ids.pop()!);
  }
  return rounds;
}

/** Quantidade de grupos para n duplas com tamanho desejado (evita grupos com menos de 3). */
export function groupCount(n: number, size: number): number {
  if (n < 2) return 0;
  let g = Math.ceil(n / size);
  while (g > 1 && Math.floor(n / g) < 3) g--;
  return g;
}

/** Sorteio: embaralha e distribui as duplas nos grupos. */
export function drawGroups(pairIds: string[], size: number, rnd: () => number = Math.random): string[][] {
  const g = groupCount(pairIds.length, size);
  if (!g) return [];
  const ids = [...pairIds];
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const groups: string[][] = Array.from({ length: g }, () => []);
  ids.forEach((id, i) => groups[i % g].push(id));
  return groups;
}

interface Item {
  match: Omit<Match, 'court' | 'seq' | 'round' | 'scheduledStart' | 'number'>;
  depth: number; // 0 = grupo
  koDeps: string[];
  after?: string; // começa só depois deste jogo começar+terminar (sem descanso: duplas diferentes)
  needsGroupsOf?: string; // categoria cujos jogos de grupo precisam terminar antes
}

export interface ScheduleResult {
  matches: Match[];
  overflow: boolean; // passou do horário de término
  unscheduled: number;
  lastEnd: number;
}

export interface CategoryDraw {
  categoryId: string;
  groups: string[][];
}

const blankMatch = {
  status: 'agendado' as const,
  points: [],
  manualSets: null,
  checkInA: false,
  checkInB: false,
};

/**
 * Gera a grade Horário × Quadra.
 * Regras: descanso mínimo entre jogos da mesma dupla; um atleta em duas categorias nunca joga
 * ao mesmo tempo e tem intervalo mínimo entre jogos; mata-mata só depois dos grupos/jogos de origem.
 */
export function generateSchedule(
  draws: CategoryDraw[],
  pairs: Pair[],
  cfg: ScheduleConfig,
  opts: { advance: number; thirdPlace: boolean; refereeDuty?: boolean },
): ScheduleResult {
  const pairById = new Map(pairs.map((p) => [p.id, p]));
  const personsOf = (pid: string) => (pairById.get(pid)?.athletes ?? []).map(personKey);

  // 1) itens de grupo em ordem de prioridade (rodada a rodada, alternando categorias e grupos)
  const perCatRounds = draws.map((d) =>
    d.groups.map((g, gi) =>
      roundRobin(g.length).map((round) =>
        round.map(([x, y]) => ({ categoryId: d.categoryId, group: gi, a: g[x], b: g[y] })),
      ),
    ),
  );
  const maxRounds = Math.max(0, ...perCatRounds.flatMap((c) => c.map((g) => g.length)));
  const items: Item[] = [];
  for (let r = 0; r < maxRounds; r++) {
    for (const cat of perCatRounds) {
      for (const grp of cat) {
        for (const mm of grp[r] ?? []) {
          items.push({
            match: {
              ...blankMatch,
              points: [],
              id: `${mm.categoryId}-g${mm.group}-${mm.a}-${mm.b}`,
              categoryId: mm.categoryId,
              phase: 'group',
              group: mm.group,
              pairA: mm.a,
              pairB: mm.b,
            },
            depth: 0,
            koDeps: [],
          });
        }
      }
    }
  }
  // 2) mata-mata
  const ko: KoSkeleton[] = [];
  for (const d of draws) {
    if (!d.groups.length) continue;
    ko.push(...buildKnockout(d.categoryId, d.groups.length, Math.min(opts.advance, ...d.groups.map((g) => g.length)), opts.thirdPlace));
  }
  // por profundidade; 3º lugar antes da final
  const koSorted = [...ko].sort((x, y) => x.depth - y.depth || (x.koShort === 'F' ? 1 : 0) - (y.koShort === 'F' ? 1 : 0));
  for (const k of koSorted) {
    const deps = [k.slotA, k.slotB].flatMap((s) => (s && s.kind !== 'group' ? [s.matchId] : []));
    const fromGroups = [k.slotA, k.slotB].some((s) => s?.kind === 'group');
    items.push({
      match: { ...blankMatch, points: [], id: k.id, categoryId: k.categoryId, phase: 'ko', koRound: k.koRound, koShort: k.koShort, slotA: k.slotA, slotB: k.slotB, pairA: null, pairB: null },
      depth: k.depth + 1,
      koDeps: deps,
      needsGroupsOf: fromGroups ? k.categoryId : undefined,
      after: k.koShort === 'F' ? ko.find((x) => x.categoryId === k.categoryId && x.koShort === '3º')?.id : undefined,
    });
  }

  // 3) alocação gulosa por horário
  type Busy = { s: number; e: number; pair: string };
  const busy = new Map<string, Busy[]>();
  const placed = new Map<string, Match>();
  const pending = [...items];
  const groupLeft = new Map<string, number>();
  for (const it of items) if (it.depth === 0) groupLeft.set(it.match.categoryId, (groupLeft.get(it.match.categoryId) ?? 0) + 1);
  const groupEnd = new Map<string, number>();

  const personFree = (pid: string, t: number) => {
    for (const person of personsOf(pid)) {
      for (const b of busy.get(person) ?? []) {
        const gap = b.pair === pid ? cfg.minRest : cfg.multiCatBuffer;
        // conflito se os intervalos (com folga) se sobrepõem
        if (t < b.e + gap && b.s < t + cfg.duration + gap) return false;
      }
    }
    return true;
  };

  const out: Match[] = [];
  let slot = 0;
  const maxSlots = 400;
  while (pending.length && slot < maxSlots) {
    const t = cfg.start + slot * cfg.duration;
    for (let court = 1; court <= cfg.courts; court++) {
      const idx = pending.findIndex((it) => {
        if (it.depth === 0) return personFree(it.match.pairA!, t) && personFree(it.match.pairB!, t);
        if (it.needsGroupsOf) {
          if ((groupLeft.get(it.needsGroupsOf) ?? 0) > 0) return false;
          if ((groupEnd.get(it.needsGroupsOf) ?? -Infinity) + cfg.minRest > t) return false;
        }
        if (it.after) {
          const pm = placed.get(it.after);
          if (!pm || pm.scheduledStart + cfg.duration > t) return false;
        }
        for (const d of it.koDeps) {
          const pm = placed.get(d);
          if (!pm) return false;
          if (pm.scheduledStart + cfg.duration + cfg.minRest > t) return false;
        }
        return true;
      });
      if (idx < 0) continue;
      const it = pending.splice(idx, 1)[0];
      const m: Match = { ...it.match, court, seq: 0, round: slot + 1, scheduledStart: t, number: 0 } as Match;
      placed.set(m.id, m);
      out.push(m);
      if (it.depth === 0) {
        for (const pid of [m.pairA!, m.pairB!])
          for (const person of personsOf(pid)) {
            const arr = busy.get(person) ?? [];
            arr.push({ s: t, e: t + cfg.duration, pair: pid });
            busy.set(person, arr);
          }
        groupLeft.set(m.categoryId, (groupLeft.get(m.categoryId) ?? 1) - 1);
        groupEnd.set(m.categoryId, Math.max(groupEnd.get(m.categoryId) ?? -Infinity, t + cfg.duration));
      }
    }
    slot++;
  }

  // numeração e sequência por quadra
  out.sort((x, y) => x.scheduledStart - y.scheduledStart || x.court - y.court);
  out.forEach((m, i) => (m.number = i + 1));
  for (let c = 1; c <= cfg.courts; c++) out.filter((m) => m.court === c).forEach((m, i) => (m.seq = i + 1));

  if (opts.refereeDuty) assignReferees(out, draws, personsOf, cfg.duration);

  const lastEnd = out.reduce((mx, m) => Math.max(mx, m.scheduledStart + cfg.duration), cfg.start);
  return { matches: out, overflow: lastEnd > cfg.end, unscheduled: pending.length, lastEnd };
}

/** Árbitro: uma dupla do mesmo grupo (ou categoria) que esteja livre no horário (equilibrando a carga). */
function assignReferees(
  matches: Match[],
  draws: CategoryDraw[],
  personsOf: (pid: string) => string[],
  duration: number,
) {
  const count = new Map<string, number>();
  const playing = (pid: string, t: number) => {
    const persons = new Set(personsOf(pid));
    return matches.some(
      (m) =>
        m.scheduledStart < t + duration &&
        t < m.scheduledStart + duration &&
        [m.pairA, m.pairB, m.referee].some((x) => x && personsOf(x).some((p) => persons.has(p))),
    );
  };
  for (const m of matches) {
    if (m.phase !== 'group') continue;
    const d = draws.find((x) => x.categoryId === m.categoryId);
    const grp = d?.groups[m.group!] ?? [];
    const others = (d?.groups ?? []).flat().filter((p) => !grp.includes(p));
    const free = (list: string[]) =>
      list
        .filter((p) => p !== m.pairA && p !== m.pairB && !playing(p, m.scheduledStart))
        .sort((x, y) => (count.get(x) ?? 0) - (count.get(y) ?? 0));
    // preferência: dupla do mesmo grupo; senão, da mesma categoria
    const cands = [...free(grp), ...free(others)];
    m.referee = cands[0] ?? null;
    if (m.referee) count.set(m.referee, (count.get(m.referee) ?? 0) + 1);
  }
}

export interface Violation {
  person: string;
  a: string;
  b: string;
  kind: 'sobreposicao' | 'descanso' | 'intervalo';
}

/** Confere uma grade: ninguém em duas quadras ao mesmo tempo e descansos mínimos. */
export function validateSchedule(matches: Match[], pairs: Pair[], cfg: ScheduleConfig): Violation[] {
  const pairById = new Map(pairs.map((p) => [p.id, p]));
  const byPerson = new Map<string, { m: Match; pair: string }[]>();
  for (const m of matches) {
    for (const pid of [m.pairA, m.pairB]) {
      if (!pid) continue;
      for (const a of pairById.get(pid)?.athletes ?? []) {
        const k = personKey(a);
        const arr = byPerson.get(k) ?? [];
        arr.push({ m, pair: pid });
        byPerson.set(k, arr);
      }
    }
  }
  const v: Violation[] = [];
  for (const [person, list] of byPerson) {
    list.sort((x, y) => x.m.scheduledStart - y.m.scheduledStart);
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const x = list[i];
        const y = list[j];
        const xe = x.m.scheduledStart + cfg.duration;
        const gap = y.m.scheduledStart - xe;
        if (y.m.scheduledStart < xe) v.push({ person, a: x.m.id, b: y.m.id, kind: 'sobreposicao' });
        else if (x.pair === y.pair && gap < cfg.minRest) v.push({ person, a: x.m.id, b: y.m.id, kind: 'descanso' });
        else if (x.pair !== y.pair && gap < cfg.multiCatBuffer) v.push({ person, a: x.m.id, b: y.m.id, kind: 'intervalo' });
      }
  }
  return v;
}
