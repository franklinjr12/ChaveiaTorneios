import type { ReactNode } from 'react';
import { Fresh, StandingsTable } from '../components/ui';
import { groupLetter } from '../logic/bracket';
import { shownDelay, type Estimate } from '../logic/estimate';
import { personKey } from '../logic/schedule';
import * as S from '../logic/state';
import { isDone } from '../logic/standings';
import { fmtHM } from '../logic/time';
import type { AppState, Match, Pair } from '../logic/types';
import { navigate, P } from '../router';
import { FindMe } from './D2D7Publica';

interface CatView {
  pair: Pair;
  next: Match | null;
  last: Match | null;
  all: Match[];
  sortKey: number;
}

export function D8MeusJogos({ s, code }: { s: AppState; code: string }) {
  const found = S.athleteByCode(s, code);
  if (!s.tournament || !found)
    return (
      <div className="m-page stack">
        <h1 className="display" style={{ fontSize: 30 }}>
          Meus jogos
        </h1>
        <div className="banner warn">Código "{code}" não encontrado. Busque pelo seu nome ou telefone:</div>
        <FindMe s={s} autoFocus />
      </div>
    );
  const { athlete } = found;
  const key = personKey(athlete);
  const pairs = S.pairsOfPerson(s, key);
  const est = S.estimates(s);
  const now = S.nowMin(s);

  const views: CatView[] = pairs.map((p) => {
    const all = s.bracketsPublished ? S.matchesOfPair(s, p.id) : [];
    const open = all.filter((m) => !isDone(m)).sort((a, b) => (est.get(a.id)?.est ?? 0) - (est.get(b.id)?.est ?? 0));
    const doneList = all.filter(isDone).sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
    const next = open[0] ?? null;
    return { pair: p, next, last: doneList[0] ?? null, all, sortKey: next ? est.get(next.id)?.est ?? next.scheduledStart : 99999 };
  });
  views.sort((a, b) => a.sortKey - b.sortKey);
  const dur = s.tournament.matchDuration;

  return (
    <div className="m-page stack">
      <div className="row between">
        <div style={{ minWidth: 0 }}>
          <div className="tiny muted bold" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Meus jogos · {s.tournament.name}
          </div>
          <div className="bold ellipsis" style={{ fontSize: 18 }}>
            {athlete.name}
          </div>
        </div>
        <span className="kbd" title="Código pessoal">
          {athlete.code}
        </span>
      </div>

      {views.map((v, i) => {
        const prev = views[i - 1];
        let between: ReactNode = null;
        if (prev?.next && v.next) {
          const a = est.get(prev.next.id)?.est ?? prev.next.scheduledStart;
          const b = est.get(v.next.id)?.est ?? v.next.scheduledStart;
          const gap = b - (a + dur);
          between =
            gap < s.tournament!.multiCatBuffer ? (
              <div className="banner danger small">⚠️ Conflito: seus jogos de duas categorias estão muito próximos ({fmtHM(a)} e {fmtHM(b)}). O organizador foi avisado no painel.</div>
            ) : (
              <div className="buffer-badge">
                <span className="chip st-agendado">⏱ {gap} min de intervalo entre suas categorias</span>
              </div>
            );
        }
        return (
          <div key={v.pair.id} className="stack">
            {between}
            <CategoryHero s={s} v={v} est={est} now={now} />
          </div>
        );
      })}

      {s.bracketsPublished && views.some((v) => v.all.length) && (
        <div className="card">
          <h3 className="section-title" style={{ marginBottom: 4 }}>
            Seus jogos hoje
          </h3>
          <div className="mylist">
            {views
              .flatMap((v) => v.all.map((m) => ({ m, v })))
              .sort((a, b) => a.m.scheduledStart - b.m.scheduledStart)
              .map(({ m, v }) => {
                const mine: 'A' | 'B' = S.matchPairs(s, m)[0] === v.pair.id ? 'A' : 'B';
                const e = est.get(m.id);
                const sc = S.scoreOf(s, m);
                return (
                  <div className="it" key={m.id}>
                    <div>
                      <div className="t">{fmtHM(isDone(m) ? m.scheduledStart : e?.est ?? m.scheduledStart)}</div>
                      <div className="tiny muted">Quadra {m.court}</div>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="small bold ellipsis">vs {S.sideLabel(s, m, mine === 'A' ? 'B' : 'A')}</div>
                      <div className="tiny muted ellipsis">
                        {S.catById(s, m.categoryId)?.short} · {S.phaseLabel(m)} · Jogo {m.number}
                      </div>
                    </div>
                    {isDone(m) ? (
                      <span className={`chip ${sc.winner === mine ? 'st-finalizado' : 'st-atrasado'}`}>
                        {sc.winner === mine ? 'V' : 'D'} {m.status === 'wo' ? 'W.O.' : sc.sets.map((x) => (mine === 'A' ? `${x.a}–${x.b}` : `${x.b}–${x.a}`)).join(' ')}
                      </span>
                    ) : (
                      <span className={`chip st-${m.status === 'em_jogo' ? 'em_jogo' : m.status === 'chamado' ? 'chamado' : 'agendado'}`}>
                        {m.status === 'em_jogo' ? 'Em jogo' : m.status === 'chamado' ? 'Chamado' : `~${fmtHM(e?.est ?? m.scheduledStart)}`}
                      </span>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {s.bracketsPublished &&
        views.map((v) => {
          const gi = S.groupsOf(s, v.pair.categoryId).findIndex((g) => g.includes(v.pair.id));
          if (gi < 0) return null;
          const rows = S.standingsOf(s, v.pair.categoryId, gi);
          const pos = rows.findIndex((r) => r.pairId === v.pair.id);
          const started = rows.some((r) => r.played > 0);
          return (
            <div key={'g' + v.pair.id} className="stack">
              <div className="card tight row between">
                <div>
                  <div className="tiny muted bold">{S.catById(s, v.pair.categoryId)?.short.toUpperCase()} · POSIÇÃO NO GRUPO</div>
                  <div className="display" style={{ fontSize: 26, fontWeight: 800 }}>
                    {started ? `${pos + 1}º lugar no Grupo ${groupLetter(gi)}` : `Grupo ${groupLetter(gi)}`}
                  </div>
                </div>
                {started ? (
                  <span className={`chip ${pos < s.tournament!.format.advance ? 'st-finalizado' : 'st-agendado'}`}>
                    {pos < s.tournament!.format.advance ? 'Zona de classificação' : 'Fora da classificação'}
                  </span>
                ) : (
                  <span className="chip st-agendado">Aguardando jogos</span>
                )}
              </div>
              <PathCard s={s} v={v} gi={gi} pos={pos} est={est} />
              <StandingsTable s={s} catId={v.pair.categoryId} g={gi} highlight={[v.pair.id]} compact />
            </div>
          );
        })}

      <div className="row between wrap">
        <Fresh s={s} />
        <button className="btn btn-sm btn-ghost" onClick={() => navigate(P.pub(s.tid))}>
          Página do evento →
        </button>
      </div>
      <p className="tiny muted center">A página se atualiza sozinha. Salve este link: {athlete.code}</p>
    </div>
  );
}

function CategoryHero({ s, v, est, now }: { s: AppState; v: CatView; est: Map<string, Estimate>; now: number }) {
  const cat = S.catById(s, v.pair.categoryId)!;
  const p = v.pair;
  if (p.status === 'pendente')
    return (
      <div className="nextcard">
        <div className="top">
          <div className="catline">{cat.name}</div>
          <div className="bold" style={{ fontSize: 18, marginTop: 6 }}>
            Pagamento pendente
          </div>
          <div className="small muted">Sua vaga só é confirmada após o pagamento. Duplas pendentes não entram nas chaves.</div>
        </div>
        <div className="foot">
          <button className="btn btn-primary btn-block" onClick={() => navigate(P.pub(s.tid) + '/pagamento/' + p.id)}>
            Pagar com Pix
          </button>
        </div>
      </div>
    );
  if (!s.bracketsPublished)
    return (
      <div className="nextcard">
        <div className="top">
          <div className="catline">
            <span>{cat.name}</span>
            <span className="chip st-pago">Confirmada</span>
          </div>
          <div className="bold" style={{ fontSize: 18, marginTop: 8 }}>
            {S.pairFull(p)}
          </div>
          <div className="small muted" style={{ marginTop: 4 }}>
            Seus horários aparecem aqui quando as chaves forem geradas.
          </div>
        </div>
        <div className="foot">
          <Fresh s={s} />
        </div>
      </div>
    );
  if (!v.all.length)
    return (
      <div className="nextcard">
        <div className="top">
          <div className="catline">{cat.name}</div>
          <div className="small" style={{ marginTop: 6 }}>
            Sua dupla não está nas chaves desta categoria (inscrição não confirmada a tempo). Fale com o organizador.
          </div>
        </div>
      </div>
    );

  const m = v.next;
  const podium = S.podium(s, cat.id);
  if (!m) {
    // sem próximo jogo: resultado final / aguardando definição
    let title = 'Aguardando próxima fase';
    let sub = 'Seu próximo jogo aparece aqui assim que a chave for definida.';
    const gi = S.groupsOf(s, cat.id).findIndex((g) => g.includes(p.id));
    if (podium) {
      if (podium.first === p.id) [title, sub] = ['🏆 Campeões!', `Parabéns! 1º lugar no ${cat.name}.`];
      else if (podium.second === p.id) [title, sub] = ['🥈 Vice-campeões', `2º lugar no ${cat.name}.`];
      else if (podium.third.includes(p.id)) [title, sub] = ['🥉 3º lugar', `Pódio no ${cat.name}!`];
      else [title, sub] = ['Torneio encerrado', 'Obrigado por jogar!'];
    } else if (gi >= 0 && S.groupComplete(s, cat.id, gi)) {
      const pos = S.standingsOf(s, cat.id, gi).findIndex((r) => r.pairId === p.id);
      const alive = s.matches.some((x) => x.categoryId === cat.id && x.phase === 'ko' && !isDone(x) && refsPair(s, x, p.id));
      if (pos >= s.tournament!.format.advance) [title, sub] = ['Fim de torneio', `${pos + 1}º lugar no Grupo ${groupLetter(gi)}. Obrigado por jogar!`];
      else if (!alive) [title, sub] = ['Eliminados', 'Sua dupla foi eliminada no mata-mata. Obrigado por jogar!'];
    }
    return (
      <div className="nextcard">
        <div className="top">
          <div className="catline">{cat.name}</div>
          <div className="display" style={{ fontSize: 34, fontWeight: 800, marginTop: 6 }}>
            {title}
          </div>
          <div className="small muted">{sub}</div>
        </div>
        {v.last && <ResultStrip s={s} m={v.last} pairId={p.id} />}
        <div className="foot">
          <Fresh s={s} />
        </div>
      </div>
    );
  }

  const e = est.get(m.id);
  const mine: 'A' | 'B' = S.matchPairs(s, m)[0] === p.id ? 'A' : 'B';
  const opp = S.sideLabel(s, m, mine === 'A' ? 'B' : 'A');
  const delay = shownDelay(e?.delay ?? 0);
  const sc = S.scoreOf(s, m);
  const ref = s.matches
    .filter((x) => x.referee === p.id && !isDone(x))
    .sort((a, b) => (est.get(a.id)?.est ?? a.scheduledStart) - (est.get(b.id)?.est ?? b.scheduledStart))[0];
  const justFinished = v.last && v.last.finishedAt != null && now - v.last.finishedAt <= 15 ? v.last : null;

  let strip: ReactNode;
  if (m.status === 'em_jogo') {
    const my = mine === 'A' ? sc.current.a : sc.current.b;
    const their = mine === 'A' ? sc.current.b : sc.current.a;
    strip = (
      <div className="statusstrip st-em_jogo">
        <span className="livedot" style={{ background: '#fff' }} /> Em jogo · {my} × {their}
        {S.formatFor(s, m).sets > 1 && <span className="small" style={{ fontWeight: 600 }}>· Set {sc.setIndex + 1} · sets {mine === 'A' ? sc.setsWonA : sc.setsWonB}–{mine === 'A' ? sc.setsWonB : sc.setsWonA}</span>}
      </div>
    );
  } else if (m.status === 'chamado') strip = <div className="statusstrip st-chamado">📣 CHAMADO AGORA — Quadra {m.court}</div>;
  else if (!S.matchReady(s, m)) strip = <div className="statusstrip st-wait">Adversário a definir</div>;
  else if (now < 0 || (e?.est ?? 0) - now > 2 * s.tournament!.matchDuration)
    strip = (
      <div className="statusstrip st-agendado">
        {(e?.ahead ?? 0) > 0 ? `${e!.ahead} ${e!.ahead === 1 ? 'jogo' : 'jogos'} antes de você` : '1º jogo da quadra'}
        {now < 0 && <span className="small" style={{ fontWeight: 600 }}>· chegue 15 min antes</span>}
      </div>
    );
  else if ((e?.ahead ?? 0) === 0) strip = <div className="statusstrip st-proximo">Você é o próximo — vá para a Quadra {m.court}</div>;
  else strip = <div className="statusstrip st-agendado">{e!.ahead} {e!.ahead === 1 ? 'jogo' : 'jogos'} antes de você</div>;

  return (
    <div className="nextcard">
      {justFinished && <ResultStrip s={s} m={justFinished} pairId={p.id} prefix="Último jogo" />}
      <div className="top">
        <div className="catline">
          <span>
            Próximo jogo · {cat.short} · {S.phaseLabel(m)}
          </span>
          <span className="num">Jogo {m.number}</span>
        </div>
        <div className="court">Quadra {m.court}</div>
        <div className="time">
          ~{fmtHM(m.status === 'em_jogo' || m.status === 'chamado' ? (e?.est ?? m.scheduledStart) : e?.est ?? m.scheduledStart)}
          {delay > 0 && <small>previsto {fmtHM(m.scheduledStart)}</small>}
        </div>
        <div className="vs">
          vs <b>{opp}</b> · {cat.short} · {S.phaseLabel(m)} · Jogo {m.number}
        </div>
        <div className="row wrap" style={{ marginTop: 8 }}>
          {delay > 0 && <span className="chip st-atrasado">⏱ atrasado ~{delay} min</span>}
          {ref && (
            <span className="chip st-info">
              🟨 Você apita: Quadra {ref.court}, ~{fmtHM(est.get(ref.id)?.est ?? ref.scheduledStart)}
            </span>
          )}
          {m.status === 'agendado' && S.matchReady(s, m) && (
            <span className="chip st-agendado">Check-in: {(mine === 'A' ? m.checkInA : m.checkInB) ? '✓ feito' : 'apresente-se na mesa'}</span>
          )}
        </div>
      </div>
      {strip}
      <div className="foot">
        <Fresh s={s} />
        <span className="tiny muted">{S.formatFor(s, m).sets === 1 ? `1 set de ${S.formatFor(s, m).points[0]}` : `Melhor de 3`}</span>
      </div>
    </div>
  );
}

function ResultStrip({ s, m, pairId, prefix }: { s: AppState; m: Match; pairId: string; prefix?: string }) {
  const mine: 'A' | 'B' = S.matchPairs(s, m)[0] === pairId ? 'A' : 'B';
  const sc = S.scoreOf(s, m);
  const won = sc.winner === mine;
  const score = m.status === 'wo' ? 'W.O.' : sc.sets.map((x) => (mine === 'A' ? `${x.a}–${x.b}` : `${x.b}–${x.a}`)).join(' · ');
  return (
    <div className="statusstrip st-finalizado" style={{ fontSize: 15 }}>
      {prefix ? `${prefix}: ` : 'Finalizado · '}
      {won ? 'Vitória' : 'Derrota'} {score}
      <span className="small" style={{ fontWeight: 600 }}>
        vs {S.sideLabel(s, m, mine === 'A' ? 'B' : 'A')}
      </span>
    </div>
  );
}

function refsPair(s: AppState, m: Match, pairId: string) {
  return S.matchPairs(s, m).includes(pairId);
}

/** "Se vencer: ..." — caminho na chave. */
function PathCard({ s, v, gi, pos, est }: { s: AppState; v: CatView; gi: number; pos: number; est: Map<string, Estimate> }) {
  const cat = v.pair.categoryId;
  const ko = s.matches.filter((m) => m.categoryId === cat && m.phase === 'ko');
  const lines: string[] = [];
  const when = (m: Match) => `~${fmtHM(est.get(m.id)?.est ?? m.scheduledStart)} (Quadra ${m.court})`;
  const adv = s.tournament!.format.advance;
  const groupDone = S.groupComplete(s, cat, gi);
  if (!groupDone) {
    for (let p = 0; p < adv; p++) {
      const target = ko.find((m) => [m.slotA, m.slotB].some((r) => r?.kind === 'group' && r.group === gi && r.pos === p));
      if (!target) continue;
      const other = target.slotA?.kind === 'group' && target.slotA.group === gi && target.slotA.pos === p ? target.slotB : target.slotA;
      lines.push(`Se terminar em ${p + 1}º: ${target.koRound} ${when(target)} vs ${S.slotLabel(s, other)}${p === pos ? '  ← posição atual' : ''}`);
    }
    if (!lines.length && !ko.length) lines.push('Categoria só com fase de grupos.');
  } else {
    const cur = v.next && v.next.phase === 'ko' ? v.next : null;
    if (cur) {
      const w = ko.find((m) => [m.slotA, m.slotB].some((r) => r?.kind === 'winner' && r.matchId === cur.id));
      const l = ko.find((m) => [m.slotA, m.slotB].some((r) => r?.kind === 'loser' && r.matchId === cur.id));
      if (w) lines.push(`Se vencer: ${w.koRound} ${when(w)}`);
      else if (cur.koShort === 'F') lines.push('Se vencer: campeões! 🏆');
      if (l) lines.push(`Se perder: ${l.koRound} ${when(l)}`);
    }
  }
  if (!lines.length) return null;
  return (
    <div className="card tight">
      <div className="tiny muted bold">CAMINHO NA CHAVE</div>
      {lines.map((l) => (
        <div key={l} className="small" style={{ marginTop: 4, fontWeight: l.includes('←') ? 700 : 500 }}>
          {l}
        </div>
      ))}
    </div>
  );
}
