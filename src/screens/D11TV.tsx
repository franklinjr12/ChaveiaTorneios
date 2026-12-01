import { useEffect, useState } from 'react';
import { BracketMatch, Logo, PodiumView } from '../components/ui';
import { groupLetter } from '../logic/bracket';
import { shownDelay } from '../logic/estimate';
import * as S from '../logic/state';
import { fmtAverage, isDone } from '../logic/standings';
import { fmtClock, fmtHM } from '../logic/time';
import type { AppState, Match } from '../logic/types';
import { updateT } from '../store';

type View = 'quadras' | 'chamadas' | 'grupos' | 'chaves' | 'podio';
const LABEL: Record<View, string> = {
  quadras: 'Quadras ao vivo',
  chamadas: 'Próximas chamadas',
  grupos: 'Tabelas dos grupos',
  chaves: 'Chaves',
  podio: 'Pódio',
};

export function D11TV({ s }: { s: AppState }) {
  const t = s.tournament;
  const hasPodium = !!t?.categories.some((c) => S.podium(s, c.id));
  const views: View[] = ['quadras', 'chamadas', 'grupos', 'chaves', ...(hasPodium ? (['podio'] as View[]) : [])];
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const period = s.tvRotationSec * 1000;

  useEffect(() => {
    if (paused) return;
    const start = Date.now() - elapsed;
    const id = setInterval(() => {
      const e = Date.now() - start;
      if (e >= period) {
        setIdx((i) => (i + 1) % views.length);
        setElapsed(0);
        clearInterval(id);
      } else setElapsed(e);
    }, 100);
    return () => clearInterval(id);
  }, [paused, idx, period, views.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const view = views[idx % views.length];
  const go = (i: number) => {
    setIdx(i);
    setElapsed(0);
  };

  const rounds = t ? S.courtsList(s).map((c) => S.currentRound(s, c)).filter((x): x is number => x != null) : [];
  const round = rounds.length ? Math.min(...rounds) : null;

  return (
    <div className="tv">
      <div className="tv-head">
        <div className="logo">
          <Logo size={30} /> Chaveia<b>Torneios</b>
        </div>
        <div className="ttl">
          {t?.name ?? 'ChaveiaTorneios'}
          <small>{s.bracketsPublished ? (round ? `Rodada ${round} · ${LABEL[view]}` : `Encerrado · ${LABEL[view]}`) : 'Inscrições abertas'}</small>
        </div>
        <div className="clock">{fmtClock(S.nowMs(s))}</div>
      </div>
      <div className="tv-progress" aria-hidden>
        <i style={{ width: `${paused ? 100 : Math.min(100, (elapsed / period) * 100)}%`, opacity: paused ? 0.3 : 1 }} />
      </div>
      {s.bracketsPublished && (
        <div className="tv-nav">
          {views.map((v, i) => (
            <button key={v} className={view === v ? 'on' : ''} onClick={() => go(i)}>
              {LABEL[v]}
            </button>
          ))}
          <button onClick={() => setPaused(!paused)} aria-label={paused ? 'Retomar rotação' : 'Pausar rotação'}>
            {paused ? '▶ Rodar' : '❚❚ Pausar'}
          </button>
          <select value={s.tvRotationSec} onChange={(e) => updateT(s.tid, (d) => S.setRotation(d, +e.target.value))} aria-label="Tempo de rotação">
            {[5, 10, 15, 20, 30, 60].map((x) => (
              <option key={x} value={x}>
                Trocar a cada {x}s
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="tv-body">
        {!t ? (
          <div className="tv-empty">Nenhum torneio publicado.</div>
        ) : !s.bracketsPublished ? (
          <PreView s={s} />
        ) : view === 'quadras' ? (
          <CourtsView s={s} />
        ) : view === 'chamadas' ? (
          <CallsView s={s} />
        ) : view === 'grupos' ? (
          <GroupsView s={s} />
        ) : view === 'chaves' ? (
          <BracketsView s={s} />
        ) : (
          <PodiumsView s={s} />
        )}
      </div>
    </div>
  );
}

function PreView({ s }: { s: AppState }) {
  const t = s.tournament!;
  return (
    <div className="tv-empty">
      <div className="tv-title">Chaves em breve</div>
      <div className="tv-groups" style={{ marginTop: '3vh', textAlign: 'left' }}>
        {t.categories.map((c) => (
          <div className="tv-table" key={c.id}>
            <h4>{c.name}</h4>
            <div style={{ fontSize: '2em', fontWeight: 800 }} className="num">
              {S.confirmedPairs(s, c.id).length} / {c.maxPairs}
            </div>
            <div style={{ color: '#94a3b8' }}>duplas confirmadas</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CourtsView({ s }: { s: AppState }) {
  const est = S.estimates(s);
  const courts = S.courtsList(s);
  return (
    <div className="tv-courts" style={{ ['--n' as string]: Math.min(courts.length, 4) }}>
      {courts.map((c) => {
        const q = s.matches.filter((m) => m.court === c && !isDone(m)).sort((a, b) => a.seq - b.seq);
        const live = q.find((m) => m.status === 'em_jogo') ?? q.find((m) => m.status === 'chamado');
        const rest = q.filter((m) => m !== live);
        const shown = live ?? rest[0];
        const next = rest.filter((m) => m !== shown).slice(0, 2);
        const sc = shown ? S.scoreOf(s, shown) : null;
        const f = shown ? S.formatFor(s, shown) : null;
        const delay = shownDelay(est.get(rest[0]?.id ?? '')?.delay ?? 0);
        return (
          <div className="tv-court" key={c}>
            <header>
              <h3>Quadra {c}</h3>
              <div className="row">
                {delay > 0 && <span className="tv-badge late">+{delay} min</span>}
                {shown?.status === 'em_jogo' ? (
                  <span className="tv-badge live">● Ao vivo</span>
                ) : shown?.status === 'chamado' ? (
                  <span className="tv-badge called">Chamado</span>
                ) : (
                  <span className="tv-badge idle">{shown ? 'A seguir' : 'Livre'}</span>
                )}
              </div>
            </header>
            <div className="tv-live">
              {shown && sc && f ? (
                <>
                  <div className="meta">
                    Jogo {shown.number} · {S.catById(s, shown.categoryId)?.short} · {S.phaseLabel(shown)}
                    {shown.status === 'em_jogo' && f.sets > 1 ? ` · Set ${sc.setIndex + 1}` : ''}
                    {shown.status !== 'em_jogo' && ` · ~${fmtHM(est.get(shown.id)?.est ?? shown.scheduledStart)}`}
                  </div>
                  {(['A', 'B'] as const).map((side) => (
                    <div className="tv-team" key={side}>
                      <span className="nm">{S.sideLabel(s, shown, side)}</span>
                      <span className="sets" title="Sets">
                        {f.sets > 1 ? (side === 'A' ? sc.setsWonA : sc.setsWonB) : ''}
                      </span>
                      <span className="pts" style={shown.status === 'em_jogo' ? undefined : { opacity: 0.35 }}>
                        {side === 'A' ? sc.current.a : sc.current.b}
                      </span>
                    </div>
                  ))}
                  {sc.sets.length > 0 && (
                    <div style={{ color: '#94a3b8', fontSize: '0.85em' }} className="num">
                      {sc.sets.map((x, i) => `Set ${i + 1}: ${x.a}–${x.b}`).join(' · ')}
                    </div>
                  )}
                </>
              ) : (
                <div style={{ color: '#94a3b8', padding: '3vh 0' }}>Sem jogos restantes.</div>
              )}
            </div>
            <div className="tv-next">
              <h4>A seguir</h4>
              {next.length ? (
                next.map((m) => (
                  <div className="it" key={m.id}>
                    <span className="t">~{fmtHM(est.get(m.id)?.est ?? m.scheduledStart)}</span>
                    <span className="ellipsis">
                      {S.sideLabel(s, m, 'A')} x {S.sideLabel(s, m, 'B')}{' '}
                      <span style={{ color: '#94a3b8' }}>· {S.catById(s, m.categoryId)?.short}</span>
                    </span>
                  </div>
                ))
              ) : (
                <div style={{ color: '#94a3b8' }}>—</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CallsView({ s }: { s: AppState }) {
  const est = S.estimates(s);
  const items: Match[] = [];
  for (const c of S.courtsList(s)) {
    const q = s.matches.filter((m) => m.court === c && !isDone(m) && m.status !== 'em_jogo').sort((a, b) => a.seq - b.seq);
    items.push(...q.slice(0, 2));
  }
  items.sort((a, b) => (a.status === 'chamado' ? -1 : 0) - (b.status === 'chamado' ? -1 : 0) || (est.get(a.id)?.est ?? 0) - (est.get(b.id)?.est ?? 0));
  return (
    <>
      <div className="tv-title">Próximas chamadas</div>
      <div className="tv-calls">
        {items.length ? (
          items.map((m) => (
            <div className="tv-call" key={m.id} style={m.status === 'chamado' ? { outline: '3px solid #10b981' } : undefined}>
              <span className="q">Quadra {m.court}</span>
              <span className="t">~{fmtHM(est.get(m.id)?.est ?? m.scheduledStart)}</span>
              <span className="ellipsis">
                <b>{S.sideLabel(s, m, 'A')}</b> x <b>{S.sideLabel(s, m, 'B')}</b>
                <span style={{ color: '#94a3b8', fontSize: '0.75em' }}>
                  {' '}
                  · {S.catById(s, m.categoryId)?.short} · {S.phaseLabel(m)}
                </span>
              </span>
              {m.status === 'chamado' ? <span className="tv-badge called">Chamado agora</span> : <span className="tv-badge idle">Jogo {m.number}</span>}
            </div>
          ))
        ) : (
          <div className="tv-empty">Todos os jogos foram disputados.</div>
        )}
      </div>
    </>
  );
}

function GroupsView({ s }: { s: AppState }) {
  const t = s.tournament!;
  return (
    <>
      <div className="tv-title">Tabelas dos grupos</div>
      <div className="tv-groups">
        {t.categories.flatMap((c) =>
          S.groupsOf(s, c.id).map((_, g) => {
            const rows = S.standingsOf(s, c.id, g);
            return (
              <div className="tv-table" key={c.id + g}>
                <h4>
                  {c.short} · Grupo {groupLetter(g)} {S.groupComplete(s, c.id, g) && <span style={{ color: '#34d399', fontSize: '0.7em' }}>✓ encerrado</span>}
                </h4>
                <table>
                  <thead>
                    <tr>
                      <th>Dupla</th>
                      <th>J</th>
                      <th>V</th>
                      <th>Avg</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={r.pairId} className={i < t.format.advance ? 'q' : ''}>
                        <td className="nm">
                          {i + 1}. {S.pairShort(S.pairById(s, r.pairId))}
                        </td>
                        <td>{r.played}</td>
                        <td>{r.wins}</td>
                        <td>{r.played ? fmtAverage(r.average) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }),
        )}
      </div>
    </>
  );
}

function BracketsView({ s }: { s: AppState }) {
  const t = s.tournament!;
  const cats = t.categories.filter((c) => s.matches.some((m) => m.categoryId === c.id && m.phase === 'ko'));
  return (
    <>
      <div className="tv-title">Chaves</div>
      <div className="tv-groups">
        {cats.map((c) => {
          const ko = s.matches.filter((m) => m.categoryId === c.id && m.phase === 'ko');
          const order = ['Oitavas de final', 'Quartas de final', 'Semifinal', 'Final'];
          const rounds = order.filter((r) => ko.some((m) => m.koRound === r));
          const third = ko.find((m) => m.koShort === '3º');
          return (
            <div className="tv-table" key={c.id}>
              <h4>{c.name}</h4>
              <div className="bracket" style={{ minWidth: 0 }}>
                {rounds.map((r) => (
                  <div className="round" key={r} style={{ minWidth: 0, flex: 1 }}>
                    <h4>{r}</h4>
                    {ko
                      .filter((m) => m.koRound === r)
                      .map((m) => (
                        <BracketMatch key={m.id} s={s} m={m} />
                      ))}
                    {r === 'Final' && third && (
                      <>
                        <h4>3º lugar</h4>
                        <BracketMatch s={s} m={third} />
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function PodiumsView({ s }: { s: AppState }) {
  const cats = s.tournament!.categories.filter((c) => S.podium(s, c.id));
  return (
    <>
      <div className="tv-title">Pódio</div>
      <div className="tv-groups">
        {cats.map((c) => (
          <div className="tv-table" key={c.id}>
            <h4 style={{ marginBottom: '1.5vh' }}>{c.name}</h4>
            <PodiumView s={s} catId={c.id} />
          </div>
        ))}
      </div>
    </>
  );
}
