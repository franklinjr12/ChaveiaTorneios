import { useEffect, useRef, useState } from 'react';
import { catIndex, Modal, toast } from '../components/ui';
import * as S from '../logic/state';
import { fmtClock, fmtDateShort, fmtMoney } from '../logic/time';
import type { AppState, Pair, PairStatus } from '../logic/types';
import { navigate, P } from '../router';
import { updateT } from '../store';
import { maskPhone } from './D3Inscricao';

const CHIP: Record<PairStatus, string> = { pago: 'Pago', pendente: 'Pendente', isento: 'Isento', cancelado: 'Cancelada' };

export function D5Inscricoes({ s }: { s: AppState }) {
  const t = s.tournament!;
  const f = S.finance(s);
  const ro = S.isReadOnly(s);
  const [cat, setCat] = useState(t.categories[0]?.id ?? '');
  const [open, setOpen] = useState<string | null>(null);
  const [warn, setWarn] = useState(false);
  const [sub, setSub] = useState<{ pair: Pair; idx: 0 | 1 } | null>(null);
  const [flash, setFlash] = useState<Set<string>>(new Set());
  const prev = useRef<Map<string, PairStatus> | null>(null);

  // destaque ao vivo quando um pagamento chega (inclusive de outra aba)
  useEffect(() => {
    const now = new Map(s.pairs.map((p) => [p.id, p.status]));
    if (prev.current) {
      const changed: string[] = [];
      for (const p of s.pairs) {
        const before = prev.current.get(p.id);
        if (p.status === 'pago' && before !== 'pago') {
          changed.push(p.id);
          if (before === 'pendente' || before === undefined) toast(`💰 Pagamento recebido: ${S.pairShort(p)} (+${fmtMoney(t.fee)})`);
        } else if (before === undefined) {
          changed.push(p.id);
          if (!p.seeded) toast(`Nova inscrição: ${S.pairShort(p)} (pendente)`);
        }
      }
      if (changed.length && changed.length < 6) {
        setFlash(new Set(changed));
        const id = setTimeout(() => setFlash(new Set()), 1800);
        prev.current = now;
        return () => clearTimeout(id);
      }
    }
    prev.current = now;
  }, [s.pairs, t.fee]);

  const pairs = s.pairs
    .filter((p) => p.categoryId === cat)
    .sort((a, b) => (a.status === 'cancelado' ? 1 : 0) - (b.status === 'cancelado' ? 1 : 0) || a.registeredAt - b.registeredAt);

  const act = (fn: (d: AppState) => void, msg: string) => {
    updateT(s.tid, fn);
    toast(msg);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="crumb">Organizador › D5</div>
          <h1>Inscrições e pagamentos</h1>
          <div className="small muted">{t.name} · {ro ? 'torneio finalizado (somente leitura)' : 'atualiza ao vivo quando um atleta paga em outra aba'}</div>
        </div>
        {ro ? (
          <button className="btn btn-primary btn-lg" onClick={() => navigate(P.org(s.tid) + 'resultados')}>
            Ver resultados
          </button>
        ) : (
          <button className="btn btn-primary btn-lg" onClick={() => (f.pending > 0 && !s.bracketsPublished ? setWarn(true) : navigate(P.org(s.tid) + 'chaves'))}>
            {s.bracketsPublished ? 'Ver chaves' : 'Gerar chaves →'}
          </button>
        )}
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="k">Duplas inscritas</div>
          <div className="v">{f.registered}</div>
        </div>
        <div className="kpi">
          <div className="k">Pagas / Pendentes</div>
          <div className="v">
            <span className="green" style={{ color: '#047857' }}>{f.paid}</span>
            <span className="muted" style={{ fontWeight: 600 }}> / </span>
            <span style={{ color: '#b45309' }}>{f.pending}</span>
          </div>
          {f.exempt > 0 && <div className="tiny muted">+ {f.exempt} isenta{f.exempt > 1 ? 's' : ''}</div>}
        </div>
        <div className="kpi">
          <div className="k">Total arrecadado</div>
          <div className="v green">{fmtMoney(f.collected)}</div>
        </div>
        <div className="kpi">
          <div className="k">A receber</div>
          <div className="v amber">{fmtMoney(f.receivable)}</div>
        </div>
      </div>

      <div className="banner info" style={{ marginTop: 12 }}>
        <span>
          <b>Taxa da plataforma: {fmtMoney(f.platformFee)}</b> (piloto: grátis)
        </span>
        <span className="tiny">R$ 5 por dupla confirmada · mín. R$ 80 · teto R$ 600 · grátis com até 12 duplas · {f.confirmed} confirmadas</span>
      </div>

      <div className="card" style={{ marginTop: 16, padding: 0 }}>
        <div className="tabs" style={{ padding: '0 8px' }}>
          {t.categories.map((c) => {
            const n = S.activePairs(s, c.id).length;
            return (
              <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>
                <span className={`catdot cat-${catIndex(s, c.id)}`} /> {c.name}{' '}
                <span className="num muted">
                  {n}/{c.maxPairs}
                </span>
              </button>
            );
          })}
        </div>
        <div style={{ padding: '4px 12px 8px' }}>
          {!pairs.length && <div className="empty">Nenhuma inscrição nesta categoria. Use ⚙ Demo → "Preencher inscrições".</div>}
          {pairs.map((p) => (
            <div key={p.id} className={`pairrow ${flash.has(p.id) ? 'flash' : ''}`} style={p.status === 'cancelado' ? { opacity: 0.55 } : undefined}>
              <div className="main" onClick={() => setOpen(open === p.id ? null : p.id)}>
                <div style={{ minWidth: 0 }}>
                  <div className="bold ellipsis">{S.pairFull(p)}</div>
                  <div className="tiny muted ellipsis">
                    {open === p.id ? '▾' : '▸'} {p.athletes.map((a) => a.email).join(' · ')}
                  </div>
                </div>
                <div className="tiny muted regtime num">
                  Inscrita {fmtDateShort(p.registeredAt)} {fmtClock(p.registeredAt)}
                  {p.paidAt && p.status === 'pago' && (
                    <div>
                      Paga {fmtDateShort(p.paidAt)} {fmtClock(p.paidAt)} · {p.paidVia === 'pix' ? 'Pix' : 'manual'}
                    </div>
                  )}
                </div>
                <span className={`chip st-${p.status}`}>{CHIP[p.status]}</span>
                {!ro && <div className="acts" onClick={(e) => e.stopPropagation()}>
                  {p.status === 'pendente' && (
                    <>
                      <button className="btn btn-xs btn-dark" onClick={() => act((d) => S.setPairStatus(d, p.id, 'pago', 'manual'), 'Marcada como paga')}>
                        Marcar como pago
                      </button>
                      <button className="btn btn-xs" onClick={() => act((d) => S.setPairStatus(d, p.id, 'isento'), 'Dupla isenta')}>
                        Isentar
                      </button>
                    </>
                  )}
                  {p.status !== 'cancelado' ? (
                    <button
                      className="btn btn-xs btn-ghost"
                      disabled={s.bracketsPublished}
                      title={s.bracketsPublished ? 'Chaves já publicadas' : undefined}
                      onClick={() => act((d) => S.setPairStatus(d, p.id, 'cancelado'), 'Inscrição cancelada')}
                    >
                      Cancelar
                    </button>
                  ) : (
                    <button className="btn btn-xs" disabled={s.bracketsPublished} onClick={() => act((d) => S.setPairStatus(d, p.id, 'pendente'), 'Inscrição reativada')}>
                      Reativar
                    </button>
                  )}
                </div>}
              </div>
              {open === p.id && (
                <div className="details">
                  {p.athletes.map((a, i) => (
                    <div key={a.id} className="card tight small">
                      <div className="row between">
                        <b>{a.name}</b>
                        <span className="kbd">{a.code}</span>
                      </div>
                      <div className="muted">
                        {a.age} anos{a.guardianConsent ? ' · autorização do responsável ✓' : ''}
                      </div>
                      <div>📱 {maskPhone(a.phone)}</div>
                      <div className="ellipsis">✉️ {a.email}</div>
                      <div className="row" style={{ marginTop: 6 }}>
                        <button className="btn btn-xs" onClick={() => navigate(P.mj(s.tid) + a.code)}>
                          Meus jogos
                        </button>
                        {!ro && (
                          <button className="btn btn-xs btn-ghost" onClick={() => setSub({ pair: p, idx: i as 0 | 1 })}>
                            Substituir atleta
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {warn && (
        <Modal
          title="Gerar chaves"
          onClose={() => setWarn(false)}
          actions={
            <>
              <button className="btn" onClick={() => setWarn(false)}>
                Voltar
              </button>
              <button className="btn btn-primary" onClick={() => navigate(P.org(s.tid) + 'chaves')}>
                Continuar
              </button>
            </>
          }
        >
          <div className="banner warn">
            <b>
              {f.pending} dupla{f.pending > 1 ? 's' : ''} pendente{f.pending > 1 ? 's' : ''} não entra{f.pending > 1 ? 'm' : ''} nas chaves.
            </b>
          </div>
          <ul className="small">
            {S.activePairs(s)
              .filter((p) => p.status === 'pendente')
              .map((p) => (
                <li key={p.id}>
                  {S.pairShort(p)} · {S.catById(s, p.categoryId)?.short}
                </li>
              ))}
          </ul>
          <p className="small muted">Marque como pago ou isente antes, se quiser incluí-las.</p>
        </Modal>
      )}
      {sub && <SubstituteModal s={s} pair={sub.pair} idx={sub.idx} onClose={() => setSub(null)} />}
    </div>
  );
}

function SubstituteModal({ s, pair, idx, onClose }: { s: AppState; pair: Pair; idx: 0 | 1; onClose: () => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  return (
    <Modal
      title="Substituir atleta"
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="btn btn-primary"
            disabled={name.trim().split(/\s+/).length < 2}
            onClick={() => {
              updateT(s.tid, (d) => S.substituteAthlete(d, pair.id, idx, name, phone));
              toast('Atleta substituído');
              onClose();
            }}
          >
            Substituir
          </button>
        </>
      }
    >
      <p className="small">
        Substituição de emergência (lesão) de <b>{pair.athletes[idx].name}</b>. Resultados e chaves da dupla são mantidos.
      </p>
      <div className="stack">
        <div className="field">
          <label htmlFor="subn">Nome completo do substituto</label>
          <input id="subn" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="subp">Telefone (opcional)</label>
          <input id="subp" className="input" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} />
        </div>
      </div>
    </Modal>
  );
}
