import { copyText, FakeQR, toast } from '../components/ui';
import * as S from '../logic/state';
import { fmtMoney } from '../logic/time';
import type { AppState } from '../logic/types';
import { navigate, publicUrl, P } from '../router';
import { updateT } from '../store';

export function D4Pagamento({ s, pairId }: { s: AppState; pairId: string }) {
  const t = s.tournament;
  const p = S.pairById(s, pairId);
  if (!t || !p)
    return (
      <div className="m-page empty">
        Inscrição não encontrada.{' '}
        <button className="btn btn-sm" onClick={() => navigate(P.pub(s.tid))}>
          Voltar
        </button>
      </div>
    );
  const cat = S.catById(s, p.categoryId);
  const paid = S.isConfirmed(p);
  const pixCode = `00020126580014BR.GOV.BCB.PIX0136${t.pixKey}5204000053039865406${t.fee.toFixed(2)}5802BR5925${t.receiver.slice(0, 25)}6008CURITIBA62070503***6304DEMO`;

  return (
    <div className="m-page stack">
      <button className="btn btn-sm btn-ghost" onClick={() => navigate(P.pub(s.tid))} style={{ paddingLeft: 0 }}>
        ← {t.name}
      </button>
      <div className="card">
        <div className="crumb">Pagamento da inscrição</div>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="bold">{cat?.name}</div>
            <div className="small">{S.pairFull(p)}</div>
          </div>
          <div className="display num" style={{ fontSize: 28, fontWeight: 800 }}>
            {fmtMoney(t.fee)}
          </div>
        </div>
        <div className="tiny muted">por dupla · pagamento único</div>
      </div>

      {p.status === 'cancelado' ? (
        <div className="banner danger">Esta inscrição foi cancelada pelo organizador.</div>
      ) : !paid ? (
        <>
          <div className="card stack center">
            <div className="row" style={{ justifyContent: 'center' }}>
              <span className="chip st-pendente">⏳ Aguardando pagamento</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <FakeQR seed={p.id} />
            </div>
            <div className="tiny muted">QR Code de exemplo (estático) — o Pix real vem depois do demo.</div>
            <button className="btn btn-dark btn-block" onClick={() => copyText(pixCode, 'Código Pix copiado (exemplo)')}>
              📋 Copiar código Pix (copia e cola)
            </button>
            <div className="small">
              Recebedor: <b>{t.receiver}</b>
              <br />
              Chave Pix: <span className="kbd" style={{ letterSpacing: 0 }}>{t.pixKey}</span>
            </div>
          </div>
          <div className="dashed-box stack">
            <div className="small bold">🧪 Simulação do demo</div>
            <div className="tiny muted">No produto real a confirmação é automática ou feita pelo organizador. Aqui, o botão abaixo simula o pagamento.</div>
            <button
              className="btn btn-green btn-lg btn-block"
              onClick={() => {
                updateT(s.tid, (d) => S.setPairStatus(d, p.id, 'pago', 'pix'));
                toast('Pagamento confirmado!');
              }}
            >
              Já paguei (simular)
            </button>
          </div>
          <p className="tiny muted center">Se sair sem pagar, a inscrição fica "Pendente" e o organizador vê na lista.</p>
        </>
      ) : (
        <div className="card stack" style={{ borderColor: '#6ee7b7', background: '#ecfdf5' }}>
          <div className="row" style={{ justifyContent: 'center' }}>
            <span className="chip st-pago" style={{ fontSize: 14 }}>
              ✓ {p.status === 'isento' ? 'Inscrição isenta' : 'Pagamento confirmado'}
            </span>
          </div>
          <div className="center bold" style={{ fontSize: 18 }}>
            Dupla confirmada!
          </div>
          <div className="small center">Seus horários aparecem aqui quando as chaves forem geradas.</div>
          {p.athletes.map((a) => {
            const url = publicUrl(P.mj(s.tid) + a.code);
            return (
              <div key={a.id} className="card tight" style={{ background: '#fff' }}>
                <div className="row between">
                  <b className="small">{a.name}</b>
                  <span className="kbd">{a.code}</span>
                </div>
                <div className="tiny muted" style={{ margin: '2px 0 8px' }}>
                  Link pessoal "Meus jogos"
                </div>
                <div className="row">
                  <button className="btn btn-sm btn-teal grow" onClick={() => navigate(P.mj(s.tid) + a.code)}>
                    Abrir Meus jogos
                  </button>
                  <button className="btn btn-sm" onClick={() => copyText(url, 'Link copiado!')}>
                    Copiar
                  </button>
                </div>
              </div>
            );
          })}
          <button
            className="btn btn-green btn-block"
            onClick={() =>
              toast(`Simulação: abriria o WhatsApp com "Meus jogos na ${t.name}: ${publicUrl(P.mj(s.tid) + p.athletes[0].code)}"`)
            }
          >
            Compartilhar no WhatsApp
          </button>
        </div>
      )}
    </div>
  );
}
