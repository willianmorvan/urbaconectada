# Assistente Urba: como o Claude alimenta a base (caminho de volta)

Pedido do Felipe (07/12/2026): *"Se aparecer uma que não sabe vamos registrar para que o Claude receba, e aí ele passa a alimentar o assistente cada vez mais. Inclusive é importante também a assistente coletar dados de quem estiver usando, fazendo perguntas para quem estiver usando e gravando pro Claude gravar todos os comportamentos e conhecimentos possíveis."*

## O ciclo
1. **A pessoa usa a assistente.** Ela anota tudo em `Banco de dados\_Comum\Assistente\Registros\AAAA-MM\`, um arquivo por registro:
   - os pedidos;
   - o que não soube;
   - os 👍/👎;
   - o que a pessoa ensinou.
   O formato está no `LEIA-ME.md` dessa pasta.
2. **Uma conversa do Claude lê os registros, revisa e acrescenta na base** (`Planejamento e Controle\js\assistente-conhecimento.js`).
3. **A assistente passa a responder melhor.** O que as pessoas ensinam só entra **depois** dessa revisão.

## Passo a passo para a conversa do Claude
1. Leia o `CLAUDE.md` do projeto e o topo do AVISOS.
2. Leia todos os `.json` de `Banco de dados\_Comum\Assistente\Registros\` (todas as pastas de mês).
3. Separe os registros em quatro grupos:
   - **`nao_soube` e `avaliacao` com `nota: "ruim"`:** perguntas sem resposta boa. Junte as parecidas e veja quantas vezes cada uma apareceu.
   - **`ensinou`, `sinonimo` e `comentario`:** o que as pessoas explicaram. **Confira antes de usar**: nos manuais oficiais (pasta `Manuais de trabalho - Planejamento e Controle\0 - Manuais 2026\7. PUBLICADO`), na skill engenheiro-civil e nas regras do Felipe. Se não der para confirmar, não use; anote como pendência.
   - **`pedido` com `entendeu: "naoEntendi"`, ou que abriu a tela errada:** faltou sinônimo ou o pedido foi entendido errado.
   - **`pedido` comuns:** mostram o que mais se usa. Servem para melhorar as sugestões por tela.
   - **`clique` (desde 09/12/2026):** o botão que a pessoa escolheu. Leia junto com o registro anterior, no mesmo minuto: mostra como a conversa continuou. Exemplo: "Quando acaba a obra do Botanique?" seguido de um `clique` em "Esmeraldas" quer dizer que a pessoa escolheu outra obra, e não que a assistente trocou a obra.
4. Faça backup do `assistente-conhecimento.js` em `_backup\<data>_antes_alimentar_assistente\`.
5. Acrescente na base:
   - **Resposta nova:** um item em `respostas` com `id`, `chaves` (palavras sem acento), `titulo`, `texto` (frases curtas, sem sigla sem explicar, sempre "Planejamento e Controle") e `fonte` (de onde veio: manual e seção, ou "ensinado por <nome> em <data>, conferido em <fonte>"). Use `abrir` se houver uma tela ligada ao assunto.
   - **Sinônimo de tela:** acrescente em `sinonimos` do destino certo.
   - **Sigla ou outro nome de obra:** acrescente em `obras`. Os outros nomes vão em `obrasOutrosNomes`. Confira com a lista única de obras (Governança) e com a skill de-para-obras.
   - **Sugestões:** ajuste `sugestoes` da tela, conforme o que mais pedem lá.
   - Suba a `versao` da base (ex.: `R02 · 14/12/2026`).
6. Mova os registros usados de `Registros\AAAA-MM\` para `Revisados\AAAA-MM\`. Não apague nada.
7. Teste: as perguntas que antes não tinham resposta agora respondem certo? Use `UCAssistente.entender("…")` numa página de teste.
8. Registre na Gestão do Projeto (regra 10 do `CLAUDE.md`): um item `h…` com `etapa: "Ajuste"`, no módulo Plataforma › Tela inicial e centrais. Se mudou o que aparece na tela, ajuste o roteiro da tarefa da assistente.
9. Faça o commit e diga ao Felipe:
   - o que entrou;
   - o que ficou de fora e por quê;
   - as perguntas que só ele pode responder.

## Pedidos "como fazer" → passo a passo na tela (ensinos)
Quando a assistente não acha passo a passo para um "como faço…", ela grava um registro `como_fazer`. Para cada um:
1. Descubra a tela certa e leia o **código** dela, para achar os seletores (`#id` ou `[data-…]`, conferindo que apontam para um lugar só). Siga as regras de `01 - Leia primeiro (avisos, pendências e regras)\Roteiro de teste - o desenvolvimento escreve.md`, seções 4 e 5.
2. Escreva o ensino em `ensinos`, no `assistente-conhecimento.js`:
   ```js
   { id: "e_<curto>", titulo: "Como …", como: "o que a pessoa vai ver, em 1 ou 2 frases",
     chaves: ["palavras do pedido, sem acento"], caminho: "Planejamento e Controle/modulos/…/index.html", tela: "<id do destino>",
     passos: [ { tipo: "clique"|"ver"|"texto", sel: "…", alvo: "…", dica: "…", opcional: true } ] }
   ```
3. Os passos usam o **mesmo formato do roteiro do 🧪**.
   - Passo que grava (salvar, gravar, apagar…) pode entrar: o guia só mostra e bloqueia o clique. Marque com `grava: true` quando a palavra não deixar claro.
   - **Não** escreva ensino que precise gravar de verdade para continuar.
4. A assistente também usa sozinha os roteiros do 🧪 das tarefas do backlog (`tarefa`, `como_testar`, `link`, `passos_teste`). Não precisa copiar esses roteiros para `ensinos`.

**Regras**
- Não colocar na base:
  - dado pessoal;
  - valor de obra;
  - nada que não tenha fonte.
- O que alguém ensinou e não deu para confirmar fica numa lista "a confirmar com o Felipe", e não na base.
- A base é **dado**. Não mudar o `assistente.js` nesse trabalho, a não ser que o Felipe peça.

## Proposta de tarefa agendada (não criada; precisa do OK do Felipe)
- **Nome:** `alimentar-assistente`.
- **Quando:** uma vez por semana, às segundas às 8h (sugestão).
- **O que faz:** os passos 1 a 9 acima.
  - Grava só respostas, sinônimos e siglas com fonte confirmada.
  - No fim, deixa um resumo para o Felipe com o que entrou e as dúvidas.
- **Não publica nada.**
  - Enquanto a assistente estiver só na cópia de teste, a base muda só para quem abre a cópia.
  - Depois da publicação, mudar a base põe a resposta no ar para todos (é como editar a página oficial).
  - Então, depois de publicada, a tarefa deve **preparar** a mudança numa cópia (`assistente-conhecimento-teste.js`), e a conversa "Publicações" troca, com o OK do Felipe.
