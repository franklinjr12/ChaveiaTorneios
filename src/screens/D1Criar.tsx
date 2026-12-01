import { useEffect, useState } from 'react';
import { copyText, Modal, Seg, Stepper, Switch, toast } from '../components/ui';
import { uid } from '../logic/seed';
import * as S from '../logic/state';
import { fmtDateLong, fmtMoney } from '../logic/time';
import type { AppState, Category, SetFormat, Tournament } from '../logic/types';
import { navigate, publicUrl, P } from '../router';
import { update, updateT } from '../store';
import { formatLabel } from '../logic/scoring';

const GENDERS: { v: Category['gender']; l: string }[] = [
  { v: 'M', l: 'Masculino' },
  { v: 'F', l: 'Feminino' },
  { v: 'X', l: 'Misto' },
];
const LEVELS = ['Open/A', 'A', 'B', 'C', 'D', 'Iniciante', 'Intermediário', 'Avançado', 'Master 40+', 'Sub-18', 'Sub-21'];
const JUST_PUBLISHED = 'chaveia:just-published';
const POINT_PRESETS = [12, 15, 18, 21];
const THIRD_PRESETS = [11, 15, 21];

/** Campo numérico livre: aceita qualquer inteiro (min–max); valores inválidos não são aplicados. */
function NumInput({ value, onChange, min = 1, max = 99, disabled, label, id }: { value: number; onChange: (v: number) => void; min?: number; max?: number; disabled?: boolean; label: string; id?: string }) {
  const [txt, setTxt] = useState(String(value));
  useEffect(() => setTxt(String(value)), [value]);
  return (
    <input
      id={id}
      className="input num-in"
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      step={1}
      aria-label={label}
      disabled={disabled}
      value={txt}
      onChange={(e) => {
        setTxt(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value !== '' && Number.isInteger(n) && n >= min && n <= max) onChange(n);
      }}
      onBlur={() => setTxt(String(value))}
    />
  );
}

const catName = (g: Category['gender'], level: string) => `${GENDERS.find((x) => x.v === g)!.l} ${level}`;
const shortOf = (name: string) => name.replace(/^Masculino/, 'Masc').replace(/^Feminino/, 'Fem');

export function D1Criar({ s }: { s: AppState }) {
  const existing = s.tournament;
  const [t, setT] = useState<Tournament>(() => structuredClone(existing ?? S.newTournamentPreset()));
  const [done, setDone] = useState<string | null>(null); // id do torneio recém-publicado
  const [err, setErr] = useState<string | null>(null);
  const ro = !!existing && S.isReadOnly(s);
  const locked = s.bracketsPublished || ro;
  const set = <K extends keyof Tournament>(k: K, v: Tournament[K]) => setT((x) => ({ ...x, [k]: v }));
  const setF = (patch: Partial<Tournament['format']>) => setT((x) => ({ ...x, format: { ...x.format, ...patch } }));
  const setCat = (i: number, patch: Partial<Category>) =>
    setT((x) => ({ ...x, categories: x.categories.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
  const pairsIn = (id: string) => S.activePairs(s, id).length;

  const capacity = t.categories.reduce((a, c) => a + c.maxPairs, 0);

  const submit = (publish: boolean) => {
    if (!t.name.trim()) return setErr('Informe o nome do evento.');
    if (!t.categories.length) return setErr('Adicione ao menos uma categoria.');
    if (t.categories.some((c) => !c.level.trim() || !c.name.trim())) return setErr('Informe nome e nível de todas as categorias.');
    if (t.startTime >= t.endTime) return setErr('O horário de término precisa ser depois do início.');
    setErr(null);
    const clean: Tournament = {
      ...t,
      categories: t.categories.map((c) => ({ ...c, name: c.name.trim(), level: c.level.trim(), short: shortOf(c.name.trim()) })),
    };
    if (existing) {
      const wasDraft = !s.published;
      updateT(s.tid, (d) => {
        S.updateTournament(d, clean);
        if (publish) d.published = true;
      });
      if (wasDraft && publish) setDone(s.tid);
      else toast(publish || s.published ? 'Alterações salvas' : 'Rascunho salvo');
      return;
    }
    let id = '';
    update((r) => {
      id = S.addTournament(r, clean, publish);
    });
    if (publish) sessionStorage.setItem(JUST_PUBLISHED, id);
    else toast('Rascunho salvo');
    navigate(P.org(id) + 'torneio');
  };
  // modal "Torneio publicado!" logo após criar (a tela é remontada na rota do novo torneio)
  useEffect(() => {
    if (existing && sessionStorage.getItem(JUST_PUBLISHED) === s.tid) {
      sessionStorage.removeItem(JUST_PUBLISHED);
      setDone(s.tid);
    }
  }, [s.tid]); // eslint-disable-line react-hooks/exhaustive-deps
  const link = publicUrl(P.pub(s.tid));

  const scoring = (label: string, f: SetFormat, onChange: (f: SetFormat) => void) => (
    <div className="field">
      <span className="lbl">{label}</span>
      <div className="row wrap">
        <Seg
          value={f.sets}
          disabled={locked}
          options={[
            { v: 1, l: '1 set' },
            { v: 3, l: 'Melhor de 3' },
          ]}
          onChange={(v) => onChange({ sets: v, points: v === 1 ? [f.points[0]] : [f.points[0], f.points[0], 15] })}
        />
        <div className="combo">
          <Seg
            value={f.points[0]}
            disabled={locked}
            options={POINT_PRESETS.map((p) => ({ v: p, l: `${p} pts` }))}
            onChange={(v) => onChange({ ...f, points: f.sets === 1 ? [v] : [v, v, f.points[2] ?? 15] })}
          />
          <label className="row small">
            ou
            <NumInput
              label={`${label}: pontos por set`}
              value={f.points[0]}
              disabled={locked}
              onChange={(v) => onChange({ ...f, points: f.sets === 1 ? [v] : [v, v, f.points[2] ?? 15] })}
            />
            pts
          </label>
        </div>
        {f.sets === 3 && (
          <div className="combo small">
            <span>3º set até</span>
            {THIRD_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                className={`btn btn-xs ${f.points[2] === p ? 'btn-dark' : ''}`}
                disabled={locked}
                onClick={() => onChange({ ...f, points: [f.points[0], f.points[1], p] })}
              >
                {p}
              </button>
            ))}
            <NumInput label={`${label}: pontos do 3º set`} value={f.points[2] ?? 15} disabled={locked} onChange={(v) => onChange({ ...f, points: [f.points[0], f.points[1], v] })} />
          </div>
        )}
      </div>
      <span className="hint">{formatLabel(f)} · vence com 2 pontos de vantagem</span>
    </div>
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="crumb">Organizador › D1</div>
          <h1>{existing ? 'Configurações do torneio' : 'Criar novo torneio'}</h1>
          <div className="small muted">
            {existing ? t.name : 'Preset de vôlei de praia (duplas) já preenchido — ajuste e publique (ou salve como rascunho).'}
          </div>
        </div>
        {existing && s.published && (
          <div className="linkbox" style={{ maxWidth: 420 }}>
            <code>{link}</code>
            <button className="btn btn-sm" onClick={() => copyText(link, 'Link copiado!')}>
              Copiar link
            </button>
          </div>
        )}
      </div>
      {ro ? (
        <div className="banner info" style={{ marginBottom: 16 }}>Torneio finalizado: configurações somente leitura.</div>
      ) : (
        locked && <div className="banner warn" style={{ marginBottom: 16 }}>Chaves publicadas: formato, categorias e quadras ficam bloqueados.</div>
      )}
      {existing && !s.published && <div className="banner info" style={{ marginBottom: 16 }}>Rascunho: a página pública e as inscrições só abrem depois de publicar.</div>}
      <fieldset disabled={ro} className="plain-fieldset">

      <div className="form-layout">
        <div className="stack-lg">
          <section className="card stack">
            <h3 className="section-title">Dados do evento</h3>
            <div className="field">
              <label htmlFor="nm">Nome do evento</label>
              <input id="nm" className="input" value={t.name} onChange={(e) => set('name', e.target.value)} />
            </div>
            <div className="grid2">
              <div className="field">
                <label htmlFor="dt">Data</label>
                <input id="dt" type="date" className="input" value={t.date} disabled={locked} onChange={(e) => set('date', e.target.value)} />
                <span className="hint">{fmtDateLong(t.date)}</span>
              </div>
              <div className="field">
                <span className="lbl">Quadras</span>
                <Stepper value={t.courts} min={1} max={8} disabled={locked} onChange={(v) => set('courts', v)} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="vn">Local (endereço)</label>
              <input id="vn" className="input" value={t.venue} onChange={(e) => set('venue', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="mp">Link do mapa</label>
              <input id="mp" className="input" value={t.mapUrl} onChange={(e) => set('mapUrl', e.target.value)} />
            </div>
            <div className="grid3">
              <div className="field">
                <label htmlFor="st">Início</label>
                <input id="st" type="time" className="input" value={t.startTime} disabled={locked} onChange={(e) => set('startTime', e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="en">Término</label>
                <input id="en" type="time" className="input" value={t.endTime} disabled={locked} onChange={(e) => set('endTime', e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="du">Duração estimada (min)</label>
                <input id="du" type="number" min={10} max={90} className="input" value={t.matchDuration} disabled={locked} onChange={(e) => set('matchDuration', Math.max(10, +e.target.value || 25))} />
              </div>
            </div>
          </section>

          <section className="card stack">
            <div className="row between">
              <h3 className="section-title">Categorias</h3>
              <button
                className="btn btn-sm"
                disabled={locked}
                onClick={() =>
                  setT((x) => ({
                    ...x,
                    categories: [...x.categories, { id: uid('cat'), name: catName('F', 'C'), short: 'Fem C', gender: 'F', level: 'C', maxPairs: 8 }],
                  }))
                }
              >
                + Adicionar categoria
              </button>
            </div>
            {t.categories.map((c, i) => (
              <div className="catcard" key={c.id}>
                <div className="field">
                  <label htmlFor={`cn-${c.id}`}>Nome</label>
                  <input id={`cn-${c.id}`} className="input" value={c.name} disabled={locked} onChange={(e) => setCat(i, { name: e.target.value })} />
                </div>
                <div className="field">
                  <span className="lbl">Gênero / nível</span>
                  <div className="row">
                    <select className="input" value={c.gender} disabled={locked} aria-label="Gênero" onChange={(e) => setCat(i, { gender: e.target.value as Category['gender'], name: catName(e.target.value as Category['gender'], c.level) })}>
                      {GENDERS.map((g) => (
                        <option key={g.v} value={g.v}>
                          {g.l}
                        </option>
                      ))}
                    </select>
                    <input
                      className="input"
                      list="levels-list"
                      value={c.level}
                      disabled={locked}
                      aria-label="Nível"
                      placeholder="Ex.: B, Iniciante, Sub-18…"
                      onChange={(e) => setCat(i, { level: e.target.value, name: catName(c.gender, e.target.value.trim()) })}
                    />
                  </div>
                </div>
                <div className="field">
                  <span className="lbl">Máx. duplas</span>
                  <Stepper value={c.maxPairs} min={Math.max(2, pairsIn(c.id))} max={32} disabled={locked} onChange={(v) => setCat(i, { maxPairs: v })} />
                </div>
                <button
                  className="btn btn-sm btn-ghost"
                  disabled={locked || pairsIn(c.id) > 0}
                  title={pairsIn(c.id) ? 'Categoria com inscrições' : 'Remover'}
                  onClick={() => setT((x) => ({ ...x, categories: x.categories.filter((_, j) => j !== i) }))}
                  aria-label={`Remover ${c.name}`}
                >
                  🗑
                </button>
              </div>
            ))}
            <datalist id="levels-list">
              {LEVELS.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
            <span className="hint">Nível: escolha uma sugestão ou digite qualquer texto (ex.: "Amador 30+"). Misto é opcional: no exemplo, um atleta joga Masculino B e Misto (mostra o caso de duas categorias).</span>
          </section>

          <section className="card stack">
            <h3 className="section-title">Formato de disputa</h3>
            <div className="row wrap" style={{ gap: 16 }}>
              <div className="field">
                <span className="lbl">Grupos</span>
                <Seg value={t.format.groupSize} disabled={locked} options={[{ v: 3, l: 'Grupos de 3' }, { v: 4, l: 'Grupos de 4' }]} onChange={(v) => setF({ groupSize: v })} />
              </div>
              <div className="field">
                <span className="lbl">Classificação</span>
                <Seg value={t.format.advance} disabled={locked} options={[{ v: 1, l: 'Top 1 avança' }, { v: 2, l: 'Top 2 avançam' }]} onChange={(v) => setF({ advance: v })} />
              </div>
            </div>
            {scoring('Pontuação na fase de grupos', t.format.group, (f) => setF({ group: f }))}
            {scoring('Pontuação no mata-mata (semis e finais)', t.format.knockout, (f) => setF({ knockout: f }))}
            <Switch checked={t.format.thirdPlace} disabled={locked} onChange={(v) => setF({ thirdPlace: v })} label="Disputa de 3º lugar" />
            <div className="hint">Desempate nos grupos: vitórias → average de pontos → confronto direto.</div>
          </section>

          <section className="card stack">
            <h3 className="section-title">Inscrição e Pix</h3>
            <div className="grid2">
              <div className="field">
                <label htmlFor="fee">Valor por dupla (R$)</label>
                <input id="fee" type="number" min={0} step={10} className="input" value={t.fee} onChange={(e) => set('fee', Math.max(0, +e.target.value || 0))} />
              </div>
              <div className="field">
                <label htmlFor="dl">Prazo de inscrição</label>
                <input id="dl" type="date" className="input" value={t.deadline} onChange={(e) => set('deadline', e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="pix">Chave Pix do organizador (simulada)</label>
                <input id="pix" className="input" value={t.pixKey} onChange={(e) => set('pixKey', e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="rc">Recebedor</label>
                <input id="rc" className="input" value={t.receiver} onChange={(e) => set('receiver', e.target.value)} />
              </div>
            </div>
          </section>

          <section className="card stack">
            <h3 className="section-title">Regras do dia</h3>
            <div className="grid3">
              <div className="field">
                <label htmlFor="rest">Descanso mínimo da dupla (min)</label>
                <input id="rest" type="number" min={0} className="input" value={t.minRest} disabled={locked} onChange={(e) => set('minRest', Math.max(0, +e.target.value || 0))} />
              </div>
              <div className="field">
                <label htmlFor="buf">Intervalo p/ atleta em 2 categorias (min)</label>
                <input id="buf" type="number" min={0} className="input" value={t.multiCatBuffer} disabled={locked} onChange={(e) => set('multiCatBuffer', Math.max(0, +e.target.value || 0))} />
              </div>
              <div className="field">
                <label htmlFor="wo">W.O. após (min)</label>
                <input id="wo" type="number" min={1} className="input" value={t.woMinutes} onChange={(e) => set('woMinutes', Math.max(1, +e.target.value || 15))} />
              </div>
            </div>
            <Switch checked={t.refereeDuty} disabled={locked} onChange={(v) => set('refereeDuty', v)} label="Atletas apitam jogos do grupo (escala automática)" />
          </section>
        </div>

        <aside className="aside">
          <div className="card stack">
            <h3 className="section-title">Resumo</h3>
            <div className="row between">
              <span className="muted">Inscrição</span>
              <b className="num">{fmtMoney(t.fee)} / dupla</b>
            </div>
            <div className="row between">
              <span className="muted">Vagas</span>
              <b className="num">{capacity} duplas</b>
            </div>
            <div className="row between">
              <span className="muted">Arrecadação máxima</span>
              <b className="num">{fmtMoney(capacity * t.fee)}</b>
            </div>
            <div className="row between">
              <span className="muted">Quadras</span>
              <b className="num">
                {t.courts} · {t.startTime}–{t.endTime}
              </b>
            </div>
            <hr className="sep" style={{ margin: '4px 0' }} />
            <div className="small">
              <div className="lbl">Chave Pix</div>
              <div className="ellipsis">{t.pixKey}</div>
              <div className="muted tiny">{t.receiver}</div>
            </div>
            <div className="banner info small">Taxa da plataforma: R$ 5 por dupla confirmada (piloto: grátis).</div>
          </div>
        </aside>
      </div>
      </fieldset>

      {!ro && (
        <div className="sticky-foot">
          {err && <span className="errmsg">{err}</span>}
          {!existing && (
            <button className="btn" onClick={() => navigate('/org')}>
              Cancelar
            </button>
          )}
          {existing && s.published && (
            <button className="btn" onClick={() => navigate(P.org(s.tid) + 'inscricoes')}>
              Ir para inscrições
            </button>
          )}
          {(!existing || !s.published) && (
            <button className="btn" onClick={() => submit(false)}>
              Salvar rascunho
            </button>
          )}
          <button className="btn btn-primary btn-lg" onClick={() => submit(true)}>
            {existing && s.published ? 'Salvar alterações' : 'Publicar torneio'}
          </button>
        </div>
      )}

      {done && (
        <Modal
          title="Torneio publicado! 🎉"
          onClose={() => setDone(null)}
          actions={
            <>
              <button className="btn" onClick={() => navigate(P.pub(s.tid))}>
                Ver página pública
              </button>
              <button className="btn btn-primary" onClick={() => navigate(P.org(s.tid) + 'inscricoes')}>
                Ir para inscrições
              </button>
            </>
          }
        >
          <p className="small">A página pública com as inscrições já está no ar. Compartilhe o link com os atletas:</p>
          <div className="linkbox">
            <code>{link}</code>
            <button className="btn btn-sm btn-primary" onClick={() => copyText(link, 'Link copiado!')}>
              Copiar link
            </button>
          </div>
          <p className="tiny muted" style={{ marginTop: 10 }}>
            Dica do demo: abra o link numa segunda aba (perfil Atleta) e use ⚙ Demo → "Preencher inscrições" para carregar as duplas de exemplo.
          </p>
        </Modal>
      )}
    </div>
  );
}
