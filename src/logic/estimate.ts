import { isDone } from './standings';
import type { Match } from './types';

export interface Estimate {
  est: number; // minutos (dia do evento)
  ahead: number; // jogos não finalizados antes deste na mesma quadra
  delay: number; // est - horário previsto (>= 0)
}

/** Duração média observada no dia (partidas jogadas ponto a ponto); senão o valor do preset. */
export function averageDuration(matches: Match[], fallback: number): number {
  const samples = matches
    .filter((m) => m.status === 'finalizado' && m.startedAt != null && m.finishedAt != null)
    .map((m) => m.finishedAt! - m.startedAt!)
    .filter((d) => d >= 5 && d <= 120);
  if (!samples.length) return fallback;
  return Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
}

export const courtQueue = (matches: Match[], court: number) =>
  matches.filter((m) => m.court === court).sort((a, b) => a.seq - b.seq);

/**
 * Regra 5.4: início estimado = agora + (jogos à frente na quadra) × (duração média),
 * nunca antes do horário previsto. Calculado em cadeia por quadra, de modo que quadras ociosas
 * absorvem atraso. `courtDelay` é atraso extra informado para a quadra.
 */
export function computeEstimates(
  matches: Match[],
  courts: number,
  now: number,
  avg: number,
  courtDelay: Record<number, number> = {},
): Map<string, Estimate> {
  const out = new Map<string, Estimate>();
  for (let c = 1; c <= courts; c++) {
    const q = courtQueue(matches, c);
    let cursor = now + (courtDelay[c] ?? 0);
    let ahead = 0;
    for (const m of q) {
      if (isDone(m)) {
        out.set(m.id, { est: m.startedAt ?? m.scheduledStart, ahead: 0, delay: 0 });
        continue;
      }
      if (m.status === 'em_jogo') {
        const started = m.startedAt ?? now;
        out.set(m.id, { est: started, ahead: 0, delay: Math.max(0, started - m.scheduledStart) });
        cursor = Math.max(cursor, started + avg + (courtDelay[c] ?? 0), now + 3);
        ahead++;
        continue;
      }
      const est = Math.max(m.scheduledStart, cursor);
      out.set(m.id, { est, ahead, delay: Math.max(0, est - m.scheduledStart) });
      cursor = est + avg;
      ahead++;
    }
  }
  return out;
}

/** Atraso exibido: arredondado para múltiplos de 5, só a partir de 5 min. */
export const shownDelay = (d: number) => (d >= 5 ? Math.round(d / 5) * 5 : 0);
