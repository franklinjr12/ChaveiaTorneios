import type { Match, SlotRef } from './types';

export type KoSkeleton = Pick<Match, 'id' | 'categoryId' | 'phase' | 'koRound' | 'koShort' | 'slotA' | 'slotB'> & {
  /** profundidade: 0 = primeira rodada eliminatória */
  depth: number;
};

export const groupLetter = (i: number) => String.fromCharCode(65 + i);

/** Ordem padrão de chave (1 x N, ...), ex.: 8 -> [1,8,4,5,2,7,3,6] */
export function bracketOrder(n: number): number[] {
  let order = [1, 2];
  while (order.length < n) {
    const size = order.length * 2;
    order = order.flatMap((s) => [s, size + 1 - s]);
  }
  return order;
}

const ROUND_NAMES: Record<number, [string, string]> = {
  2: ['Final', 'F'],
  4: ['Semifinal', 'SF'],
  8: ['Quartas de final', 'QF'],
  16: ['Oitavas de final', 'OF'],
};

/**
 * Classificados dos grupos -> lista de cabeças de chave.
 * 1ºs colocados primeiro (A, B, C...), depois 2ºs. Com nº par de grupos os 2ºs seguem a ordem
 * (gera 1ºA x 2ºB, 1ºB x 2ºA); com nº ímpar invertemos para evitar dois do mesmo grupo.
 */
export function seedList(categoryId: string, groups: number, advance: number): SlotRef[] {
  const seeds: SlotRef[] = [];
  for (let pos = 0; pos < advance; pos++) {
    const idx = Array.from({ length: groups }, (_, g) => g);
    if (pos % 2 === 1 && groups % 2 === 1) idx.reverse();
    for (const g of idx) seeds.push({ kind: 'group', categoryId, group: g, pos });
  }
  return seeds;
}

export function buildKnockout(
  categoryId: string,
  groups: number,
  advance: number,
  thirdPlace: boolean,
): KoSkeleton[] {
  const seeds = seedList(categoryId, groups, advance);
  if (seeds.length < 2) return [];
  let size = 2;
  while (size < seeds.length) size *= 2;
  let slots: (SlotRef | null)[] = bracketOrder(size).map((s) => seeds[s - 1] ?? null);
  const out: KoSkeleton[] = [];
  let depth = 0;
  let semis: string[] = [];
  while (slots.length > 1) {
    const [name, short] = ROUND_NAMES[slots.length] ?? [`Rodada de ${slots.length}`, `R${slots.length}`];
    const next: (SlotRef | null)[] = [];
    const created: string[] = [];
    let k = 0;
    for (let i = 0; i < slots.length; i += 2) {
      const a = slots[i];
      const b = slots[i + 1];
      if (a && b) {
        k++;
        const sh = slots.length === 2 ? short : `${short}${k}`;
        const id = `${categoryId}-ko-${sh}`;
        out.push({ id, categoryId, phase: 'ko', koRound: name, koShort: sh, slotA: a, slotB: b, depth });
        created.push(id);
        next.push({ kind: 'winner', matchId: id });
      } else next.push(a ?? b ?? null);
    }
    if (slots.length === 4) semis = created;
    slots = next;
    depth++;
  }
  if (thirdPlace && semis.length === 2) {
    const final = out[out.length - 1];
    out.push({
      id: `${categoryId}-ko-3`,
      categoryId,
      phase: 'ko',
      koRound: 'Disputa de 3º lugar',
      koShort: '3º',
      slotA: { kind: 'loser', matchId: semis[0] },
      slotB: { kind: 'loser', matchId: semis[1] },
      depth: final.depth,
    });
  }
  return out;
}

/** Ids de partidas das quais um slot depende. */
export function slotDeps(ref?: SlotRef): string[] {
  if (!ref) return [];
  return ref.kind === 'group' ? [] : [ref.matchId];
}
