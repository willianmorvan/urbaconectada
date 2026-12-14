# Assistente Urba: funções avançadas sugeridas (07/12/2026)

Pedido do Felipe: *"Quero ter uma assistente inteligente no futuro através de uma chave de API… eu já quero construir uma assistente nossa com tudo que a gente sabe… um botão flutuante, onde eu possa falar para ele abrir a apuração… e sugestões de funções avançadas… para parecer que tem IA por trás."*

**Situação:** a primeira versão (R04 do módulo "Tela inicial e centrais") existe só na **cópia de teste** `Planejamento e Controle\index-teste-assistente.html`. Nada publicado.

**Arquivos:**
- `Planejamento e Controle\js\assistente.js`: o código.
- `Planejamento e Controle\js\assistente-conhecimento.js`: os dados. Para ensinar algo novo, mexa só aqui: telas, respostas, siglas, sugestões.

---

## ⭐ Rumo decidido pelo Felipe (07/12/2026): uma assistente só, para a Produção Conectada inteira, que ajuda na OPERAÇÃO

Palavras do Felipe:
- *"a ideia desse assistente lá dentro não é fazer modificações no código da ferramenta, e sim, por exemplo, ajudar na apuração de custos, me ajudar nas reuniões de rateio, eu indo falando as obras que vão entrar no mês, pedindo quanto que tem nos centros de custos e ele conseguindo trazer, operações desse tipo."*
- *"Por isso qualquer pessoa pode fazer o pedido e ele responde, não tem problema e não é pra limitar."*
- *"não estamos mexendo nessas páginas, só dei exemplo, o assistente deve funcionar no Produção Conectada por um todo"*

O que isso quer dizer:
- **Uma assistente só, para a ferramenta toda:** todas as centrais e módulos (Planejamento e Controle, Produção, Pré-obra, Projetos Complementares, Meio Ambiente, Qualidade, SST, Gestão do Projeto…). Não fica presa a uma tela.
- **Não mexe no código** e **não muda as telas.** Rateio e Apuração foram só **exemplos** de uso; essas páginas não vão ser alteradas por causa da assistente.
- **Ela lê os dados da pasta da equipe**, os mesmos que as telas já usam, e responde com os números.
- **Qualquer pessoa pode pedir, e ela responde.** A assistente não limita pedidos nem respostas por login. Quem abre uma tela continua passando pelo login da própria tela, como sempre. *Feito na cópia de teste em 07/12.*
- Explicar termos e abrir telas continuam como apoio.

### Exemplos de uso (só para ilustrar: a ideia vale para os dados de qualquer central)

**Sem chave de API.** A assistente lê os arquivos da pasta da equipe, que é conectada uma vez na tela inicial.

| Exemplo de situação | Exemplo de frase | De onde viriam os dados |
|---|---|---|
| Reunião de rateio | "quanto tem no centro URBACP3091?" · "entram no mês a Santa Maria e o Solar das Acácias" · "qual o saldo do resquício do mês?" | `Banco de dados\Planejamento e Controle\Rateio Backoffice\` (`sap\`, `meses\`, `notas\`, `cadastro.json`) |
| Apuração de custos | "quanto falta apurar da STM?" · "quais obras faltam apurar em novembro?" | `Banco de dados\Planejamento e Controle\Apuração de Custos\Apuracoes\` (pendente = sem mês ou sem categoria) |
| Pré-obra | "quais obras têm pendência que impede o lançamento?" | `Banco de dados\Pré-obra\Painel da Pré-obra\` |
| Gestão do Projeto | "o que está esperando teste?" | `Banco de dados\Prédio das conversas\predio_backlog.json` |
| Qualquer central | "o que significa SDA?" · "qual o nome oficial da Smart Urba?" | lista única de obras (`Banco de dados\_Comum\`) |

Como fazer sem mexer nas telas (para quem for construir):
- A assistente usa a **conexão com a pasta da equipe que já existe** (`acesso-pastas.js`, feita uma vez na tela inicial).
- Ela lê os arquivos sozinha, de qualquer página.
- Para a resposta bater com a tela, segue as mesmas regras de conta da tela, descritas na documentação de cada módulo.
- Quando um módulo mudar o jeito de guardar os dados (ex.: o "banco leve" da Apuração), a leitura da assistente acompanha.
- Se for preciso gravar algo, ela só **mostra o que gravaria** e manda abrir a tela, onde a pessoa grava. Ela não grava sozinha.

**Só com a chave de API (IA de verdade):**

| Exemplo de situação | O que faz | Exemplo de frase |
|---|---|---|
| Reunião (qualquer área) | Entende a conversa solta e separa sozinha obra, centro e valor | "a Santa Maria entra, a Botanique não, e vê quanto ficou no 3091 e no 3092" |
| Reunião (qualquer área) | Faz a ata: o que entrou, os números e as decisões | "faz o resumo da reunião" |
| Dados de qualquer central | Compara meses e explica o que mudou | "por que novembro da STM ficou maior que outubro?" |
| Dados de qualquer central | Sugere e explica uma classificação | "em que categoria entra essa nota da Menotis?" |

---

## 🎓 Aprender com o uso e ensinar na tela (07/12/2026, feito na cópia de teste)

Palavras do Felipe:
- *"Se aparecer uma que não sabe vamos registrar para que o Claude receba, e aí ele passa a alimentar o assistente cada vez mais. Inclusive é importante também a assistente coletar dados de quem estiver usando, fazendo perguntas para quem estiver usando e gravando pro Claude gravar todos os comportamentos e conhecimentos possíveis."*
- *"quando alguém perguntar como fazer algo (você já vai ter o ensaio gravado devido o backlog, e se não tiver vai aprender a gravar sozinho usando o arquivo que o Claude lê do que a ferramenta não consegue responder) e aí sombreia e destaca o passo a passo certinho ensinando a pessoa."*

| Função | O que faz | Exemplo | Onde fica |
|---|---|---|---|
| Registro de tudo | Cada pedido, cada "não sei", cada 👍/👎 e o que a pessoa ensina viram um arquivo pequeno na pasta da equipe, com a tela, a data e quem perguntou (login, se houver). Sem pasta conectada, guarda no navegador e envia quando conectar. | qualquer conversa | `Banco de dados\_Comum\Assistente\Registros\AAAA-MM\` (formato no `LEIA-ME.md` da pasta) · código: `js\assistente-aprender.js` |
| Pergunta de volta | Quando não sabe: "Você sabe me explicar?" (botão "Vou explicar"). Depois de um 👎: "O que faltou?". Uma vez por conversa, numa pausa: "Na sua equipe, vocês chamam X por outro nome?" | "o que é ZYXW?" → Vou explicar | registros `ensinou`, `comentario`, `sinonimo` |
| Não usa sem revisão | O que a pessoa ensina **não** entra nas respostas. O Claude revisa e só então acrescenta na base. | — | `Assistente - como o Claude alimenta a base.md` |
| Aviso no painel | "💡 Suas perguntas e respostas ajudam a assistente a aprender". | rodapé do painel | código |
| Outros nomes da obra | A resposta da sigla cita os outros nomes, e eles também acham a obra. | "o que significa RM2?" → Botanique Cuiabá, também BOT, Moinho 2, Exclusive Cuiabá | `obrasOutrosNomes` na base |
| Ensinar na tela | "Como faço…", "me ensina…": procura o passo a passo nos **ensinos** da base e nos **roteiros do 🧪** do backlog e oferece "Quer que eu te mostre na tela?". Com o sim, a tela escurece e o guia acende cada lugar, igual ao 🧪, mas **sem "Funcionou / Deu problema" e sem gravar nada no backlog**. | "como entro no rateio?" | `js\assistente-ensinar.js` + `js\guia-teste-novo.js` (guia 3.5, modo ensinar) |
| Segurança do ensino | Passo que grava (salvar, gravar, apagar, exportar, publicar, enviar, confirmar, importar…) é só mostrado ("Só olhe: aqui você clicaria…") e **o clique nele é bloqueado**. Roteiro que mexe em arquivo de verdade (regrava, cria e apaga, pasta pública, BaseDashboard…) **não é oferecido**. | roteiro do Dashboard: fica de fora | guia 3.5 |
| Sem passo a passo | Diz que ainda não sabe mostrar e grava o pedido como `como_fazer`. O Claude escreve o passo a passo e põe em `ensinos` na base. | "como faço para importar a extração do SAP?" | registros `como_fazer` → `ensinos` |

Limite da cópia de teste:
- O ensino só aparece na tela em que a pessoa está. Hoje é só a cópia da Central, porque as telas oficiais ainda carregam o guia antigo.
- Depois da publicação, ligar `ensinarEmOutraTela: true` na base: aí a assistente abre a tela do roteiro e mostra lá.

---

## (a) Já feito na primeira versão (cópia de teste)

| Função | O que faz | Exemplo de frase | De onde vêm os dados |
|---|---|---|---|
| Botão flutuante | Botão verde com a casinha laranja da Urba, no canto de baixo à direita. Vai para a esquerda quando a tela tem o "❔ Guia das telas". | clique em **Assistente** ou aperte **Ctrl+K** (Esc fecha) | código |
| Abrir telas falando normal | Entende o pedido mesmo sem acento, com outra palavra ou com pequeno erro de digitação. | "abrir a apuração", "abre o rateio bakoffice", "quero ver o gerencial", "me leva pra pré-obra", "voltar para o início", "voltar" | lista `destinos` da base |
| Sem limite por login | Qualquer pessoa pode pedir e ela responde. Ao abrir uma tela, o login da própria tela continua valendo; se a pessoa ainda não entrou, ela avisa que a tela vai pedir o e-mail. | "abrir rateio backoffice" | decisão do Felipe (07/12) |
| Dúvidas de Planejamento e Controle | Responde 30 termos (CJI3, ME2L, gasto × medição, rateio, ND, Gerencial, tendência, forecast, AMP, POC, SPI, CPI, INCC, BM, requisições…) e mostra a **fonte** embaixo. Oferece o botão para abrir a tela ligada ao assunto. | "o que é CJI3?", "o que é SPI?", "como fecho o mês?" | manuais oficiais (PCP-MAN-003 a 008, 015), skill engenheiro-civil, regras do Felipe |
| Siglas das obras | Diz o nome da obra pela sigla e oferece abrir a Apuração. | "o que significa SDA?", "STM" | siglas confirmadas pelo Felipe (11 e 13/11) |
| "Digitando…" | Três pontinhos antes da resposta, mais tempo para resposta maior. | qualquer pergunta | código |
| Sugestões pela tela | Botões de sugestão mudam conforme a tela em que a pessoa está. | na Central: "abrir rateio backoffice"; na Apuração: "o que é CJI3?" | `sugestoes` da base |
| Comandos mais usados | Lembra o que a pessoa mais abre e põe primeiro, com ★. | depois de abrir duas vezes a Apuração | navegador (localStorage `uc.assistente.uso`) |
| "Não sei ainda" honesto | Quando não sabe, diz e anota a pergunta. A lista pode ser copiada para uma conversa do Claude ensinar a resposta. | "qual a previsão do tempo?" → anotada · "perguntas que você não soube" | navegador (`uc.assistente.naoSei`, até 100) |
| Voz | 🎤 fala pelo microfone (Edge, pt-BR). 🔈 liga a resposta falada (voz em português do Windows). Sem microfone, segue só com texto. | "abrir a apuração" falado | Web Speech API do Edge (o reconhecimento usa a internet) |
| Cumprimento e data | Bom dia/tarde/noite com o primeiro nome do login; diz o dia e a hora. | "oi", "que dia é hoje?" | login (`UCAcesso.eu`) |
| "Você quis dizer?" | Quando duas telas empatam, pergunta qual. | — | código |
| Conversa continua | Ao trocar de tela pela assistente, a conversa continua na próxima tela. Isso só vale depois da publicação, quando todas as telas tiverem a assistente. | — | navegador (sessionStorage) |
| Ponto da IA de verdade | Função única `cerebroExterno()`. Hoje não faz nada. | — | `ia` da base (desligado) |

---

## (b) Outras funções SEM chave de API

Tudo roda na página. Os números vêm dos arquivos da pasta da equipe, que as telas já leem.

Os exemplos de uso com os dados da pasta estão no topo, em ⭐. Abaixo, outras ideias.

3. **Avisos do dia do fechamento**
   - O que faz: ao abrir, avisa "hoje é dia 8: faltam 3 obras para apurar" ou "o Gerencial fecha dia 10".
   - Exemplo: abre sozinho ou "o que tenho pra hoje?".
   - Dados: calendário do fechamento (novo, em dados) + situação de cada obra.
4. **Abrir a tela já com a obra escolhida**: precisaria mudar as telas para aceitar a obra no endereço. Fica para quando as telas forem mexidas por outro motivo.
5. **Atalho por sigla de obra**
   - O que faz: a pessoa digita só a sigla e a assistente pergunta: "Apuração, Gerencial ou Contratos?"
   - Exemplo: "BOT".
   - Dados: `comum_obra_apelido` + lista única de obras.
6. **Tour guiado da tela**
   - O que faz: acende cada parte da tela e explica, igual ao 🧪 da Gestão do Projeto.
   - Exemplo: "me explica esta tela".
   - Dados: os roteiros de teste (`passos_teste`) e o `guia-teste.js`, que já existem.
7. **Clicar pelos botões da tela**
   - O que faz: executa ações simples da tela, como filtrar e trocar de aba.
   - Exemplo: "filtrar só os pendentes", "ir para o resumo".
   - Dados: seletores das telas, os mesmos dos roteiros de teste.
8. **Status do projeto**
   - O que faz: diz quantas tarefas esperam teste e o que está em andamento.
   - Exemplo: "o que falta testar?"
   - Dados: `predio_backlog.json`, que a Gestão do Projeto já lê.
9. **Quem lançou a nota**
   - O que faz: diz quem lançou a nota e de onde ela veio.
   - Exemplo: "de onde veio a nota 5100…?"
   - Dados: ligação por valor, centro e classe (Reclassificações e NDs).
10. **Conferências automáticas**
    - O que faz: aponta AMP × POC com mais de 3 pontos de diferença ou forecast que não fecha 100%.
    - Exemplo: "tem algum alerta no gerencial da STM?"
    - Dados: regras do PCP-MAN-008 sobre a base do dashboard.
11. **Aprender com as perguntas guardadas**
    - O que faz: as perguntas sem resposta vão para uma conversa do Claude, que acrescenta as respostas na base.
    - Exemplo: "perguntas que você não soube" → Copiar.
    - Dados: lista local `uc.assistente.naoSei`.
12. **Respostas faladas com a voz natural do Edge**
    - O que faz: usa a voz "Francisca", mais natural, quando ela existe no computador.
    - Exemplo: 🔈.
    - Dados: vozes do Windows/Edge. Já tenta usar; varia de computador para computador.

---

## (c) Só com a chave de API (IA de verdade)

| Função | O que faz | Exemplo de frase | De onde vêm os dados |
|---|---|---|---|
| Conversa livre | Entende qualquer pergunta, com contexto da conversa | "e se eu reclassificar isso, muda o POC?" | IA + base atual (enviada como contexto) |
| Resumo do mês | Escreve o resumo do fechamento para o gestor | "resume o fechamento de novembro" | apurações, rateio e gerencial do mês |
| Explicar variações do Gerencial | Lê a DIF. TEND. e os desvios e explica em frases simples | "por que a tendência da BOT subiu?" | Gerencial (MC, Desvios) |
| Ler PDF e planilha | Lê o boletim de medição, o contrato ou a planilha e responde | "quanto o BM 07 da Menotis mediu de drenagem?" | arquivo escolhido pela pessoa |
| Sugerir a categoria com explicação | Explica por que uma linha do SAP vai para tal categoria | "por que essa nota é drenagem?" | CJI3 + BD de categorias + histórico |
| Escrever textos | Rascunho de e-mail, aviso ou justificativa de desvio | "escreve a justificativa do desvio da STM" | dados do mês |
| Perguntas sobre os manuais | Responde com base no texto completo dos manuais | "qual a alçada do N3?" | manuais oficiais (uso interno) |

### Por que a chave NÃO pode ficar no HTML
- As páginas da Produção Conectada abrem direto da pasta. **Qualquer pessoa pode ver o código delas** (F12 ou abrindo o arquivo).
- Uma chave colocada no HTML ou num `.js` fica visível para todos. Quem a copiar pode usar a conta e gerar custo.
- **Caminho seguro:** um **intermediário** da empresa, isto é, um pequeno serviço na nuvem (por exemplo, no Azure da MRV) que:
  - guarda a chave;
  - confere quem está pedindo pelo login da empresa;
  - limita o uso;
  - registra as perguntas;
  - repassa a pergunta para a IA.
- A página só conhece o **endereço** desse intermediário. Esse endereço vai em `ia.endereco` no arquivo de conhecimento.
- Isso depende da TI ou de um serviço aprovado. Hoje está **desligado** (`ia.ligada: false`).
- Antes de ligar: decidir quais dados podem sair para a IA. Os manuais são de uso interno, e os valores das obras são dados da empresa.

---

## Como publicar (só pela conversa "Publicações", com o OK do Felipe)
- **Atualização de 07/12 (aprender e ensinar):**
  - Além dos dois scripts, o `pre-carregar.js` carrega, nesta ordem: `assistente-conhecimento.js`, `assistente-aprender.js`, `assistente-ensinar.js` e `assistente.js`.
  - O `guia-teste-novo.js` vai por cima do `guia-teste.js`. O `pre-carregar.js` passa a carregar o guia também com `ensinar=1` no endereço, e não só com `guia=1`.
  - Na base, ligar `ensinarEmOutraTela: true`.
1. Fazer o `Planejamento e Controle\js\pre-carregar.js` incluir `assistente-conhecimento.js` e depois `assistente.js`, usando o mesmo jeito do `guia-teste.js` (endereço a partir do próprio script). Assim a assistente aparece em todas as telas.
2. Apagar a cópia `index-teste-assistente.html`.
3. Trocar o `link` do roteiro de teste para `../../index.html`.

## O que foi testado (07/12/2026)
- **Aprender e ensinar** (Edge invisível, com uma pasta da equipe simulada):
  - 11 registros gravados em `_Comum/Assistente/Registros/2026-12`, nenhum no backlog;
  - "Vou explicar" gravou o ensinamento com o nome de quem ensinou; o 👎 levou a "O que faltou?";
  - a pergunta na pausa apareceu;
  - RM2 cita Moinho 2 e Exclusive Cuiabá; "Moinho 2" acha a obra;
  - "como entro no rateio?" abriu o guia no modo ensinar, sem "Funcionou" no fim;
  - o clique em "Salvar" foi bloqueado (nada salvo);
  - o roteiro do Dashboard não foi oferecido.
  - Não testado: a pasta real e o login real.
- **Testado** no Edge invisível (modo headless), abrindo os dois arquivos por `file://` numa página de teste:
  - 25 frases;
  - "abrir a apuração" → `modulos/apuracao/index.html?origem=central`;
  - "abre o rateio backoffice" → Rateio. Depois da mudança de 07/12, abre mesmo quando o login não daria acesso: a assistente não limita mais;
  - "voltar para o início" → `Produção Conectada.html`;
  - perguntas, siglas e "não sei" guardado.
  - Nenhum erro no console.
- **Testado:** a cópia de teste abre e mostra a tela de login (que fica por cima de tudo, como deve).
- **Não testado:**
  - a assistente depois do login real;
  - o microfone e a voz (o modo invisível não tem som nem microfone);
  - o Edge com a pasta real.
