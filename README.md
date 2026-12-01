# ChaveiaTorneios — demo

Demo **somente frontend** de uma plataforma para organizar torneios amadores de **vôlei de praia em duplas**: criação do torneio, inscrições com Pix simulado, controle de pagamentos, geração automática de grupos/chaves e agenda por quadra, gestão do dia do evento, placar na quadra, "Meus jogos" para cada atleta e modo TV para a arena.

**Demo ao vivo:** https://franklinjr12.github.io/ChaveiaTorneios/

> Tudo roda no navegador: não há backend, login nem pagamento real. Os dados ficam no `localStorage`, com um **relógio simulado**. Abas abertas no mesmo navegador ficam sincronizadas (BroadcastChannel, com o evento `storage` como alternativa). Assim dá para mostrar Organizador, Atleta e TV lado a lado.

## O que tem no demo

| Tela | Perfil | O que faz |
|---|---|---|
| D1 Torneios | Organizador | Página inicial do organizador: todos os torneios criados (nome, data, local, status — Rascunho / Inscrições abertas / Chaves publicadas / Em andamento / Finalizado — e nº de duplas). Já vem com 2 torneios passados (finalizados, resultados e pódio somente leitura) e a Copa Areia Curitiba com inscrições abertas |
| D1 Criar / configurar torneio | Organizador | "Criar novo torneio": preset de vôlei de praia pré-preenchido (3 quadras, 08:00–18:00, 25 min por jogo), categorias com nível livre (sugestões + texto digitado), pontos por set livres (atalhos 12/15/18/21 + qualquer número), inscrição e Pix. Publicar ou salvar como rascunho |
| D2 Página do torneio | Atleta | Vagas por categoria, "Inscrever dupla", duplas confirmadas |
| D3 Inscrição | Atleta | Dados dos dois atletas, validações, autorização do responsável (menor de 18) e consentimento LGPD |
| D4 Pagamento (Pix) | Atleta | QR estático de exemplo, "Copiar código Pix", **"Já paguei (simular)"** e link pessoal "Meus jogos" |
| D5 Inscrições e pagamentos | Organizador | Indicadores, total arrecadado, a receber, taxa da plataforma, marcar como pago / isentar / cancelar, substituição de atleta. Atualiza ao vivo |
| D6 Gerar chaves | Organizador | Sorteio em grupos, trocar duplas, sortear novamente e prévia da agenda Horário × Quadra (descanso mínimo e atleta em duas categorias) |
| D7 Página do evento | Atleta | Abas Ao vivo, Jogos, Grupos e Chaves, além de "Encontre seus jogos" (nome ou telefone) |
| D8 Meus jogos | Atleta | Cartão do próximo jogo: **QUADRA N**, horário estimado, adversário, estados (jogos antes de você → Você é o próximo → CHAMADO AGORA → Em jogo → resultado), atraso, arbitragem, posição no grupo e caminho na chave |
| D9 Dia do evento | Organizador | Quadro por quadra: Chamar, Abrir partida, Mover quadra, Trocar ordem, Check-in, W.O., atraso por quadra, classificação, chaves e pódio |
| D10 Partida | Organizador | +1 por dupla, Desfazer, fim de set automático (alvo + 2 de vantagem), melhor de 3, "Lançar só placar final", Finalizar, chamar a próxima dupla e "Corrigir placar" |
| D11 TV | TV | Carrossel com quadras ao vivo, próximas chamadas, tabelas, chaves e pódio, com tempo de rotação configurável |
| Resultados | Organizador | Torneios finalizados: pódio de cada categoria, classificação dos grupos e chave (somente leitura) |

**Tudo é por torneio.** As rotas levam o id do torneio: `#/org/t/<id>/inscricoes`, `#/org/t/<id>/chaves`, `#/org/t/<id>/dia`, `#/org/t/<id>/partida/<jogo>`, `#/t/<id>` (página pública), `#/meus-jogos/<id>/<código>` e `#/tv/<id>`. No organizador, uma linha "Torneios › nome do torneio" mostra o contexto e leva de volta à lista. O torneio aberto pelo organizador vira o **selecionado**: `#/t` e `#/tv` sem id mostram esse torneio, e os controles do ⚙ Demo agem sobre ele.

Barra superior: seletor **Organizador | Atleta | TV**, relógio simulado (▶ para deixá-lo correr), indicador de sincronização e a gaveta **⚙ Demo** com:

Os controles agem sobre o torneio selecionado (torneios finalizados ficam somente leitura):

1. Preencher inscrições (15 duplas, sendo 12 pagas e 3 pendentes, mais 4 duplas no Misto; Rafael Moreira joga Masculino B e Misto)
2. Ir para o dia do evento (08:00)
3. Avançar o relógio (+5 / +15 min)
4. Simular o próximo placar / finalizar a fase de grupos
5. Injetar atraso (+15 min numa quadra)
6. Resetar o demo (volta à lista inicial: 2 torneios passados + Copa Areia Curitiba)

No computador, as telas do atleta e o placar aparecem numa moldura de celular (390 × 844), com botão para ver em largura total.

## Roteiro do demo (~8 min)

1. **Organizador → Torneios:** mostrar a lista (dois torneios passados com resultados e pódio). Abrir a **Copa Areia Curitiba** (ou "Criar novo torneio" a partir do preset e **Publicar torneio**). Copiar o link. Em seguida, ⚙ Demo → *Preencher inscrições*.
2. **Segunda aba, em tamanho de celular** (perfil Atleta): na página do torneio, "Inscrever dupla" no Masculino B. Use "✨ Preencher exemplo" para agilizar.
3. Tela do Pix: **Já paguei (simular)**. Mostrar o link "Meus jogos".
4. **Aba do organizador (Inscrições):** a nova dupla aparece como Paga e o *Total arrecadado* sobe R$ 120 na hora. Marcar uma pendente como paga e mostrar a linha da taxa da plataforma.
5. **Gerar chaves:** aparecem os grupos e a agenda. Trocar duas duplas (⇄) e publicar.
6. **Aba do atleta:** a página virou a página do evento. "Encontre seus jogos" → **Meus jogos** mostra quadra, horário e quantos jogos faltam.
7. Abrir a **TV** numa terceira janela (⚙ Demo → TV, ou o botão "Abrir TV").
8. ⚙ Demo → *Ir para dia do evento*. No **Dia do evento**: Chamar, Abrir partida, marcar pontos e finalizar. A TV e o cartão do atleta se atualizam ("Você é o próximo", depois "CHAMADO AGORA").
9. ⚙ Demo → *Injetar atraso* na Quadra 2: o cartão do atleta daquela quadra mostra "atrasado ~15 min" e o novo horário.
10. ⚙ Demo → *Finalizar grupos*: a classificação é recalculada e a chave se preenche sozinha. Abrir uma semifinal e jogá-la em sets; a TV mostra os sets.
11. ⚙ Demo → *Simular próximo placar* até a final: mostrar o **pódio**. Fazer as perguntas ao treinador.

Dica: para o caso de duas categorias, busque "Rafael" em "Encontre seus jogos".

## Regras implementadas

- **Agenda:** alocação por horário e quadra, com descanso mínimo entre jogos da mesma dupla. Um atleta em duas categorias nunca joga em duas quadras ao mesmo tempo e tem um intervalo mínimo entre os jogos. O mata-mata só começa depois dos grupos, e a final vem depois da disputa de 3º lugar.
- **Classificação do grupo:** vitórias → average de pontos (pró ÷ contra) → confronto direto → pontos pró.
- **Chaveamento:** 1º A × 2º B, 1º B × 2º A, e assim por diante (com byes quando necessário), final e 3º lugar opcional.
- **Sets:** o set acaba ao atingir o alvo com 2 pontos de vantagem. Padrão do demo: grupos em 1 set de 18; mata-mata em melhor de 3 (21 / 21 / 15). O alvo pode ser qualquer número digitado (ex.: 25, ou 3º set até 9).
- **Estimativa (5.4):** início = agora + jogos à frente na quadra × duração média observada no dia (25 min no início). Nunca fica antes do horário previsto e é recalculada ao mover ou reordenar jogos e ao informar atraso.
- **Taxa da plataforma:** R$ 5 por dupla confirmada, mínimo de R$ 80, teto de R$ 600, grátis com até 12 duplas (piloto: grátis).

## Rodar localmente

Requisitos: Node.js 18 ou mais recente.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # testes unitários (vitest): agenda, classificação, sets, estimativa, chaveamento
npm run build    # gera a versão estática em docs/
```

## Publicação (GitHub Pages)

O GitHub Pages serve a branch `main`, pasta `/docs`. O build (`vite.config.ts`: `base: './'`, `outDir: 'docs'`) gera os arquivos estáticos e o `docs/.nojekyll`. As rotas usam hash (`#/...`), então não é preciso configurar redirecionamentos no servidor. Para publicar uma nova versão, rode `npm run build` e faça commit da pasta `docs/`.

## Estrutura

```
src/logic/     regras puras (scoring, standings, bracket, schedule, estimate, state) + testes
src/screens/   telas D1–D11 (D1Torneios = lista, Resultados = torneio finalizado)
src/components ui compartilhada (modais, tabelas, chave, pódio, QR de exemplo)
src/store.ts   estado em localStorage (vários torneios + relógio global) + sincronização entre abas
```

Todos os nomes, telefones e e-mails do demo são fictícios.
