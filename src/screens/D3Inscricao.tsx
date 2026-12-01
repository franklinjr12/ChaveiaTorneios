import { useState } from 'react';
import { catIndex } from '../components/ui';
import { normalizeName } from '../logic/schedule';
import { SAMPLE_REGISTRATION } from '../logic/seed';
import * as S from '../logic/state';
import { fmtMoney } from '../logic/time';
import type { AppState } from '../logic/types';
import { navigate, P } from '../router';
import { updateT } from '../store';

interface Form {
  name: string;
  age: string;
  phone: string;
  email: string;
}
const empty: Form = { name: '', age: '', phone: '', email: '' };

export function maskPhone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function validateAthlete(f: Form): Partial<Record<keyof Form, string>> {
  const e: Partial<Record<keyof Form, string>> = {};
  if (f.name.trim().split(/\s+/).length < 2) e.name = 'Informe nome e sobrenome.';
  const age = Number(f.age);
  if (!f.age.trim() || !Number.isInteger(age) || age < 8 || age > 99) e.age = 'Idade inválida (número).';
  const d = f.phone.replace(/\D/g, '');
  if (d.length < 10 || d.length > 11 || d[0] === '0') e.phone = 'Telefone com DDD, ex.: (41) 99999-9999.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'E-mail inválido.';
  return e;
}

export function D3Inscricao({ s, catId }: { s: AppState; catId: string }) {
  const t = s.tournament;
  const cat = t && S.catById(s, catId);
  const [forms, setForms] = useState<[Form, Form]>([{ ...empty }, { ...empty }]);
  const [guardian, setGuardian] = useState(false);
  const [consent, setConsent] = useState(false);
  const [tried, setTried] = useState(false);

  if (!t || !cat)
    return (
      <div className="m-page empty">
        Categoria não encontrada.{' '}
        <button className="btn btn-sm" onClick={() => navigate(P.pub(s.tid))}>
          Voltar
        </button>
      </div>
    );
  const regState = S.registrationState(s, cat);

  const errs = forms.map(validateAthlete);
  // mesma pessoa duas vezes na mesma categoria
  const existing = S.activePairs(s, cat.id).flatMap((p) => p.athletes);
  forms.forEach((f, i) => {
    const d = f.phone.replace(/\D/g, '');
    const n = normalizeName(f.name);
    if (!f.name.trim()) return;
    if (existing.some((a) => (d.length >= 10 && a.phone === d) || normalizeName(a.name) === n))
      errs[i].name = `Este atleta já está inscrito em ${cat.name}. (Pode se inscrever em outra categoria.)`;
  });
  if (forms[0].name.trim() && normalizeName(forms[0].name) === normalizeName(forms[1].name)) errs[1].name = 'Atleta 2 deve ser diferente do Atleta 1.';
  else if (forms[0].phone && forms[0].phone.replace(/\D/g, '') === forms[1].phone.replace(/\D/g, '')) errs[1].phone = 'Telefone igual ao do Atleta 1.';

  const minor = forms.some((f) => f.age && Number(f.age) < 18);
  const ok = errs.every((e) => Object.keys(e).length === 0) && consent && (!minor || guardian);

  const setField = (i: number, k: keyof Form, v: string) =>
    setForms((fs) => {
      const n = [...fs] as [Form, Form];
      n[i] = { ...n[i], [k]: k === 'phone' ? maskPhone(v) : v };
      return n;
    });

  const submit = () => {
    setTried(true);
    if (!ok || regState !== 'aberta') return;
    let id = '';
    updateT(s.tid, (d) => {
      const p = S.registerPair(
        d,
        cat.id,
        ...(forms.map((f) => ({
          name: f.name,
          age: Number(f.age),
          phone: f.phone,
          email: f.email,
          guardianConsent: Number(f.age) < 18 ? guardian : undefined,
        })) as [S.AthleteInput, S.AthleteInput]),
      );
      id = p.id;
    });
    navigate(P.pub(s.tid) + '/pagamento/' + id);
  };

  return (
    <div className="m-page stack">
      <button className="btn btn-sm btn-ghost" onClick={() => navigate(P.pub(s.tid))} style={{ paddingLeft: 0 }}>
        ← {t.name}
      </button>
      <div>
        <div className="crumb">Inscrição da dupla</div>
        <div className="row between">
          <h1 className="display" style={{ fontSize: 28 }}>
            <span className={`catdot cat-${catIndex(s, cat.id)}`} /> {cat.name}
          </h1>
          <span className="chip st-info">🔒 Categoria</span>
        </div>
        <div className="small muted">
          {fmtMoney(t.fee)} por dupla · {S.activePairs(s, cat.id).length} de {cat.maxPairs} vagas
        </div>
      </div>
      {regState !== 'aberta' && <div className="banner danger">{regState === 'esgotada' ? 'Vagas esgotadas nesta categoria.' : 'Inscrições encerradas.'}</div>}
      <button
        type="button"
        className="btn btn-sm"
        style={{ alignSelf: 'flex-start', borderStyle: 'dashed' }}
        onClick={() => {
          const base = SAMPLE_REGISTRATION.map((x) => ({ ...x }));
          // evita duplicidade se o exemplo já foi usado
          const used = existing.some((a) => normalizeName(a.name) === normalizeName(base[0].name));
          if (used) {
            base[0] = { name: 'Matheus Zanardi', age: '25', phone: '(41) 99876-5411', email: 'matheus.zanardi@exemplo.com.br' };
            base[1] = { name: 'Henrique Bortolotto', age: '26', phone: '(41) 99876-5412', email: 'henrique.bortolotto@exemplo.com.br' };
          }
          setForms([base[0], base[1]]);
          setConsent(true);
        }}
      >
        ✨ Preencher exemplo (demo)
      </button>
      {forms.map((f, i) => (
        <div className="card stack" key={i}>
          <h3 className="section-title">Atleta {i + 1}</h3>
          {(
            [
              ['name', 'Nome completo', 'text', 'name'],
              ['age', 'Idade', 'number', 'off'],
              ['phone', 'Telefone (WhatsApp)', 'tel', 'tel'],
              ['email', 'E-mail', 'email', 'email'],
            ] as [keyof Form, string, string, string][]
          ).map(([k, l, type, ac]) => {
            const e = errs[i][k];
            const show = e && (tried || (k === 'name' && e.includes('já está')) || (f[k] && k !== 'name'));
            return (
              <div className="field" key={k}>
                <label htmlFor={`f${i}${k}`}>{l}</label>
                <input
                  id={`f${i}${k}`}
                  className={`input ${show ? 'err' : ''}`}
                  type={type}
                  inputMode={k === 'age' ? 'numeric' : k === 'phone' ? 'tel' : undefined}
                  autoComplete={ac}
                  placeholder={k === 'phone' ? '(41) 99999-9999' : undefined}
                  value={f[k]}
                  onChange={(ev) => setField(i, k, ev.target.value)}
                />
                {show && <span className="errmsg">{e}</span>}
              </div>
            );
          })}
        </div>
      ))}
      {minor && (
        <div className="banner warn">
          <label className="check">
            <input type="checkbox" checked={guardian} onChange={(e) => setGuardian(e.target.checked)} />
            <span>
              <b>Tenho autorização do responsável.</b> Atleta menor de 18 anos precisa do consentimento do responsável (LGPD).
            </span>
          </label>
        </div>
      )}
      <label className="check card tight">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span className="small">
          Autorizo o uso dos dados para a organização do torneio e a exibição pública dos nomes da dupla (listas, chaves e TV). Os dados podem ser excluídos a pedido. Vale para os dois atletas.
        </span>
      </label>
      {tried && !ok && <div className="errmsg">Confira os campos destacados{!consent ? ' e o consentimento' : ''}{minor && !guardian ? ' e a autorização do responsável' : ''}.</div>}
      <div className="sticky-cta">
        <button className="btn btn-primary btn-lg btn-block" onClick={submit} disabled={regState !== 'aberta'}>
          Continuar para pagamento
        </button>
      </div>
    </div>
  );
}
