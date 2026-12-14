# Rateio Backoffice — Prévia da origem das linhas e conexão com "Reclassificações e NDs"

**Data:** 02/12/2026 · **Situação:** a prévia e o desenho foram aprovados pelo Felipe ("pode construir") e **foram construídos em TESTE na mesma data** (não publicado). Ver o aviso de 02/12 no AVISOS e `modulos\rateio\js\origem-nd.js`. Valem os padrões das 4 perguntas da seção 4: número da nota também no cartão pequeno (sim, uma linha), frase "Não achei esta linha…" quando não achar (sim), só Nota de Débito na 1ª versão (sim).
O texto abaixo é o desenho original.
**Pedido do Felipe:** o cartão do centro (tela Análise de resquícios) dizer **de onde veio** cada linha que sobrou: nota, analista, texto, obra de origem, valor.

## 1. A prévia (3 casos de outubro/2026)

Regras de texto (do Felipe): só alertas da operação dele; nunca "confirmar com quem lançou"; analista pelo **nome do arquivo**, nunca pelo usuário do SAP.

### Caso 1 — URBACP3091 · etiqueta "Linha de fora da nota"
- Este centro recebeu **R$ 12.329,56** em Viagens que não saíram da sua nota.
- **De onde veio:** Nota 7320939 · Nota de Débito do **Willian** · "viagens treinamento tec. seg. a Campinas" · reclassificado da obra **E637 Smart Urba Eldorado** para o centro URBACP3091 · classe Viagens e hospedagens · R$ 12.329,56.
- **O que isso muda para você:** o saldo inteiro do centro entra na nota de resquícios de outubro, inclusive essa linha.

### Caso 2 — URBACP3467 · etiqueta "Linha de fora da nota"
- **De onde veio:** Nota 7320939 · Nota de Débito do **Willian** · "viagens Tales a Uberaba" · da obra **E637 Smart Urba Eldorado** para URBACP3467 · Viagens · R$ 2.908,75.

### Caso 3 — URBACP3089 · etiqueta "Vai na próxima nota" (sobra normal, sem nota de analista)
- A sua nota de outubro está certa. Sobraram **R$ 11.645,90** porque o custo entrou no SAP depois da extração.
- **De onde veio:** rateio da corporação (texto `ADM->UB08->0001->…->URBACP3089`): Viagens e hospedagens R$ 8.715,57 + Locação de veículos R$ 2.903,98 + Telefone R$ 26,35 = **R$ 11.645,90**.
- **Conferido em 02/12:** procurei esses valores em todas as planilhas da pasta `2026\202610` (menos as duas notas da ferramenta e as abas `Check Coletores`, `POP`, `APORTE`): 12.329,56 e 2.908,75 aparecem **só** na nota do Willian (7320939, aba Planilha ND, linhas 5 e 8); 8.715,57 e 2.903,98 **não aparecem em nenhuma**. Por isso o caso 3 não cita analista.

## 2. Desenho da conexão (só leitura)

### Onde fica a pasta
`Reclassificações e NDs\2026\<aaaamm>\` está **ao lado** de `00 - Projeto Urba Conectada`, dentro da **mesma pasta da equipe** ("Planejamento e controle - Planejamento e Controle - Urba") que a pessoa já conecta uma vez na tela inicial › Pastas. É o mesmo caso de `03 Custos CJI3 ME2L` e `Medições`.
→ **Não precisa de conexão nova.** Basta a ferramenta saber o caminho (uma linha em `P.CAMINHOS` do `acesso-pastas.js`: `reclassNDs: ["Reclassificações e NDs"]`, e uma linha em `P.DENTRO` para aparecer no quadro Pastas).
→ Quem conectou só a pasta do projeto (opção "a") não alcança essa pasta; vale a mensagem "avisa se precisar" que as outras já têm.

### Como lê
1. Entra em `Reclassificações e NDs › <ano> › <aaaamm>` (mês do cartão). Só **lê**: não grava, não renomeia, não apaga.
2. Lista os `.xlsx`. **Ignora:** `Planilha ND - Rateio backoffice…`, `Planilha ND - Resquícios…` (as duas da ferramenta), `RITM…xlsx`, arquivos temporários do Excel (`~$…`).
3. Para cada `Anexo_D - Nota de Débito…`: abre **só a aba `Planilha ND`** (a `Check Coletores` tem ~9.780 linhas e não é lida) com o mesmo leitor do projeto (`abrirAbas` em `modulos\rateio\js\leitura.js`, que usa `abrirXlsx`; lê aba por aba, então só paga o custo da aba pequena).
4. Colunas (achadas pelo **cabeçalho**, não por posição): valor (`Valor`), classe (`Classe`), centro PARA (`CC2`), empresa/divisão e diagrama DE (obra de origem), texto (`Texto`).
5. **Analista e nota vêm do nome do arquivo:** nome entre "Nota de Débito" e o número, número de 7 dígitos = nota. Ex.: `…Nota de Débito-Willian - 7320939.xlsx` → Willian, 7320939.
6. **Liga a linha do SAP à linha da nota por valor + centro + classe** (tolerância de centavos). Valor igual em outro centro/classe = coincidência, não liga.
7. A **obra de origem** é o código DE (ex.: E637) traduzido pelo nome oficial da lista única de obras (`de-para`), porque o SAP e a planilha falam em códigos.
8. Guarda o resultado na memória da página (não grava arquivo). Só lê quando o Felipe abre o cartão/centro (não roda sozinho).

### O que aparece em cada situação
| Situação | O cartão mostra |
|---|---|
| Pasta da equipe conectada e mês achado | O bloco "De onde veio" completo (nota, analista, texto, obra → centro, valor) |
| Achou a pasta do mês, mas a linha não está em nenhuma nota | Como hoje ("Linha de fora da nota"), mais: "Não achei esta linha nas notas da pasta de outubro" |
| Pasta do mês não existe ainda (ex.: mês em aberto) | Cartão como hoje + "Ainda não há pasta 202611 em Reclassificações e NDs" |
| Pasta da equipe não conectada / falta Permitir | Cartão como hoje + 1 linha com o caminho para conectar (tela inicial › Pastas) |
| Arquivo não abre (aberto no Excel, corrompido) | Cartão como hoje + nome do arquivo que não abriu; os outros continuam |

Em todos os casos o cartão **continua funcionando como hoje**: a origem é um complemento, nunca bloqueia.

### Limites e cuidados
- **Sem .bat/.ps1/Python dentro da ferramenta.** Só JavaScript da página, como o resto.
- **Arquivos repetidos:** a pasta tem `THAIS (compilado)` além das notas da Thais, e versões `(2)` e `(3)`. Se a mesma linha estiver em mais de um arquivo, mostrar o que tem **número de nota** e dizer "também aparece em …".
- **Anexo_B (Reclassificações)** é de obra para obra (diagramas), não tem centro: **fica fora da 1ª versão**; só a Nota de Débito (Anexo_D) é lida.
- **Diferença a conferir ao construir:** em URBACP3467 a nota diz R$ 2.908,75, e o cartão de hoje mostra R$ 2.846,07 de diferença (R$ 62,68 a menos). Provavelmente parte entrou na nota da ferramenta; na construção, mostrar os dois números com clareza.
- **Tempo:** ~10 arquivos de ~500 KB, 1 aba pequena cada. Esperado: poucos segundos, só ao abrir.
- **Não testado no Edge** com a pasta de verdade (só consulta por PowerShell nesta rodada).

## 3. Se o Felipe aprovar: o que mudaria
| Arquivo | Mudança |
|---|---|
| `Planejamento e Controle\js\acesso-pastas.js` | +1 linha em `CAMINHOS` (`reclassNDs`), +1 em `DENTRO`. **Arquivo de todas as páginas:** vai por cópia de teste e pela conversa "Publicações" |
| `modulos\rateio\js\` | arquivo novo (ex.: `origem-nd.js`) com o leitor das notas |
| `modulos\rateio\js\sap.js` (`blocoResqCentro`) | chama o leitor e desenha o bloco "De onde veio" |
| `modulos\rateio\css\rateio.css` | ~3 linhas |

## 4. O que o Felipe decide antes de construir
1. Os textos da prévia estão bons? (ex.: "Reclassificado", "O que isso muda para você")
2. Mostrar também o **número da nota** no cartão pequeno (a lista dos centros), ou só ao abrir o centro?
3. Caso a linha não ache nota: mostrar a frase "Não achei esta linha nas notas da pasta…" ou ficar como hoje, sem nada?
4. Ler só a Nota de Débito (1ª versão) está bom, deixando as Reclassificações (Anexo_B) para depois?
