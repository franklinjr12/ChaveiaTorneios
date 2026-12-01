import { useEffect, useMemo, useState } from 'react';
import { catIndex, Modal, toast } from '../components/ui';
import { groupLetter } from '../logic/bracket';
import { configFrom, personKey, validateSchedule } from '../logic/schedule';
import * as S from '../logic/state';
import { fmtHM, parseHM } from '../logic/time';
import type { AppState, Match } from '../logic/types';
import { navigate, P } from '../router';
import { updateT } from '../store';

export function D6Chaves({ s }: { s: AppState }) {
  const t = s.tournament!;
  const published = s.bracketsPublished;
  const stale = !published && S.draftIsStale(s);
  const [swap, setSwap] = useState<{ cat: string; id: string } | null>(null);
  const [swapMode, setSwapMode] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (stale) updateT(s.tid, (d) => S.drawAll(d));
  }, [stale]);

  const preview = useMemo(() => (published ? null : s.draft ? S.previewSchedule(s) : null), [s.draft, s.pairs, s.tournament, published]); // eslint-disable-line react-hooks/exhaustive-deps
  const matches: Match[] = published ? s.matches : preview?.matches ?? [];
  const violations = useMemo(() => validateSchedule(matches.filter((m) => m.phase === 'group'), s.pairs, configFrom(t)), [matches, s.pairs, t]);
  const lastEnd = matches.reduce((mx, m) => Math.max(mx, m.scheduledStart + t.matchDuration), 0);
  const overflow = lastEnd > parseHM(t.endTime);

  // atletas em duas categorias
  const multi = useMemo(() => {
    const map = new Map<string, { name: string; cats: string[] }>();
    for (const p of S.confirmedPairs(s))
      for (const a of p.athletes) {
        const k = personKey(a);
        const e = map.get(k) ?? { name: a.name, cats: [] };
        const cn = S.catById(s, p.categoryId)?.short ?? '';
        if (!e.cats.includes(cn)) e.cats.push(cn);
        map.set(k, e);
      }
    return [...map.values()].filter((x) => x.cats.length > 1);
  }, [s]);

  const pending = S.activePairs(s).filter((p) => p.status === 'pendente').length;

  const clickPair = (cat: string, id: string) => {
    if (!swapMode || published) return;
    if (!swap || swap.cat !== cat) return setSwap({ cat, id });
    if (swap.id === id) return setSwap(null);
    updateT(s.tid, (d) => S.swapInDraft(d, cat, swap.id, id));
    setRecent([swap.id, id]);
    setTimeout(() => setRecent([]), 1500);
    toast(`Trocadas: ${S.pairShort(S.pairById(s, swap.id))} ⇄ ${S.pairShort(S.pairById(s, id))}`);
    setSwap(null);
  };

  const times = [...new Set(matches.map((m) => m.scheduledStart))].sort((a, b) => a - b);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="crumb">Organizador › D6</div>
          <h1>{published ? 'Chaves publicadas' : 'Gerar chaves'}</h1>
          <div className="small muted">
            Sorteio automático das duplas confirmadas em grupos de {t.format.groupSize} · Top {t.format.advance} avançam ao mata-mata
          </div>
        </div>
        {!published && (
          <div className="row wrap">
            <button className={`btn ${swapMode ? 'btn-dark' : ''}`} onClick={() => { setSwapMode(!swapMode); setSwap(null); }}>
              ⇄ {swapMode ? 'Concluir troca' : 'Trocar duplas'}
            </button>
            <button className="btn" onClick={() => { updateT(s.tid, (d) => S.drawAll(d)); toast('Novo sorteio feito'); }}>
              🎲 Sortear novamente
            </button>
          </div>
        )}
      </div>

      {pending > 0 && !published && (
        <div className="banner warn" style={{ marginBottom: 12 }}>
          {pending} dupla{pending > 1 ? 's' : ''} pendente{pending > 1 ? 's' : ''} não entra{pending > 1 ? 'm' : ''} nas chaves.
          <button className="btn btn-xs" onClick={() => navigate(P.org(s.tid) + 'inscricoes')}>
            Ver inscrições
          </button>
        </div>
      )}
      {swapMode && !published && (
        <div className="banner info" style={{ marginBottom: 12 }}>
          Modo troca: toque em uma dupla e depois em outra da mesma categoria para trocá-las de grupo.
          {swap && (
            <b>
              {' '}
              Selecionada: {S.pairShort(S.pairById(s, swap.id))}
            </b>
          )}
        </div>
      )}

      <div className="two-col" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.1fr)' }}>
        <section className="stack">
          {t.categories.map((c) => {
            const groups = S.groupsOf(s, c.id);
            return (
              <div key={c.id} className="stack">
                <div className="row between">
                  <h2 className="section-title">
                    <span className={`catdot cat-${catIndex(s, c.id)}`} /> {c.name}{' '}
                    <span className="muted small" style={{ textTransform: 'none', fontFamily: 'var(--ui)' }}>
                      {S.confirmedPairs(s, c.id).length} duplas
                    </span>
                  </h2>
                  {!published && groups.length > 0 && (
                    <button className="btn btn-xs btn-ghost" onClick={() => updateT(s.tid, (d) => S.drawAll(d, c.id))}>
                      🎲 Sortear {c.short}
                    </button>
                  )}
                </div>
                {!groups.length ? (
                  <div className="card tight small muted">Duplas confirmadas insuficientes para gerar grupos (mínimo 2).</div>
                ) : (
                  <div className="groups-grid">
                    {groups.map((g, gi) => (
                      <div className={`groupcard ${swapMode && !published ? 'swapping' : ''}`} key={gi}>
                        <header>
                          <span>Grupo {groupLetter(gi)}</span>
                          <span className="small muted" style={{ fontFamily: 'var(--ui)', textTransform: 'none' }}>
                            {g.length} duplas
                          </span>
                        </header>
                        {g.map((pid, i) => (
                          <button
                            type="button"
                            key={pid}
                            className={`slot ${swap?.id === pid ? 'sel' : ''} ${recent.includes(pid) ? 'swapped' : ''}`}
                            onClick={() => clickPair(c.id, pid)}
                            disabled={!swapMode || published}
                            style={{ color: 'inherit', cursor: swapMode && !published ? 'pointer' : 'default' }}
                          >
                            <span className="seedn">{i + 1}</span>
                            <span className="ellipsis grow">{S.pairFull(S.pairById(s, pid))}</span>
                            {swapMode && !published && <span aria-hidden>⇄</span>}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section className="stack">
          <h2 className="section-title">Agenda automática · Horário × Quadra</h2>
          <div className="card tight small stack" style={{ marginTop: 0 }}>
            <div>
              {violations.length === 0 ? '✅' : '⚠️'} Descanso mínimo de {t.minRest} min entre jogos da mesma dupla
              {violations.some((v) => v.kind === 'descanso') && <b> — violado</b>}
            </div>
            <div>
              {violations.some((v) => v.kind !== 'descanso') ? '⚠️' : '✅'} Nenhum atleta em duas quadras ao mesmo tempo (intervalo de {t.multiCatBuffer} min entre categorias)
            </div>
            {multi.map((m) => (
              <div key={m.name} className="tiny muted" style={{ paddingLeft: 22 }}>
                {m.name}: {m.cats.join(' + ')} — jogos separados
              </div>
            ))}
            <div>
              {overflow ? '⚠️' : '✅'} {matches.length} jogos · término previsto ~{fmtHM(lastEnd)} (janela {t.startTime}–{t.endTime})
              {overflow && <b style={{ color: '#be123c' }}> — passa do horário de término!</b>}
            </div>
          </div>
          <div className="sched-wrap">
            <table className="sched">
              <thead>
                <tr>
                  <th>Hora</th>
                  {S.courtsList(s).map((c) => (
                    <th key={c}>Quadra {c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {times.map((tm) => (
                  <tr key={tm}>
                    <td className="time">{fmtHM(tm)}</td>
                    {S.courtsList(s).map((c) => {
                      const m = matches.find((x) => x.court === c && x.scheduledStart === tm);
                      if (!m) return <td key={c} />;
                      const cat = S.catById(s, m.categoryId);
                      const lbl = (side: 'A' | 'B') => {
                        if (m.phase === 'group') return S.pairShort(S.pairById(s, side === 'A' ? m.pairA : m.pairB));
                        return published ? S.sideLabel(s, m, side) : slotText(m, side, matches);
                      };
                      return (
                        <td key={c}>
                          <div className={`sblock cat-${catIndex(s, m.categoryId)}`}>
                            <div className="tiny bold">
                              J{m.number} · {cat?.short} · {S.phaseLabel(m)}
                            </div>
                            <div className="tiny ellipsis">{lbl('A')}</div>
                            <div className="tiny ellipsis">x {lbl('B')}</div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="sticky-foot">
        {published ? (
          <>
            <span className="small muted">Sorteio bloqueado. Página do evento e "Meus jogos" já estão no ar.</span>
            <button className="btn" onClick={() => navigate(P.pub(s.tid))}>
              Ver página do evento
            </button>
            <button className="btn btn-primary btn-lg" onClick={() => navigate(P.org(s.tid) + 'dia')}>
              Dia do evento →
            </button>
          </>
        ) : (
          <>
            <span className="small muted">Publicar bloqueia o sorteio e preenche o "Meus jogos" de cada atleta.</span>
            <button
              className="btn btn-primary btn-lg"
              disabled={!matches.length}
              onClick={() => {
                updateT(s.tid, (d) => S.publishBrackets(d));
                setDone(true);
              }}
            >
              Publicar chaves
            </button>
          </>
        )}
      </div>

      {done && (
        <Modal
          title="Chaves publicadas! 🏐"
          onClose={() => setDone(false)}
          actions={
            <>
              <button className="btn" onClick={() => navigate(P.pub(s.tid))}>
                Ver página do evento
              </button>
              <button className="btn btn-primary" onClick={() => navigate(P.org(s.tid) + 'dia')}>
                Ir para o dia do evento
              </button>
            </>
          }
        >
          <p className="small">
            A página do torneio virou a página do evento (Jogos, Grupos, Chaves, Ao vivo) e cada atleta já vê quadra e horário no "Meus jogos".
          </p>
          <p className="tiny muted">Dica: ⚙ Demo → "Ir para dia do evento (08:00)" ajusta o relógio para o início do torneio.</p>
        </Modal>
      )}
    </div>
  );
}

function slotText(m: Match, side: 'A' | 'B', all: Match[]) {
  const ref = side === 'A' ? m.slotA : m.slotB;
  if (!ref) return 'A definir';
  if (ref.kind === 'group') return `${ref.pos + 1}º Grupo ${groupLetter(ref.group)}`;
  const src = all.find((x) => x.id === ref.matchId);
  return `${ref.kind === 'winner' ? 'Venc.' : 'Perd.'} ${src?.koShort ?? ''}`;
}
