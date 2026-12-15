# Assistente Urba: registros de aprendizado (desde 07/12/2026)

Pedido do Felipe: *"Se aparecer uma que não sabe vamos registrar para que o Claude receba, e aí ele passa a alimentar o assistente cada vez mais."*

**O que fica aqui**
- O que a Assistente Urba anota enquanto as pessoas usam: o que pediram, o que ela não soube, os 👍/👎 e o que as pessoas ensinaram.
- Quem grava: a própria assistente, pela pasta da equipe conectada na tela inicial.
- Formato: um arquivo pequeno por registro, em `Registros\AAAA-MM\`, para duas pessoas não gravarem no mesmo arquivo.
- Sem pasta conectada, a assistente guarda no navegador e envia quando a pasta for conectada.

**Nome do arquivo:** `AAAA-MM-DDTHH-MM-SS_<tipo>_<id>.json` (UTF-8).

**Campos de cada registro**

| Campo | O que é |
|---|---|
| `tipo` | `pedido` (pedido entendido), `nao_soube` (não achou resposta), `dados` (pergunta respondida com os dados das telas), `clique` (a pessoa clicou num botão da assistente, desde 09/12/2026), `avaliacao` (👍/👎), `ensinou` (a pessoa explicou algo), `sinonimo` (outro nome que a equipe usa), `comentario` (o que faltou depois de um 👎) |
| `botao` | o texto do botão clicado (só em `clique`; ex.: o nome da obra escolhida) |
| `opcoes` | os botões que estavam na tela naquela hora (só em `clique`) |
| `pergunta` | o que a pessoa escreveu ou falou |
| `resposta` | o que a assistente respondeu (resumo). Em `clique`: o que ela tinha perguntado quando mostrou os botões |
| `entendeu` | o que ela entendeu: `abrir`, `responder`, `obra`, `naoEntendi`… |
| `alvo` | id da tela aberta ou da resposta usada (ex.: `apuracao`, `cji3`) |
| `nota` | `bom` ou `ruim` (só em `avaliacao`) |
| `texto` | o que a pessoa ensinou ou comentou (em `ensinou`, `sinonimo` e `comentario`) |
| `sobre` | a pergunta ou o termo a que o ensinamento se refere |
| `tela`, `pagina` | onde a pessoa estava |
| `quem` | `{ id, nome, email }` do login, ou `null` |
| `quando` | data e hora (ISO) |
| `base` | versão da base de conhecimento usada |
| `id` | identificador do registro |

**Importante**
- O que as pessoas ensinam **não** entra sozinho nas respostas.
- Uma conversa do Claude revisa os registros e acrescenta o que estiver certo no `Planejamento e Controle\js\assistente-conhecimento.js`.
- Passo a passo: `Planejamento e Controle\Documentação\Assistente - como o Claude alimenta a base.md`.
- Registro já revisado vai para `Revisados\AAAA-MM\`. Não apague registros.
