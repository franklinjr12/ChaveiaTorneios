import { useState } from 'react';
import { Fresh, Modal, StatusChip, toast } from '../components/ui';
import { formatLabel, setTarget, setsToWin, validateFinalSets } from '../logic/scoring';
import * as S from '../logic/state';
import { isDone } from '../logic/standings';
import { fmtHM } from '../logic/time';
import type { AppState, Match, SetScore } from '../logic/types';
import { navigate, P } from '../router';
import { updateT } from '../store';

export function D10Partida({ s, id }: { s: AppState; id: string }) {
  const m = s.matches.find((x) => x.id === id);
  const [modal, setModal] = useState<null | 'final' | 'fix' | 'confirm'>(null);
  if (!s.tournament || !m)
    return (
      <div className="m-page empty">
        Partida não encontrada.{' '}
        <button className="btn btn-sm" onClick={() => navigate(P.org(s.tid) + 'dia')}>
          Voltar
        </button>
      </div>
    );
  const f = S.formatFor(s, m);
  const sc = S.scoreOf(s, m);
  const ready = S.matchReady(s, m);
  const done = isDone(m);
  const cat = S.catById(s, m.categoryId);
  const est = S.estimates(s);
  const nameA = S.sideLabel(s, m, 'A');
  const nameB = S.sideLabel(s, m, 'B');
  const winnerName = sc.winner === 'A' ? nameA : sc.winner === 'B' ? nameB : '';
  const locked = done || !!sc.winner || !!m.manualSets?.length || !ready;
  const setJustEnded = !done && !sc.winner && sc.sets.length > 0 && sc.current.a === 0 && sc.current.b === 0;

  const nextOnCourt = s.matches
    .filter((x) => x.court === m.court && !isDone(x) && x.id !== m.id)
    .sort((a, b) => a.seq - b.seq)[0];

  const panel = (side: 'A' | 'B') => {
    const won = side === 'A' ? sc.setsWonA : sc.setsWonB;
    return (
      <button
        className={`tap ${side === 'A' ? 'a' : 'b'}`}
        disabled={locked}
        onClick={() => updateT(s.tid, (d) => S.addPoint(d, m.id, side))}
        aria-label={`+1 ponto para ${side === 'A' ? nameA : nameB}`}
      >
        <span className="nm">{side === 'A' ? nameA : nameB}</span>
        {f.sets > 1 && (
          <span className="setsw" aria-label={`${won} sets`}>
            {Array.from({ length: setsToWin(f) }, (_, i) => (
              <i key={i} className={i < won ? 'on' : ''} />
            ))}
          </span>
        )}
        <span className="big">{side === 'A' ? sc.current.a : sc.current.b}</span>
        <span className="plus">+1</span>
      </button>
    );
  };

  return (
    <div className="m-page stack">
      <div className="row between">
        <button className="btn btn-sm btn-ghost" style={{ paddingLeft: 0 }} onClick={() => navigate(P.org(s.tid) + 'dia')}>
          ← Dia do evento
        </button>
        <StatusChip status={m.status} />
      </div>
      <div className="card tight">
        <div className="row between">
          <span className="display" style={{ fontSize: 28, fontWeight: 800 }}>
            Quadra {m.court}
          </span>
          <span className="small muted num">
            Jogo {m.number} · ~{fmtHM(est.get(m.id)?.est ?? m.scheduledStart)}
          </span>
        </div>
        <div className="small bold">
          {cat?.name} · {S.phaseLabel(m)}
        </div>
        <div className="row wrap" style={{ marginTop: 6 }}>
          <span className="chip st-info">{formatLabel(f)}</span>
          {f.sets > 1 && !done && <span className="chip st-agendado">Set {Math.min(sc.setIndex + 1, f.sets)} até {setTarget(f, sc.setIndex)}</span>}
        </div>
      </div>

      {!ready && <div className="banner warn">Aguardando definição das duplas ({nameA} x {nameB}).</div>}

      {ready && !done && (
        <>
          {m.status !== 'em_jogo' && (
            <div className="row">
              {m.status === 'agendado' && (
                <button className="btn btn-primary grow" onClick={() => { updateT(s.tid, (d) => S.callMatch(d, m.id)); toast('Duplas chamadas: "CHAMADO AGORA"'); }}>
                  📣 Chamar duplas
                </button>
              )}
              <button className="btn btn-dark grow" onClick={() => updateT(s.tid, (d) => S.startMatch(d, m.id))}>
                ▶ Iniciar partida
              </button>
            </div>
          )}
          {setJustEnded && (
            <div className="banner ok small">
              Set {sc.sets.length} encerrado {sc.sets[sc.sets.length - 1].a}–{sc.sets[sc.sets.length - 1].b}. Começa o Set {sc.sets.length + 1} (até {setTarget(f, sc.setIndex)}).
            </div>
          )}
          {sc.winner && (
            <div className="banner ok">
              <b>Fim de partida: {winnerName} venceu.</b> Confirme em "Finalizar partida".
            </div>
          )}
          <div className="scoreboard">
            {panel('A')}
            {panel('B')}
          </div>
          {sc.sets.length > 0 && (
            <div className="setlist">
              {sc.sets.map((x, i) => (
                <span key={i} className="chip st-agendado num">
                  Set {i + 1}: {x.a}–{x.b}
                </span>
              ))}
            </div>
          )}
          <div className="row">
            <button className="btn grow" disabled={!m.points.length && !m.manualSets?.length} onClick={() => updateT(s.tid, (d) => S.undoPoint(d, m.id))}>
              ↶ Desfazer
            </button>
            <button className="btn grow" onClick={() => setModal('final')}>
              Lançar só placar final
            </button>
          </div>
          <button className="btn btn-primary btn-lg btn-block" disabled={!sc.winner} onClick={() => setModal('confirm')}>
            ✓ Finalizar partida
          </button>
          <div className="tiny muted center">O set termina sozinho ao chegar a {setTarget(f, sc.setIndex)} com 2 pontos de vantagem.</div>
        </>
      )}

      {done && (
        <>
          <div className="card stack" style={{ borderColor: '#6ee7b7' }}>
            <div className="tiny muted bold">RESULTADO</div>
            <div className="bold" style={{ fontSize: 20 }}>
              🏅 {winnerName}
            </div>
            <div className="small">venceu {sc.winner === 'A' ? nameB : nameA}</div>
            {m.status === 'wo' ? (
              <span className="chip st-wo">W.O. — placar padrão</span>
            ) : (
              <div className="setlist" style={{ justifyContent: 'flex-start' }}>
                {sc.sets.map((x, i) => (
                  <span key={i} className="chip st-finalizado num">
                    Set {i + 1}: {x.a}–{x.b}
                  </span>
                ))}
              </div>
            )}
            {m.editedAt != null && (
              <div className="tiny" style={{ color: '#9a3412' }}>
                ✎ Alterado por {m.editedBy} às {fmtHM(m.editedAt)}
              </div>
            )}
            <button className="btn" onClick={() => setModal('fix')}>
              ✎ Corrigir placar (organizador)
            </button>
          </div>
          {nextOnCourt ? (
            <div className="card stack">
              <div className="tiny muted bold">PRÓXIMO NA QUADRA {m.court}</div>
              <div className="bold">
                {S.sideLabel(s, nextOnCourt, 'A')} x {S.sideLabel(s, nextOnCourt, 'B')}
              </div>
              <div className="small muted">
                Jogo {nextOnCourt.number} · {S.catById(s, nextOnCourt.categoryId)?.short} · {S.phaseLabel(nextOnCourt)} · ~
                {fmtHM(est.get(nextOnCourt.id)?.est ?? nextOnCourt.scheduledStart)}
              </div>
              <div className="row">
                {nextOnCourt.status === 'agendado' && (
                  <button
                    className="btn btn-primary grow"
                    disabled={!S.matchReady(s, nextOnCourt)}
                    onClick={() => {
                      updateT(s.tid, (d) => S.callMatch(d, nextOnCourt.id));
                      toast('Próxima dupla chamada');
                    }}
                  >
                    📣 Chamar próxima dupla
                  </button>
                )}
                {nextOnCourt.status === 'chamado' && <span className="chip st-chamado">Chamado</span>}
                <button className="btn grow" disabled={!S.matchReady(s, nextOnCourt)} onClick={() => navigate(P.org(s.tid) + 'partida/' + nextOnCourt.id)}>
                  Abrir partida
                </button>
              </div>
              {!S.matchReady(s, nextOnCourt) && <div className="tiny muted">Aguardando definição das duplas.</div>}
            </div>
          ) : (
            <div className="card small muted">Não há mais jogos na Quadra {m.court}.</div>
          )}
        </>
      )}
      <div className="row between wrap">
        <Fresh s={s} />
        <span className="tiny muted">Este placar vira o link de mesário (quadra + PIN) no MVP.</span>
      </div>

      {modal === 'confirm' && (
        <Modal
          title="Finalizar partida?"
          onClose={() => setModal(null)}
          actions={
            <>
              <button className="btn" onClick={() => setModal(null)}>
                Voltar
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  updateT(s.tid, (d) => S.finishMatch(d, m.id));
                  setModal(null);
                  toast('Partida finalizada — classificação atualizada');
                }}
              >
                Confirmar resultado
              </button>
            </>
          }
        >
          <p>
            <b>{winnerName}</b> vence por {Math.max(sc.setsWonA, sc.setsWonB)}–{Math.min(sc.setsWonA, sc.setsWonB)}
            {sc.sets.length ? ` (${sc.sets.map((x) => `${x.a}–${x.b}`).join(', ')})` : ''}.
          </p>
        </Modal>
      )}
      {(modal === 'final' || modal === 'fix') && <FinalScoreModal s={s} m={m} fix={modal === 'fix'} onClose={() => setModal(null)} />}
    </div>
  );
}

function FinalScoreModal({ s, m, fix, onClose }: { s: AppState; m: Match; fix: boolean; onClose: () => void }) {
  const f = S.formatFor(s, m);
  const sc = S.scoreOf(s, m);
  const init: { a: string; b: string }[] = Array.from({ length: f.sets }, (_, i) => {
    const x = m.status === 'wo' ? undefined : sc.sets[i];
    return { a: x ? String(x.a) : '', b: x ? String(x.b) : '' };
  });
  const [rows, setRows] = useState(init);
  const [err, setErr] = useState<string | null>(null);
  const nameA = S.sideLabel(s, m, 'A');
  const nameB = S.sideLabel(s, m, 'B');
  const save = () => {
    const sets: SetScore[] = rows.filter((r) => r.a !== '' || r.b !== '').map((r) => ({ a: Number(r.a), b: Number(r.b) }));
    const e = validateFinalSets(sets, f);
    if (e) return setErr(e);
    updateT(s.tid, (d) => S.setFinalScore(d, m.id, sets));
    toast(fix ? 'Placar corrigido — classificação e chave recalculadas' : 'Placar lançado e partida finalizada');
    onClose();
  };
  return (
    <Modal
      title={fix ? 'Corrigir placar' : 'Lançar só placar final'}
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={save}>
            {fix ? 'Salvar correção' : 'Salvar e finalizar'}
          </button>
        </>
      }
    >
      <p className="small muted">
        {formatLabel(f)} · vence com 2 pontos de vantagem.{fix ? ' Somente o organizador pode corrigir; classificação e chave são recalculadas.' : ''}
      </p>
      <table className="tbl">
        <thead>
          <tr>
            <th />
            <th className="r ellipsis" style={{ maxWidth: 120 }}>{nameA}</th>
            <th className="r ellipsis" style={{ maxWidth: 120 }}>{nameB}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>
                Set {i + 1} <span className="tiny muted">(até {setTarget(f, i)})</span>
              </td>
              {(['a', 'b'] as const).map((k) => (
                <td key={k} className="r">
                  <input
                    className="input num"
                    style={{ width: 70, textAlign: 'center' }}
                    inputMode="numeric"
                    aria-label={`Set ${i + 1} ${k === 'a' ? nameA : nameB}`}
                    value={r[k]}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, '').slice(0, 2);
                      setRows((rs) => rs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
                      setErr(null);
                    }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {f.sets > 1 && <p className="tiny muted">Deixe o 3º set em branco se a partida terminou em 2 sets.</p>}
      {err && <div className="errmsg">{err}</div>}
    </Modal>
  );
}
