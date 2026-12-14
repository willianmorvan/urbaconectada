# CONTINUAR — Apuração → Gerencial (integração)

> Continua a frente "Apuração: primeiro problema" (`CONTINUAR - Apuração.md`). Nenhum código da ferramenta foi mudado.
> Dono do módulo Gerencial: conversa "Inicio Planejamento e Controle". Dono da Apuração: conversa "Apuração de Custos".

## PRÓXIMA TAREFA (11/11/2026, noite — para a conversa "Gerencial set/26 com boletins (continuação)")
O Felipe disse: "Não entendi as mudanças que foram efetuadas. Pode abrir uma nova conversa. E lá você já me detalhe quais foram as mudanças."
- **Tarefa (autorizada):** explicar ao Felipe, em português bem simples, **quais mudanças foram feitas em 11/11** nesta frente — o que foi criado, o que foi alterado,
  onde fica cada coisa, para que serve e o que NÃO mudou. Só leitura: ler os arquivos para conferir antes de explicar (ver lista abaixo e item 3, "PASSO 6").
- **O que mudou em 11/11 (resumo para a explicação):**
  1. Regra nova do Felipe: telas de conferência do Gerencial ficam DENTRO do módulo Gerencial como submódulo temporário (memória `conferencia-gerencial-submodulos`, AVISOS, item 3).
  2. Submódulo NOVO `Planejamento e Controle\modulos\gerencial\conferencia-set26\` (index.html, conferencia.css, conferencia.js, dados.js) — tela "Conferência set/26",
     5 abas, 159 diferenças explicadas nas 10 obras, 64 perguntas aos analistas. Não mexe no Gerencial (`gerencial.js`/`index.html` intactos), não pede pasta, não grava nada.
  3. Gerador novo `Esboços\Apuração - Gerencial teste\montar_conferencia_submodulo.py` + pasta nova `Esboços\Apuração - Gerencial teste\analise_set26\`
     (`analise_<OBRA>.json` × 10, `textos_conferencia.json`, `ler_resumo.py`, `resumos.json`, `BRIEF_analise_diferencas.md`).
  4. Alterados (com backup): este CONTINUAR (item 3, "PASSO 6", e esta seção), o `AVISOS - Mudanças em andamento.md` (2 avisos), `.claude\launch.json`
     (servidor de teste "conferencia-gerencial", porta 8776), memória `fluxo-mes-gerencial`. Backups: `_backup\20261111_antes_regra_submodulos_gerencial\`,
     `_backup\20261111_antes_conferencia_submodulo\`, `_backup\20261111_antes_proxima_tarefa_conversa_nova\`.
  5. NÃO mudou: nenhum `Gerencial_<OBRA>.json` do Banco de dados (os 10 continuam como estavam às 12:58), nenhuma apuração, nenhum Excel, nenhum boletim; nada publicado.
- **NÃO autorizado:** corrigir a ferramenta, regravar os Gerenciais do Banco, pôr link do submódulo na página do Gerencial, publicar. Depois da explicação, perguntar ao Felipe
  qual correção fazer primeiro (as 6 da aba 5 da tela; sugestão: "mês pelo acumulado − acumulado como o RESUMO").

## Onde estão os arquivos (05/11/2026)
- Gerenciais publicados: `Planejamento e Controle - Urba\Dashboard Gestão de Obras\Gerenciais\<ano>\<aaaamm> - GERENCIAL <OBRA> (BI).xlsx` (aba `GERENCIAL`).
- Apurações em Excel: `Planejamento e Controle - Urba\03 Custos CJI3 ME2L\2026 - CJI3\<aaaamm> - <Mês>\<data> - CJI3 - <COD>.xlsx`.
- **REGRA (Felipe, 05/11/2026): só ler as pastas e arquivos que o Felipe autorizar.**
- **Confirmado nos dados (05/11/2026), com autorização do Felipe:** a pasta da apuração tem o nome do mês em que o analista trabalha
  e fecha o **mês anterior**. `202610 - Outubro\20261013 - CJI3 - STM.xlsx` = apuração de **SET/26**: RESUMO "REAL. SETEMBRO/26" = R$ 4.193.181
  e o Gerencial set/26 publicado = R$ 4.193.096 (dif. R$ 85); os meses jun–ago dentro dele são iguais aos da ferramenta.
  `202609 - Setembro\20260914 - CJI3 - STM.xlsx` = apuração de **AGO/26**, idêntica à que a ferramenta já tem.
- Autorizados até agora: pasta `Dashboard Gestão de Obras\Gerenciais`, os dois arquivos STM acima.
- **09/11/2026: o Felipe liberou a pasta inteira de boletins de medição** (`Planejamento e Controle - Urba\Medições\`, todas as obras e meses;
  a liberação foi registrada na conversa "Pendências"). Só leitura. Atenção: há PDFs escaneados (só imagem) e nomes que enganam
  (o "BM 04" da infra da Santa Maria traz no resumo a medição 03).
- Orçamento do início das obras: o Felipe pediu à equipe de Orçamentos (11 obras). Ainda não chegou.

## Como o Gerencial é (lido na Santa Maria, set/26)
- É o orçamento virado extrato: cada linha é um serviço do orçamento com Previsto (qtd × c. unit.), Realizado acum., Saldo e meses.
- Colunas de etiqueta: FORN. | SALDO % | CATEGORIA | DISCIPLINA | SUBDISCIPLINA | TIPO | OBRA (nome do serviço) | UND. É por elas que se consulta por disciplina.
- A árvore muda de um mês para o outro (ago → set: saíram 16 linhas de escavação/reaterro de Água e Esgoto; o previsto do indireto mudou).
  Comparar sempre pela chave FORN + DISCIPLINA + nome, nunca pelo número da linha.

## O dicionário Apuração → Gerencial (achado nos dados, sem perguntar ao analista)
- "<ATIVIDADE> - UNIQUE n" → linhas da disciplina com FORN ZANETTE-n (Unique 1 = 1ª etapa, Unique 2 = 2ª).
  Nomes que mudam: LIMPEZA E ABERTURA DE VIAS → TERRAPLENAGEM; MURO → ÁREAS EDIFICÁVEIS; REDE DE ESGOTO → ESGOTO SANITÁRIO.
- CUSTO INDIRETO - * (salários, reembolsos, veículos, mobílias, seguro...) → somados na linha "CUSTO INDIRETO - <MÊS>/aa".
- CUSTO INDIRETO - RATEIO 3080 → linha "RATEIO 3080 - <MÊS>/aaaa".
- CUSTO INDIRETO - ZANETTE / CUSTOS INDIRETOS - UNIQUE 1 → CUSTO INDIRETO do FORN ZANETTE-IND.
- ADIANTAMENTO - ZANETTE (+ REDE ÁGUA E ESGOTO ELEVATÓRIA) → linha do adiantamento até o teto (R$ 1 mi); o que passa vai para Obra externa (ZANETTE-CP).
- FAT. DIR. - ZANETTE - X → "FATURAMENTO DIRETO - JÁ DESCONTADO" (FORN ZANETTE-FD). As linhas FD da água estão marcadas como DRENAGEM PROFUNDA no Gerencial.
- IPTU → linhas de IPTU (bloco Licença de Operação). Eletrodomésticos → Canteiro. Manutenção de paisagismo → Arborização.
- Não entram: OUTRAS ÁREAS, LIXO, ESTOQUE, REEMBOLSO PLACAS, REEMBOLSOS PROJETOS.
- Na planilha do analista, a aba RESUMO é o rascunho desse dicionário (agrupa categorias por disciplina).

## Teste: montar o Gerencial de set/26 da Santa Maria (05/11/2026, só leitura) — VÁLIDO (fonte autorizada depois)
- Primeiro rodado sem autorização; o Felipe autorizou os arquivos e confirmou o uso no mesmo dia. Resultado igual.
- Cuidado: o dicionário foi escrito depois de eu já ter visto o Gerencial de set/26 (ex.: linhas FD da água marcadas como Drenagem).
- Script: `Esboços\Apuração - Gerencial teste\teste_gerencial_set.py` → `resultado_set.json`. Só o Claude roda.
- Entradas: Gerencial ago/26 + apuração da pasta 202610 (= set/26). Gabarito: Gerencial set/26 publicado.
- **Por disciplina, 9 de 11 batem (diferença até R$ 3, arredondamento).** Total publicado R$ 4.193.096.
- Diferenças:
  1. **Abastecimento de Água +R$ 303.435:** categoria "REDE DE ÁGUA - UNIQUE 2" não está na aba RESUMO, então não foi para o Gerencial.
     A linha do SAP é um serviço de drenagem (PO 4509574687-50). Ou a categoria está errada, ou o valor ficou fora do Gerencial. **A ferramenta já avisaria isso** (`avisoGer`).
  2. **Terraplenagem +R$ 83:** linha de R$ 83,29 com PEP ADMINISTRAÇÃO que o analista deixou de fora.
  3. **Faturamento direto:** o total da disciplina bate, mas o analista "engorda" as linhas de serviço com o valor bruto da medição
     e põe o desconto em "FATURAMENTO DIRETO - A DESCONTAR" (set: drenagem −266.516; muro −243.944). Esse valor vem da medição, não do SAP → ajuste manual.
- **O que o SAP não tem:** quantidade física. Em set/26, 48 linhas do Gerencial têm metros/unidades e o valor dividido por serviço
  (tubo, poço, boca de lobo). Isso vem do boletim de medição da Zanette. No SAP a "quantidade" dos serviços é o próprio valor em R$.

## Etapa 1 — sugestão de categoria e mês em set/26 da Santa Maria (05/11/2026, só leitura)
- Script: `Esboços\Apuração - Gerencial teste\etapa1_sugestao_set.py` → `resultado_etapa1.json` (`SO_DISC=1` → `resultado_etapa1_disciplina.json`, compara sem o "- UNIQUE n").
- Histórico: só o que a ferramenta tem (jun–ago/26, 307 lançamentos). Linhas novas: 241 lançamentos do SAP, R$ 4,61 mi. Regra: a do pedido (Teste 2 + família).
- **Mês: 99,8% do dinheiro certo** (228 de 241 linhas). As 13 erradas (R$ 9,6 mil) caíram no SAP em OUTUBRO e o analista puxou para setembro
  (o fechamento ainda estava aberto) — o mesmo padrão já visto no Teste 4.
- **Categoria: fraca nesta obra.** Certa 5,5% do dinheiro (153 linhas, quase todas indiretos pequenos); errada 1,7%; do zero 37,8%; dividida 55%.
  - 55% do dinheiro são notas da Zanette **divididas entre Unique 1 e Unique 2**. A proporção vem da medição, não do histórico.
  - Comparando só a disciplina (sem o Unique): certa 25,9%; do zero 63,3%. Os serviços grandes (pavimentação, esgoto, água, rede elétrica)
    **aparecem pela primeira vez** em set/26: a obra só tem 3 meses na ferramenta, não há costume para aprender.
  - Erros: compras de material para o adiantamento (concreto, tanques) sugeridas como "REDE ÁGUA E ESGOTO ELEVATÓRIA"; mobílias sugeridas como reembolsos.
- **Por que a apuração existe (Felipe, 05/11/2026):** o lançamento do SAP nem sempre está no lugar certo (PEP, mês, etapa). A apuração é a
  correção que põe o custo no local certo. Então a regra do PEP abaixo pode **repetir o erro do SAP**; o valioso é aprender as correções do analista.
- Ideia não testada (usar com cuidado, ver acima): regra "nome do PEP ≈ disciplina" (PEP PAVIMENTAÇÃO → PAVIMENTAÇÃO, ESGOTAMENTO SANITÁRIO → REDE DE ESGOTO...) para obra nova sem histórico.
  Cuidado: a nota de guia/sarjeta (PEP DRENAGEM SUPERFICIAL, R$ 302.716) o analista pôs em DRENAGEM PROFUNDA.

## Etapa 2 — visão de set/26 gerada pela ferramenta (05/11/2026, só leitura)
- Script: `Esboços\Apuração - Gerencial teste\etapa2_visao_set.py` → `visao_set.json` (dados para o esboço). Base: Gerencial ago/26 + apuração set/26 (categorias do analista).
- **Por disciplina:** bate com o publicado em todas, menos Abastecimento de Água (+R$ 303.435, "REDE DE ÁGUA - UNIQUE 2" fora do RESUMO) e Terraplenagem (+R$ 83).
- **Por serviço (dentro da disciplina):** só 16 de 118 itens iguais. A divisão provisória "proporcional ao saldo" não serve:
  o analista lança o que foi MEDIDO (ex.: tubo PVC 1.062 m). Sem o boletim de medição não há como acertar o serviço.
- Linha nova no publicado que não existia em agosto: "EQUIPAMENTOS, MOBÍLIA, ELETRODOMÉSTICOS PARA O CANTEIRO" (o analista cria linhas quando aparece custo novo).
- Tendência (aba MC) mudou em 3 disciplinas de ago → set (Indireto, Drenagem Superficial/Profunda, Matriz de risco): é decisão do analista, não vem da apuração.

## Inventário do Gerencial (Excel de ago/26 da Santa Maria, 23 abas)
- CHECK (checklist do fechamento) · OPR (dados gerais, INCC, viabilidade × reajustada × tendência, desvio do mês) · INDIRETO (orçamento mensal do indireto)
- AMP (pesos por disciplina e etapa: Unique One 0,67 / Two 0,33) · GERENCIAL (serviços: previsto, realizado, saldo, meses) · MC (mapa por disciplina: viabilidade, acumulados, real do mês, saldo, tendência, diferença)
- (BI) CONTROLE (por disciplina: viabilidade, reajustado, tendência, incorrido, forecast, desvio, peso, físico) · DESVIOS (lista: natureza, interface, descrição, valor)
- Forecast % (BI) e Forecast R$ (distribuição do saldo nos meses) · %Fisico (avanço físico por disciplina e mês) · (BI) CURVA S
- RISCOS (registro: natureza, responsável, status, valor, ação) · (BI) HIGHLIGHTS (pontos do mês) · DATAS e (BI) CRONOGRAMA (marcos baseline × previsto, farol)
- CRONOGRAMA e CRONOGRAMA (Trim) (cópia do MS Project) · INCC · Histórico Custo.

## Esboço da nova estrutura (05/11/2026) — aguardando o Felipe
- Arquivo: `Esboços\Apuração - Gerencial teste\Esboço - Gerencial nova estrutura.html` (abrir direto no navegador).
  Gerado por `montar_esboco.py` a partir de `molde_esboco.html` + `visao_set.json` (dados reais da Santa Maria, set/26).
- 4 abas: (1) fluxograma Antes × Depois; (2) prova set/26 por disciplina + onde vai cada aba do Excel; (3) as 4 telas
  Carteira → Obra → Disciplina (Drenagem Profunda) → Linha do SAP; (4) Fechar o mês (CHECK virou roteiro).
- Estrutura proposta: um registro contínuo por obra; o mês é filtro e "fechar o mês" é um carimbo. Não é um arquivo por mês.
- Cronograma, marcos e físico vêm do módulo Planejamento (já existe; Santa Maria publicado em 27/10/2026), não são copiados.
- Riscos/desvios/marcos mostrados no esboço são do Gerencial publicado de set/26 (lançados pelo analista), como exemplo.

## Teste com 5 obras — FEITO (05/11/2026, só leitura; nada da ferramenta mudou, nada publicado)
- Arquivos lidos (só os autorizados): apurações `202610 - Outubro\` VISTA (20261015), VOT, SURIB, RMM, JDM (20261014) + STM;
  Gerenciais `202608` e `202609` de Vista da Serra, Votorantim, Smart Urba Ribeirão, Monte Mor, Jardins da Mantiqueira, Santa Maria;
  `Apuracao_<OBRA>.json`. Todas as 5 têm "REAL. SETEMBRO/26" no RESUMO (nenhuma parou). Não usei a "Cópia de 20261015 - CJI3 - VISTA.xlsx".
- Script: `Esboços\Apuração - Gerencial teste\teste_5_obras.py` → `resultado_5_obras.json` (`python teste_5_obras.py [VISTA VOT ...]`). Só o Claude roda.
- **Cada Gerencial tem um layout diferente** (colunas em posições diferentes; só a Santa Maria tem coluna DISCIPLINA; a Mantiqueira tem cabeçalho na 3ª linha).
  O leitor acha sozinho FORNECEDOR/FORN., OBRA/Atividade, PREVISTO, REALIZADO ACUM e as colunas de mês. Agrupa por **bloco** = título de grupo da planilha
  (linha sem fornecedor), com o título de cima quando há dois seguidos ("LOTEAMENTO > TERRAPLENAGEM"). Conferido: a soma das linhas de set/26 = linha de total do publicado nas 6 obras.
- Apuração: a aba muda de nome (`CJI3 - ACUMULADO`, `CJI3 NOVA` na RMM, `CJI3` na JDM): usa a aba CJI3 que tem a coluna MÊS/ANO APURAÇÃO com mais linhas de set/26.
- **Como a ferramenta aprende (sem regra escrita à mão), mês a mês:** (a) valor igual = ligação exata; (b) "cabe no que falta" com palavra em comum
  (ou na mesma unidade em 2+ meses) = encaixe. Unidades: linha (família: "CUSTO INDIRETO - <MÊS>", também período "ABRIL/26 A SETEMBRO/27") >
  fornecedor+bloco > bloco (vários fornecedores, ex.: Unique 1 e 2 juntos) > contrato inteiro (a medição cobre vários blocos). Vale o destino do mês mais recente.
  Categoria com número novo (MENOTIS - BM 07, FADINI - MEDICAO 11, OBRAGEN ... BM13) herda da **família** (BM 06). "UNIQUE 1" casa com ZANETTE-1.
  Carga inicial (1º mês com 5× mais linhas) fica fora do aprendizado.
- **Placar set/26** ("no bloco certo" = de cada R$ 100 publicados, quantos a ferramenta pôs no mesmo bloco; "bate exato" = até R$ 10):

  | Obra | Publicado set/26 | Ferramenta | No bloco certo | No contrato certo | Bate exato | Sem ligação |
  |---|---|---|---|---|---|---|
  | Santa Maria (ref.) | 4.193.096 | 3.260.585 | 78% | 35% | 4 de 11 blocos | 9 cat. (1,24 mi, todas novas em set) |
  | Vista da Serra | 976.376 | 937.332 | 15% | **96%** | 2 de 9 | 2 cat. (43,7 mil) |
  | Reserva Votorantim | 990.108 | 871.725 | 49% | 59% | 1 de 13 | 15 cat. (121 mil) |
  | Smart Urba Ribeirão | 1.417.341 | 498.318 | 14% | 32% | 0 de 10 | 6 cat. (849 mil; DGB 681 mil é fornecedor novo) |
  | Monte Mor | 1.220.878 | 834.814 | 58% | 67% | 1 de 15 | 17 cat. (1,6 mi; "OUTRAS DISCIPLINAS" 1,24 mi não vai ao Gerencial) |
  | Jardins da Mantiqueira | 476.344 | 182.299 | 33% | 22% | 3 de 13 | 16 cat. (588 mil; "JDM OUTRAS ÁREAS" 254 mil não vai) |
- **Por que não bate** (vem tudo de fora do SAP ou é decisão do analista):
  1. **Boletim de medição:** a medição do mês (ex.: MENOTIS BM 07 = R$ 789.612 na Vista) bate exata no contrato, mas o SAP não diz o bloco (terraplenagem/esgoto/PV).
  2. **Categoria nova / fornecedor novo no mês** (Santa Maria: Esgoto e Água pela 1ª vez; Ribeirão: DGB; Monte Mor: DLN BM02, RENASCER BM01) — sem histórico.
  3. **Ajustes FD "a descontar"** e linhas FAT (Votorantim: OBRAGEN FAT1..8; Ribeirão: FADINI PAV - FATURAMENTO DIRETO; Monte Mor −650 mil).
  4. **Reclassificação entre disciplinas** feita no mês (Votorantim: Água −297 mil e Esgoto +307 mil; somados, diferença de 7 mil).
  5. **Execução própria** (Monte Mor, Mantiqueira): salário/máquina/alimentação por disciplina, muitas categorias pequenas e "RECLASSIFICAR" — o encaixe erra mais
     (ex.: MANUTENÇÃO CANTEIRO caiu em Manutenção de Paisagismo).
- **Conclusão:** o dicionário aprendido sozinho serve como **sugestão para o analista conferir**, não como cálculo automático. Funciona bem em obra por contrato
  com categorias estáveis; a divisão por bloco/serviço precisa do boletim de medição (próximo passo 3) e os ajustes precisam do campo "Ajustes do mês".
- Os nomes de bloco no esboço vêm da planilha e às vezes saem com o título de cima errado (ex.: Monte Mor "ESGOTO SANITÁRIO > GUIAS E SARJETAS"); é só rótulo.
- **Esboço atualizado** (`Esboço - Gerencial nova estrutura.html`): Carteira com as 6 obras reais (previsto, realizado, mês, % montado pela ferramenta, avisos)
  e aba nova **"5. Teste com 5 obras"** (placar, causas, detalhe por obra com blocos, contratos e cada categoria → destino). Clicar na obra da Carteira abre o detalhe.
  Mexidos: `molde_esboco.html`, `montar_esboco.py`. Backup: `_backup\20261105_antes_esboco_5_obras\` (molde, montar, esboço e este CONTINUAR).

## (feito) PRÓXIMA TAREFA — teste com 5 obras (pedido do Felipe, 05/11/2026; AUTORIZADO)
- Obras: **Vista da Serra, Reserva Votorantim, Smart Urba Ribeirão, Monte Mor, Jardins da Mantiqueira** (Santa Maria fica como referência).
- Autorizado ler: as apurações de set/26 dessas obras em `03 Custos CJI3 ME2L\2026 - CJI3\202610 - Outubro\` (só os arquivos delas)
  e os Gerenciais `202608` e `202609` delas em `Dashboard Gestão de Obras\Gerenciais\2026\`. Nada além disso.
  Se o arquivo de alguma obra não existir ou não tiver o mês de set/26 apurado (aba RESUMO "REAL. SETEMBRO/26"), parar nessa obra e avisar.
- Por obra: (1) **aprender o dicionário sozinho** (categoria → FORN+DISCIPLINA / linha do Gerencial), comparando os meses que a ferramenta
  já tem (`Apuracao_<OBRA>.json`, até ago/26) com as colunas de mês do Gerencial ago/26 (valores iguais ⇒ ligação; somas ⇒ várias categorias numa linha);
  (2) gerar a visão de set/26 = Gerencial ago/26 + apuração set/26 (categorias do analista); (3) comparar com o Gerencial set/26 publicado;
  (4) placar por obra: % do valor que bate por disciplina, categorias sem ligação, o que depende da medição/ajuste.
- Depois: levar as 5 obras para o esboço (a Carteira passa a ter dados reais). Só leitura; tudo em `Esboços\Apuração - Gerencial teste\`.
- Base de código: `teste_gerencial_set.py` (leitura do Gerencial/apuração, regras da Santa Maria) e `etapa2_visao_set.py` / `montar_esboco.py`.

## Teste com o boletim de medição — FEITO (09/11/2026, só leitura; nada da ferramenta mudou, nada publicado)
- Autorizado pelo Felipe em 09/11 (recado da conversa "Pendências"): só o arquivo
  `Medições\202609\202609 - MEDIÇÕES - STM\2026.09_-_SANTA_MARIA_-_BM_05_-_ZANETTE_-_INFRA.pdf` (BM 05 da Zanette, set/26, 17 páginas). O resto da pasta Medições não foi lido.
- Arquivos: `Esboços\Apuração - Gerencial teste\bm05_texto.txt` (texto do PDF) e `teste_boletim_set.py` → `resultado_boletim_set.json`. Só o Claude roda.
  Leitor corrigido: o PDF separa o 1º dígito ("R$ 2 2.297,95"); a 1ª versão juntava também números vizinhos e pegava a coluna do saldo.
  Agora lê 111 itens; os 31 com medição no mês somam **R$ 1.538.728,52 = bruto do BM 05**.
- **Achado principal: o Gerencial de set/26 ainda NÃO tem o BM 05.** O BM 05 (medição de setembro, assinado em 07/10) entra no Gerencial de **outubro**.
  O Gerencial acumulado até set/26 = "realizado acumulado" do boletim **menos** a medição 05 (= o que foi medido até o BM 04).
  - **87 de 95 itens batem exato** em valor e em quantidade (ex.: tubo PVC esgoto U2 2.386,32 m; muro U2 555,10 m; muro U1 27,82 m; tubo DN600 U1 975 m).
  - 2 itens com diferença pequena (carga e transporte de entulhos U1: R$ 18 e R$ 65); 2 itens de R$ 0 sem linha.
  - **Abastecimento de Água Unique 2: o boletim diz que foi medido inteiro (R$ 318.860,19), o Gerencial só tem R$ 15.424,77.**
    A diferença, **R$ 303.435,42**, é exatamente a categoria "REDE DE ÁGUA - UNIQUE 2" que tinha ficado fora do Gerencial de set/26 (seção do teste de 05/11).
    Ou seja: a categoria do analista estava certa, e o valor ficou fora do Gerencial.
- **Custo indireto da Zanette:** Gerencial acumulado R$ 308.731,88 × boletim até o BM 04 R$ 308.734,10 (diferença de R$ 2). Bate.
- **"FATURAMENTO DIRETO - A DESCONTAR" = FD do boletim, por disciplina (Unique 1 + 2), acumulado até o BM 04. Bate no centavo:**
  Drenagem Profunda −R$ 407.614,22 e Muro/Áreas Edificáveis −R$ 306.193,42.
  O FD do BM 05 (Pavimentação R$ 168.860,25 e Muro U1 R$ 41.657,51) entra em outubro.
- **O que o boletim NÃO explica:**
  1. **"FATURAMENTO DIRETO - JÁ DESCONTADO"** (Drenagem R$ 773.573,62 e Muro R$ 78.115,06 no acumulado): são as notas de material pagas direto, que vêm do SAP e não do boletim.
  2. **Linhas ZANETTE-CP** (7 linhas, R$ 704.898,85 em set/26: escavação, compactação, jazida, solo/areia 6%, cascalhamento da BR-040, recalque de esgoto, adiantamento):
     não estão neste contrato (LOF 4600231792, infra). Devem ser outro contrato ou boletim da Zanette. Precisa do Felipe dizer qual é (não autorizado ler).
  3. **Em que mês o analista põe cada valor:** o acumulado bate, mas o mês nem sempre bate. Ex.: a drenagem de vários BMs foi lançada toda em set/26.
     A coluna de outubro em diante é previsão (forecast), não o BM 05.
- **Conclusão:** com o boletim, a ferramenta consegue montar a divisão por serviço (valor e quantidade) da Zanette, só com conta:
  acumulado do boletim anterior → linhas do Gerencial; o FD do boletim → "a descontar". Ficam fora as notas de material (SAP), as linhas CP (outro contrato) e o mês de lançamento escolhido pelo analista.

## Teste do MÊS com o BM 04 — FEITO (09/11/2026, só leitura; nada da ferramenta mudou, nada publicado)
- Autorizado pelo Felipe nesta conversa ("Sim, ler o BM 04"). Lido só `Medições\202608\202608 - MEDIÇÕES - STM\2026.08 - SANTA MARIA - BM 04 - ZANETTE - INFRA.pdf`.
  Na mesma pasta há "BM 04 - ZANETTE - EXTERNO" e "OBRAS EXTERNAS" (podem ser as linhas ZANETTE-CP): **não lidos**, falta autorização.
- O PDF é **escaneado (imagem, sem texto)**. Li as páginas como imagem (ampliadas), sem script. Leitor de PDF instalado só na pasta temporária da conversa.
- Atenção: a página "Resumo da medição" desse arquivo traz a **MEDIÇÃO 03** (ago/26, R$ 2.080.521,77). As páginas de itens são a **MEDIÇÃO 04** (R$ 1.941.267,36).
  Os dois aparecem no "Relatório de medições" (pág. 3). Então tenho os valores por disciplina das duas.
- **Regra do mês achada: o Gerencial de set/26 = MEDIÇÃO 03 + MEDIÇÃO 04** (o Gerencial de ago/26 = MEDIÇÃO 02; o BM 05 vai para out/26).
  Ou seja, o boletim entra no Gerencial do mês em que **já está fechado/assinado** quando o analista fecha, não no "mês de referência" escrito nele.
  Conferido item a item:
  - Muro U2: Gerencial set 363,85 m / R$ 259.354,20 = med. 03 R$ 160.236,86 + med. 04 139,05 m R$ 99.117,33.
  - Drenagem U1 tubo DN600: set 975 m / R$ 852.754,47 = med. 03 382 m R$ 334.104,83 + med. 04 593 m R$ 518.649,64.
  - Terraplanagem U1 (pavimentação): set R$ 299.791,70 = med. 03 + med. 04 (R$ 149.895,85 cada).
  - Indireto Zanette: set R$ 176.417 = med. 03 + med. 04 (R$ 88.209,74 cada).
  - Água U1, Esgoto U1, Rede elétrica U1/U2, Água U2 (130,90 m R$ 15.424,77): set = med. 04 exato (nada na med. 03).
  - **"FATURAMENTO DIRETO - A DESCONTAR" de set** = FD da med. 03 + FD da med. 04: Drenagem −266.516,27 (218.004,80 + 46.035,60 + 2.475,87) e Muro −243.943,92 (146.310,17 + 97.633,75). Bate no centavo.
    O de ago (−141.097,95 e −62.249,50) = FD da med. 02 (R$ 203.347,45). Bate.
- **Total:** med. 03 + med. 04 = R$ 4.021.789,13. Linhas da Zanette no Gerencial set (sem CP, com o FD somado de volta) = R$ 3.718.267,93.
  A diferença (R$ 303.521) são **exatamente as duas diferenças do teste de 05/11**:
  1. **Água U2 da med. 03 = R$ 303.435,42** — está no boletim, não está no Gerencial (categoria "REDE DE ÁGUA - UNIQUE 2" fora do RESUMO).
  2. **Entulhos U1 da med. 04 = R$ 83,28** (carga 6,27 m³ R$ 18,45 + transporte 24,42 R$ 64,83) — o "Terraplenagem +R$ 83" do teste de 05/11.
- Curiosidade: o muro U1 da med. 04 vem como 66,78 m a R$ 297,00 (R$ 19.833,13); o Gerencial lança o mesmo valor como 27,82 m a R$ 712,80 (preço do contrato).
- **Conclusão:** com os boletins, a ferramenta consegue montar o Gerencial da Zanette (serviço, quantidade, valor e o "a descontar"), sem regra feita à mão.
  Regra do mês: entram no mês os boletins fechados até o fechamento. Os dois "erros" de set/26 o boletim mostra na hora (valor medido que não foi para o Gerencial).

## Linhas ZANETTE-CP com o BM 04 "EXTERNO" — FEITO (09/11/2026, só leitura; nada publicado)
- Autorizado pelo Felipe nesta conversa ("Sim, ler"). Lido `Medições\202608\202608 - MEDIÇÕES - STM\2026.08 - SANTA MARIA - BM 04 - ZANETTE - EXTERNO.pdf` (tem texto).
  O "OBRAS EXTERNAS.pdf" é **o mesmo arquivo** (mesmo código de conferência/hash), então não foi aberto.
- É um **segundo contrato da Zanette**, de mesmo número de LOF (4600231792), objeto "INFRA ESTRUTURA COMPLETA - OBRA EXTERNA", **R$ 4.000.000**:
  "REDE ÁGUA E ESGOTO ELEVATÓRIA" R$ 1 mi (o adiantamento) + "OBRAS EXTERNAS" R$ 3 mi. Medições: 01 R$ 412.060 · 02 R$ 1.087.940 · 03 R$ 1.279.999,99 · 04 R$ 220.000 (ago/26).
  Faturamento direto acumulado R$ 1.847.285,35 (elevatória R$ 587.940; obras externas R$ 1.259.345,35: aluguel de máquinas, concreto, combustível, aço).
- **O que bate com o Gerencial (ZANETTE-CP):**
  - Adiantamento elevatória R$ 1.000.000 (100%) = Gerencial jun 209.788 + jul 790.212.
  - Recalque de esgoto/elevatória/adutora R$ 500.000 (100%): **a medição 04 é 0,44 = R$ 220.000 = Gerencial set** (e os 280.000 de ago). Mesma regra do mês da infra.
  - Cascalhamento e abertura da via de acesso BR-040 R$ 500.000 (100%) = Gerencial jul + ago + set (64.147 + 295.445 + 140.408).
- **O que NÃO bate:** os 11 serviços de pavimentação externa estão medidos a **50% cada = R$ 1.000.000** no boletim.
  No Gerencial, até set/26, só R$ 344.490,55: escavação 1ª cat., compactação e jazida **cheias (100% do contrato)** + R$ 29.765 da estabilização solo/areia 6%; o resto está como previsão (out/nov).
  Ou seja, o analista **não** segue o boletim nessas linhas: parece encher os serviços em ordem com o valor do SAP (regra "adiantamento até o teto, o que passa vai para Obra externa").
  Diferença acumulada: R$ 655.509,44 a menos no Gerencial. Pode ser faturamento direto que ainda não está no SAP ou está em outra categoria → **perguntar ao analista**.
- Conclusão: as linhas CP vêm deste contrato. Os itens "por verba" (adiantamento, recalque, cascalhamento) batem com o boletim; a pavimentação externa é preenchida de outro jeito.

## Gerencial de set/26 MONTADO e comparado com o Excel — FEITO (09/11/2026, só leitura; nada publicado)
- Pedido do Felipe: montar o Gerencial do mês 9 e comparar com o Excel do analista, para entender o que precisa bater.
- Script: `Esboços\Apuração - Gerencial teste\montar_gerencial_set.py` → `gerencial_set_montado.json`.
  Página: `montar_pagina_set.py` + `molde_comparacao_set.html` → **`Gerencial set-26 - montado x Excel.html`** (abrir no Edge). Só o Claude roda.
- Como monta: Gerencial ago/26 (base) + apuração set/26 (dinheiro, pelo dicionário) + boletins (serviço e quantidade da Zanette:
  "até o BM 04" do BM 05 menos o acumulado de agosto; FD "a descontar" do boletim; "já descontado" do SAP) + boletim EXTERNO
  (itens por verba pelo boletim; o resto do dinheiro do SAP enche a pavimentação externa em ordem — regra do analista, reproduzida e bateu).
- **Resultado:** montado R$ 4.496.617,01 = SAP R$ 4.496.615,60. Excel R$ 4.193.096,09. Diferença R$ 303.520,92 = Água U2 (R$ 303.435,42, fora do RESUMO)
  + entulhos U1 (R$ 83,28) + R$ 2,22 de arredondamento no indireto Zanette. 9 de 11 disciplinas e 47 de 56 serviços com valor no mês batem;
  os outros são essas mesmas diferenças + o nome da linha nova do canteiro (mesmo valor).
- **Níveis do que precisa bater** (explicado ao Felipe): 1) total do mês (SAP); 2) por disciplina; 3) por serviço (boletim); 4) tendência/riscos/destaques = opinião do analista, só guardar.
- Pasta Medições (liberada): Santa Maria tem boletins abr–set/26. Paisagismo Terral (R$ 82.110) e A C Santos do Prado (R$ 152.442), ago/26, são da **obra de lançamento**:
  não estão na apuração do loteamento nem no Gerencial. Não entram.
- Leitor de PDF (pdfplumber) instalado só na pasta temporária desta conversa. Os valores do BM 04 EXTERNO estão escritos no script (o texto do PDF sai embaralhado).
- Backup antes de mexer neste arquivo: `_backup\20261109_antes_gerencial_set_montado\`.
- **Esboço no visual do painel (09/11, pedido do Felipe para avaliar o visual):** `Gerencial set-26 - visual no painel (esboço).html`
  (molde `molde_painel_set.html`, gerado por `montar_pagina_set.py`). Mesmo topo, barra, tabela e quadro lateral da página Gerencial
  (o CSS e os logos da página são copiados para dentro do esboço na hora de gerar; a página Gerencial **não** foi mexida).
  Santa Maria set/26: disciplina → serviços, Previsto, Realizado acum., Saldo, Quant. e Valor do mês, coluna extra "Excel set/26",
  origem (↔ boletim / SAP), ✓/⚠ contra o Excel, filtro "⚠ Diferente do Excel" e quadro lateral com os 4 níveis e as diferenças.
  Botões desligados (é só visual). Para virar a página de verdade: decisão do Felipe → conversa dona do Gerencial ("Inicio Planejamento e Controle") → "Publicações".
  Observação vista no esboço: a linha PEAD DN63 da Água U2 tem previsto R$ 67 mil em ago e R$ 278 mil no Excel de set (o analista mudou o previsto no mês);
  o esboço usa o previsto de agosto, por isso o saldo fica negativo nessa linha.

## Gerencial de set/26 de TODAS as obras no Banco de dados — FEITO (11/11/2026; nada publicado)
- Pedido do Felipe: "disponibilizar no banco de dados o gerencial de todas as obras do mês 9, para ver o que bateu com o gerencial manual".
  Autorizado nesta conversa: apurações de set/26 das 8 obras que faltavam (pasta `202610 - Outubro`), Gravar na pasta `Gerenciais` do Banco de dados, usar também os boletins.
- Script: `Esboços\Apuração - Gerencial teste\montar_gerencial_set_todas.py` (`--gravar` grava no Banco; sem ele grava em `_saida_teste\`). Só o Claude roda.
  Página de conferência: `montar_pagina_conferencia_todas.py` + `molde_conferencia_todas.html` → **`Gerencial set-26 - todas as obras (montado x Excel).html`** (abrir no Edge).
- **Gravado em `Banco de dados\Planejamento e Controle\Gerencial\Gerenciais\`** (a pasta estava vazia): `Gerencial_<OBRA>.json` de 10 obras, no formato da página Gerencial
  (o Gerencial de ago/26 lido igual ao botão "Importar Gerencial (Excel)" + set/26 lançado como "Trazer apuração do mês", **EM ABERTO**, ref. Set/26).
  Conferido: a página abre as 10 sem erro; previsto e realizado de agosto batem no centavo com o Excel (Votorantim: + a linha 662 sem fornecedor fora do SUBTOTAL, como a página faz).
  Campos a mais que a página ignora: `conf` em cada linha (valor e quantidade do Excel de set/26 do analista) e `nota` nas linhas novas; `vinculos` = dicionário aprendido.
- Como monta: dinheiro = apuração do analista; dicionário aprendido sozinho (meses set/25–ago/26 da própria planilha); categoria que já existia e nunca foi ao Gerencial = "não entra";
  o que a ferramenta só sabe o contrato/bloco (falta boletim) ou categoria nova vai para o bloco novo **"SET/26 - A DIVIDIR OU CLASSIFICAR"** (o total fecha com a apuração).
  Santa Maria = o montado com boletins de 09/11 (serviço e quantidade).
- Três jeitos de apuração achados: categoria + mês (8 obras); **tabela dinâmica por PEP** com ACUMULADO M e M-1 (Eldorado, Parque Vitória, Alto São Fernando: mês = M − (M-1),
  aprendizado pelo acumulado; o nível da tabela vem do recuo da célula); Santa Maria com boletim.

  | Obra | Apuração set | Montado | Excel analista | Diferença | No bloco certo | A dividir |
  |---|---|---|---|---|---|---|
  | Santa Maria (boletins) | 4.501.447 | 4.496.617 | 4.193.096 | +303.521 (Água U2 fora do RESUMO, já explicado) | 99,9% | 4.033 |
  | Eldorado (PEP) | 2.169.584 | 2.086.192 | 1.353.297 | +732.895 | 55,7% | 1.179.287 |
  | Esmeraldas | 347.845 | 244.280 | 150.606 | +93.675 | 68,9% | 122.766 |
  | Five Funada | 560.386 | 517.258 | 410.448 | +106.810 | 50,3% → **94,3%** (11/11) | 305.392 → **113.481** |
  | Mantiqueira | 770.681 | 330.317 | 476.344 | −146.027 | 31,1% | 164.797 |
  | Monte Mor | 2.440.152 | 1.159.816 | 1.220.878 | −61.062 | 52,8% → **68,5%** (11/11) | 391.534 → **199.758** |
  | Parque Vitória (PEP) | 710.490 | 617.562 | 751.530 | −133.968 | 14,4% | 273.941 |
  | Smart Urba Ribeirão | 1.347.684 | 1.353.598 | 1.417.341 | −63.743 | 13,7% | 1.204.616 |
  | Vista da Serra | 981.039 | 937.332 | 976.376 | −39.044 | 15,1% → **96,0%** com o BM 07 (11/11) | 789.612 (MENOTIS BM 07) → **0** |
  | Votorantim | 993.215 | 885.172 | 990.108 | −104.936 | 17,9% → **51,8%** (11/11) | 557.422 → **13.447** |
- **Pararam (avisar o Felipe):** Botanique, Canaã e Floratta — não há apuração delas na pasta `202610 - Outubro`. Alto São Fernando — a tabela dinâmica tem a coluna do
  mês anterior rotulada JUNHO (aba PJ) e MARÇO/FEVEREIRO (aba CP); M − (M-1) daria −R$ 300.154,39: não dá para confirmar que fecha set/26.
- Achados: (1) **a página Gerencial NÃO importa o Excel da Votorantim** (cabeçalho "Atividade" e colunas "QUANT.1", "P. TOTAL1": a aba virou Tabela do Excel) → levar à conversa dona do Gerencial;
  (2) o RESUMO de cada analista tem formato diferente (não deu para usar como lista do que entra); (3) Eldorado: a apuração por PEP dá R$ 2,17 mi e o Excel R$ 1,35 mi — perguntar ao analista.
- **Boletins: só a Santa Maria está com boletim.** Nas outras o valor "a dividir" é o que o boletim resolve (ex.: Vista MENOTIS BM 07 R$ 789.612; Ribeirão R$ 1,2 mi). Próximo passo: obra a obra,
  começando pelas de maior valor a dividir (Ribeirão, Eldorado, Vista, Votorantim). Pasta Medições já liberada (09/11).
- Santa Maria na página: o quadro lateral mostra "distribuído em 0 linhas" (o montado com boletim divide por serviço, não por categoria). Só aparência.
- Backup antes de mexer neste arquivo e no AVISOS: `_backup\20261111_antes_gerencial_set_todas\`.
- **Onde parou (11/11, fim da conversa; seguir nesta ordem, aguardando o Felipe):**
  1. ~~Apurações de BOT, CNA e FLO~~ RESPONDIDO (11/11): o Felipe disse que **essas não foram apuradas em set/26** e autorizou olhar a 202609. Achado (só leitura):
     - **BOT**: `202609 - Setembro\BOTANIQUE\ENG213 - Custos Obras Urbamais (11).xlsx` = **extração do SAP sem classificação** (emitida 16/09, 4.859 linhas, set/22 a set/26;
       set/26 parcial, 51 linhas R$ 984 mil; jul/26 R$ 12,1 mi). Histórico classificado: só `202605 - Maio\20260215 - CJI3 - BOT.xlsx` (RESUMO "REAL. ABRIL-26";
       aba `CJI3 - ACUMULADO` com MÊS/ANO APURAÇÃO + OBRA/OUTROS + CATEGORIA FINAL, 3.905 linhas até mai/26, 65 categorias). De mai/26 a set/26 não há classificação.
     - **FLO**: apurações em jan, fev, abr, mai, jun (abas PEP: PJ, COMPL, ELE, SIN, SAA…) e `202608 - Agosto\20260901 - CJI3 - FLO.xlsx` (dados até ago/26; RESUMO fala "JULHO/26"
       e tem o título "SMART URBA RIBEIRÃO" copiado). Nessa última, o histórico até 04/26 virou uma categoria só ("FLO - CUSTO OBRA ATÉ 04/26", 4.030 linhas) → serve pouco
       como dicionário; o detalhe por serviço está nas abas PEP/BM das apurações antigas. Também há "RECLASSIFICAÇÃO PLACE" (Floratta Place cancelado).
     - **CNA (Canaã)**: nenhum arquivo em nenhum mês de 2026 (busca só pelo nome).
     - Plano do Felipe: ele vai tirar uma extração do SAP mais pra frente → **bom teste da sugestão automática de categoria** (BOT: aprender com a apuração de abr/26 e sugerir mai–set/26).
     - **TESTE FEITO (11/11, só leitura):** `Esboços\Apuração - teste sugestão\teste_bot_excel.py` (mesma regra do pedido: pedido/material + Teste 2 + família de medição; firme = 90% e 2 casos)
       → `resultado_bot.json` e **`Botanique - sugestão de categoria (extração SAP 16-09).xlsx`** (cada linha nova com a categoria sugerida, o costume usado e a firmeza).
       - Cruzamento extração × apuração por doc + classe + valor + período (**sem PEP/objeto: o SAP trocou o PEP de ~300 lançamentos depois da apuração**). 3.474 de 3.494 casaram; **1.170 linhas novas**.
       - Prova (aprende até mar/26, sugere abr e mai/26, compara com o analista): linhas certa 202 / errada 50 / do zero 115 (de 367); **valor certo só 15,6%, errado 16,6%, do zero 67,9%**.
         Erro maior: diesel da terraplenagem ("BOT - TPL - DIESEL", R$ 143 mil) sugerido como "INDIRETO - CARRO-COMBUSTIVEL". Do zero: 1ª medição de contratos novos (BM01; família só nasce no 2º número).
       - Linhas novas (mai–set/26): **659 de 1.170 com sugestão (56%), mas só 7,7% do valor**. O valor sem sugestão é de coisa que o histórico nunca viu:
         "PROV APORTE COND BOTANIQUE" (R$ 7,5 mi + 1,9 mi + 0,5 mi em jul/26), "Lançamentos Urbanização MM.2026" em OBRAS DE CONTRAPARTIDA (~R$ 5 mi, mar–ago),
         WR CERQUEIRA (o analista divide a mesma nota em TPL/PAV/DRP/SAA - BM nº → precisa do boletim), POLITEJO (tubos, fornecedor novo).
       - Conclusão: na Botanique a regra ajuda no **miúdo do dia a dia** (indireto, canteiro, alimentação, outras áreas), mas o **dinheiro grande** precisa do analista ou do boletim.
         Pergunta para o Felipe/analista: APORTE COND e Lançamentos Urbanização entram no custo da obra? Em qual categoria?
       - 11/11: o gestor respondeu "preciso de mais contexto". Levantado (só leitura) e mandado ao Felipe um texto com números:
         APORTE = R$ 9,93 mi (classe 3101020001; jul/26, estornado e relançado como "PROV APORTE" em ago/26): Materiais PP 7,50 mi, Contrapartida 1,95 mi, Terreno 0,47 mi, Judicial 18 mil.
         URBANIZAÇÃO = R$ 5,07 mi de fev a ago/26 (classe 3101020000, PEP Obras de Contrapartida, um lançamento por mês; nenhum estava na apuração de abr/26).
         Como outras obras fazem: **Ribeirão** aporte → "SURIB - OUTRAS ÁREAS" (fora) e a parte de contrapartida → "TAXA CP"; **Floratta** urbanização → "NÃO IDENTIFICADO NA CONTROLADORIA";
         **Votorantim** urbanização → "TAXA CONTRAPARTIDA". Na Botanique, contrapartida até abr/26 → "AVENIDA CIRCULAR | RUA 19 - FASE 1" (R$ 2,2 mi).
       - **Resposta do gestor (11/11):** aporte por PEP: Obras de Contrapartida R$ 1,95 mi = OBRA (serviço de contrapartida); Custo Materiais PP R$ 7,50 mi = depende do item;
         Terreno R$ 0,47 mi e Processos Judiciais R$ 18 mil = NÃO é obra. Urbanização: **não há categoria fixa**; na Botanique só houve a Avenida Circular/Rua 19, mas virão
         outros serviços (adutora, emissário, sinalização, paisagismo de contrapartida, rotatória…), em todas as obras.
         **Regras gerais (valem para a sugestão em qualquer obra):** projeto do LOTEAMENTO + PEP superior ASC → via de regra OBRA; projeto de CONTRAPARTIDA → via de regra
         tudo OBRA, qualquer PEP; PRÉ-PROJETO (PP) → sem regra (projeto provisório, mistura obra e outras áreas).
         Conferido no histórico da BOT: "LOT. BOTANIQUE CUIABÁ | ASC" = 393 OBRA × 7 OUTROS (bate); PP "CONDOMINIO RECANTO DO MOINHO 2" mistura OBRA e OUTROS (bate).
         Achado: aporte e urbanização estão no projeto **"COND BOTANIQUE CUIABÁ"** (condomínio), que não é nem loteamento nem contrapartida → a regra do gestor não cobre; vale perguntar quando for a hora.
       - **Felipe (11/11): a Botanique teve só UMA apuração → histórico pequeno demais para valer como regra.** Uma analista nova (entrou hoje) vai fazer a apuração completa da obra até o mês atual.
         Teste da BOT fica parado; refazer depois dessa apuração. Ideia para a sugestão: usar projeto + PEP superior como 1º passo (obra × não obra) antes da categoria.
  2. ~~Lista de códigos~~ **CONFIRMADA pelo Felipe (11/11)** e salva na memória (`codigos-das-obras`): ASF=Alto São Fernando, BOT=Botanique Cuiabá, BUONA=Buona Vita,
     CNA=Smart Urba Canaã, ELD=Eldorado, ESM=Esmeraldas, FIVE=Five Funada, FLO=Floratta, JDM=Jardins da Mantiqueira, PQV=Parque Vitória (Gerencial "PAQ VIT"), RMM=Reserva Monte Mor,
     **SDA=Solar das Acácias** (só em `Medições\202609\202609 - MEDIÇÕES - SDA`: BM 01 da 3R e BM 01 da HJSF Fadini, obra de lançamento), STM=Santa Maria, SURIB=Smart Urba Ribeirão,
     VISTA=Vista da Serra, VOT=Reserva Votorantim.
  3. **Boletins — RIBEIRÃO FEITO (11/11, gravado no Banco; nada publicado).** Novo `Esboços\Apuração - Gerencial teste\boletim_xlsx.py` (lê o boletim em Excel: abas
     "BOLETIM ANALÍTICO" e "PLOT2 - RESUMO") + lista `BOLETINS` e `aplicar_boletins()` em `montar_gerencial_set_todas.py`. Rodado só `SURIB --gravar`; a obra SURIB foi trocada
     dentro de `conferencia_set26_todas.json` e a página de conferência gerada de novo. Backup: `_backup\20261111_antes_boletins_SURIB\`.
     - Boletins de set/26 = pasta `Medições\202608` (mês ref. ago/26): Fadini PAV BM 07, Fadini INFRA BM 11, DGB BM 01. **Líquido do boletim = categoria do SAP no centavo**
       (BM 07 R$ 349.335,95 sem a vigilância; BM 11 R$ 75.574,74).
     - **Como o analista faz (confirmado no Excel de set/26):** valor BRUTO de cada item na linha do serviço + FD da disciplina na linha "DESCONTO ..." (negativo).
     - Casamento item → linha sem regra à mão: mesmo preço unitário do contrato; senão mesmo acumulado até o mês anterior; senão nome. Os 10 itens casaram certo.
     - **DGB:** boletim R$ 775.117,52, SAP R$ 681.315,04 (diferença = "COMPLEMENTAR" R$ 93.802,48, reajuste). O analista pôs o valor do SAP inteiro na capa CBUQ 5 cm
       (q = valor ÷ R$ 58,71 = 11.604,75 m²) e nada na pintura de ligação. A ferramenta faz igual e avisa. **Perguntar ao analista** por que o SAP não tem o complemento.
     - **Achado:** o boletim BM 11 mede "Espalhamento e compactação do bota-fora" 99,80 m³ = R$ 399,20, e o analista **não lançou** no Excel.
     - Placar Ribeirão: no bloco certo 13,7% → **85,0%**; linhas que batem 2 → 14; a dividir R$ 1.204.616 → **R$ 173.965** (brita e tampas do FD, viagens).
     - **O que ainda não bate é do DICIONÁRIO aprendido (não do boletim):** (a) INDIRETO - VIGILÂNCIA / CONTROLE TEC / VIAGENS / TOPOGRAFIA o analista põe na linha
       "CUSTO INDIRETO - <MÊS>" (soma bate no centavo R$ 95.082,14), o encaixe aprendido mandou para linhas da Fadini; (b) "NAO CONSIDERAR (COFINS)" −R$ 68.302 foi parar no desconto
       do esgoto (o nome diz "não considerar"); (c) notas de material FD (brita R$ 164.375, tampas R$ 4.250): o analista cria linhas novas "MATERIAIS - PAVIMENTAÇÃO - ..."; bloco de concreto
       R$ 13.618 ele põe na drenagem SUPERFICIAL (KGB BLOCOS), o dicionário pôs na profunda. Sugerido ao Felipe: regras simples por nome (INDIRETO-* → custo indireto; NAO CONSIDERAR → fora).
     - **Regras pelo nome — FEITO (11/11, aprovado pelo Felipe; gravado só o Ribeirão):** `regra_nome()` em `montar_gerencial_set_todas.py`, antes do dicionário aprendido:
       "NAO CONSIDERAR ..." → fora do Gerencial; "INDIRETO - ..." (menos RATEIO) → linha "CUSTO INDIRETO - <MÊS>/aa" do mês, a não ser que o dicionário já mande para uma linha
       do bloco INDIRETO. Rodado em todas as obras sem gravar: **só o Ribeirão muda** (as outras não têm essas categorias com esses nomes). Ribeirão: diferença para o Excel
       −R$ 63.743 → **+R$ 4.559**; no bloco certo 85,0% → 87,1%; linhas que batem 14 → 16. O que sobra: bota-fora R$ 399 que o analista esqueceu, manutenção de canteiro (~R$ 2 mil)
       e as notas de material FD (brita R$ 164.375 e tampas R$ 4.250: o analista criou linhas novas; bloco de concreto R$ 13.618 em drenagem superficial).
       Esmeraldas e Parque Vitória rodados de novo com os arquivos atuais: **resultado igual** ao de antes (a mudança das 09:36 não alterou nada) → item 4 resolvido para elas.
       Backup: `_backup\20261111_antes_regras_nome_dicionario\`.
     - **Boletins — ELDORADO FEITO (11/11, gravado só `Gerencial_ELDORADO.json`; nada publicado).** Boletins de set/26 = `Medições\202608\202608 - MEDIÇÕES - ELD`:
       Nóbrega Pimenta BM 01 (pavimentação), Petrus BM 04 e Engemec BM 04 (meio-fio), Petrus BM 01 e Engemec BM 01 (passeio). São **PDF**: Nóbrega tem texto;
       Petrus/Engemec são escaneados (lidos como imagem). Os números estão escritos na lista `BOLETINS["ELD"]` (campo `dados`), como o BM 04 EXTERNO da Santa Maria.
       Os outros PDFs da pasta (locações, alimentação, topografia, vigilância…) não foram usados: são serviços de 1 linha, o dicionário já resolve.
       - **Líquido do boletim = SAP, conferido pelo PEDIDO** (apuração por PEP junta boletim + material): Nóbrega R$ 824.879,72 = pedido 4509620950 (= categoria
         "PAVIMENTAÇÃO > PAVIMENTAÇÃO" inteira); meio-fio R$ 18.347,63 = pedidos 4509619580 (Petrus) e 4509621231 (Engemec); passeio R$ 9.949,50 = 4509625935 (Petrus) e 4509630874 (Engemec).
       - Código novo em `montar_gerencial_set_todas.py`: `pedidos_sap()` (lê a aba CJI3 da apuração, linhas do fornecedor de 01/08 até a data do arquivo); no cfg do boletim:
         `dados` (boletim em PDF), `bloco` (só linhas dentro de "LOTEAMENTO": há linhas iguais na Via de Acesso/contrapartida), `parcial` (tira só o líquido do boletim da categoria;
         o resto continua "a dividir"; destino da categoria vira "dist" = linhas do boletim + resto), `q_pelo_preco_do_gerencial` (unidade/preço diferentes: quantidade = valor ÷ preço da linha).
         Item sem linha do fornecedor → **linha nova ao lado** da linha do mesmo serviço e preço (Engemec passeio ao lado da Petrus, linha 453 — o analista fez igual).
         Centavos de arredondamento do PDF ficam no item maior. `linha_desconto()`: no empate prefere "DESCONTO" a "DESCONTADO". Ribeirão rodado de novo sem gravar: **igual** (+R$ 4.559; 87,1%).
       - Resultado: **a dividir R$ 1.179.287 → R$ 297.812**; no bloco certo 55,7% → **66,8%**. Meio-fio Petrus/Engemec e passeio Petrus/Engemec batem com o Excel no valor e na quantidade.
       - **ACHADO (perguntar ao analista): o Excel de set/26 NÃO tem a medição da Nóbrega BM 01.** Boletim assinado em 31/08, pago no SAP em 25/09 (pedido 4509620950), mas no Excel
         de set/26 só está o "DESCONTADO" R$ 495.824 (nota NTA de CAP). A ferramenta lança: RR2C R$ 79.823,83 (L305), CBUQ R$ 1.061.399,89 (L306) e −R$ 316.344 no "DESCONTO MÃO DE OBRA URBA" (L309).
         Isso é a maior parte da diferença da obra (+R$ 732.895, que não mudou). Quantidade: o Gerencial tem CBUQ em m³ a R$ 1.348,67 e RR2C a R$ 2,98 (o boletim: m² a R$ 43,30 e R$ 3,26) →
         a ferramenta pôs quantidade = valor ÷ preço da linha (787 m³ e 26.787 m²); o boletim diz 24.514,43 m² nos dois. Perguntar também qual unidade/preço o analista quer.
       - O que sobra "a dividir" não é de boletim: concreto do meio-fio R$ 78.943 (o analista: "acréscimo de concreto" 55.552 + "concreto Miami" 23.391) e do passeio R$ 27.677
         (concreto usinado 20 MPa); "PAVIMENTAÇÃO > BASE" R$ 159.158 (brita); bocas de lobo, PVs, canteiro. É do dicionário (material comprado → linha de material do bloco).
       - A Nóbrega BM 02 (pasta 202609, assinada em 07/10) e o pagamento de out/26 (R$ 284.530) ficam para out/26 (regra do mês).
       - Backup: `_backup\20261111_antes_boletins_ELD\`. Leitor de PDF (pdfplumber/pypdfium2) só na pasta temporária da conversa.
     - **Boletins — VISTA DA SERRA FEITO (11/11, gravado só `Gerencial_VISTA_DA_SERRA.json`; nada publicado).** Vista da Serra = Residencial **Água Fria** (sigla AGF nos boletins).
       Boletim de set/26 = `Medições\202608\202608 - MEDIÇÕES - VISTA\202608_-_AGF_-_BM_07_-_MENOTIS_-_INFRA_E_TERRAPLENAGEM.pdf` (PDF com texto; números escritos em
       `BOLETINS["VISTA"]`, campo `dados`). Os outros dois PDFs da pasta (Nova Era topografia BM 01, AM Gouveia BM 03 caminhão-pipa) não foram usados (1 linha cada / obra de lançamento).
       - **Líquido do boletim = SAP:** bruto R$ 943.233,94 − FD R$ 153.621,45 = R$ 789.612,49 = categoria "MENOTIS - BM 07" (o PDF escreve ,50 por arredondamento).
       - Código novo: `encher_mesmo_preco()` (opção `encher_mesmo_preco` no cfg). O boletim tem **1 item de corte e 1 de aterro**; o Gerencial tem várias linhas com o mesmo preço
         (vias, bacia, patamarização de lotes, jardim de chuva). Regra: a linha já começada (casada pelo acumulado) recebe até o saldo; o que passa enche as outras linhas do mesmo preço,
         **de baixo para cima**, até o previsto. Foi o que o analista fez nas duas atividades (corte: vias 3.564,42 + lotes 11.782,15 + bacia 11.345,43 m³; aterro: vias 1.983,10 + lotes 8.240 +
         bacia 6.559,25 m³) — **a ordem foi vista só neste caso; confirmar com o analista** (o boletim não diz onde foi o corte/aterro; jardim de chuva ficou sem nada).
       - Correção: `linha_desconto()` ignora a palavra "REDE" (o FD do "REDE DE ESGOTO" ia para "DESCONTO FD. REDE DE ÁGUA"). Ribeirão e Eldorado rodados de novo sem gravar: **iguais**
         (+R$ 4.559 / 87,1%; a dividir R$ 297.812 / 66,8%).
       - Resultado: **a dividir R$ 789.612 → R$ 0**; no bloco certo 15,1% → **96,0%**; blocos que batem 2 → 6 de 8; linhas que batem 4 → 23 de 31. **Os 17 itens do boletim e os 2 FD
         (drenagem −32.024,60, esgoto −121.596,85) batem com o Excel no valor e na quantidade.**
       - O que ainda não bate (não é do boletim): diferença total −R$ 39.043,82 = **custo indireto** (Excel R$ 63.382,00 × montado R$ 31.013,22: +32.368,78) + **"FD. DRENAGEM PROFUNDA -
         MATERIAIS DIVERSOS" R$ 6.675,04** no Excel. A ferramenta deixou fora "AGUA FRIA - OUTRAS AREAS" (R$ 43.401,84) e SEGURO (R$ 305,60) → perguntar ao analista de onde vêm esses dois valores.
         Também é do dicionário: passeio 3R (ferramenta na linha "LANÇAMENTO", analista na "ADITIVO") e Praças (A&M Gouveia / grama na linha de urbanização / paisagismo) — o bloco bate.
       - Achado pequeno: PV 600 da drenagem — o Gerencial de ago tem 47 PVs, o boletim tem 45 até a medição 06 (2 PVs = R$ 7.000 a mais no Gerencial).
       - Backup: `_backup\20261111_antes_boletins_VISTA\`. Leitor de PDF só na pasta temporária da conversa.
     - **Boletins — DEMAIS OBRAS FEITO (11/11, autorizado pelo Felipe: "pode ir seguindo todas as obras"; nada publicado).** Gravados `Gerencial_RESERVA_VOTORANTIM.json`,
       `Gerencial_FIVE_FUNADA.json`, `Gerencial_RESERVA_MONTE_MOR.json`; trocados em `conferencia_set26_todas.json`; página gerada de novo. Backup: `_backup\20261111_antes_boletins_todas_obras\`
       (script, `boletim_xlsx.py`, conferência, página, os 10 `Gerencial_*.json` e este arquivo). Ribeirão, Eldorado e Vista rodados de novo sem gravar: **iguais**.
       - **Votorantim — OBRAGEN medição 13** (`Medições\202608\...\202608_BM_VOT_OBRAGEN_MED13.xlsx`, outro modelo de Excel: abas "BM" e "RESUMO" → leitor novo `bx.ler_aba_bm()`).
         O SAP paga em **uma categoria por disciplina** ("OBRAGEN <DISCIPLINA> BM13") → um cfg por disciplina (opção nova `disciplinas`). **Líquido = SAP nas 6 disciplinas, no centavo**
         (terraplenagem 125.124,00; drenagem profunda 20.056,23; esgoto 126.308,38; água 3.334,44; pavimentação 289.038,09; drenagem superficial 170,16). Os 31 itens casaram
         (quase todos pelo acumulado anterior, que bate com o Gerencial de agosto); FD de cada disciplina → "MATERIAL - FATURAMENTO DIRETO (A DESCONTAR)" (a disciplina está no bloco de cima).
         Resultado: a dividir R$ 557.422 → **R$ 13.447**; no bloco certo 17,9% → **51,8%**. O que não bate é a reclassificação do analista entre Água (−297 mil) e Esgoto (+307 mil) e o indireto (já visto em 05/11).
         "OBRAGEN CUSTO INDIRETO BM13" (R$ 32.958) ficou com o dicionário (uma linha só no Gerencial).
       - **Five Funada:** RISSI BM 14 (Excel; líquido 163.218,97 × SAP 163.218,95) e Telas Esgalha Essência BM 01 (muro de arrimo; líquido 28.692,61 × SAP 28.692,00) aplicados;
         FD do esgoto (−78.895,16) → "DESC. MATERIAL ESG" e do arrimo (−16.574,99) → "DESC. MATERIAL MURO". Como o lançamento segue o boletim, o total montado ficou R$ 0,63 acima da apuração (centavos/arredondamento).
         **Não aplicados:** RISSI ADITIVO BM 03 (R$ 33.655: o boletim mede **diárias** de escavadeira/caminhão/esteira e o Gerencial tem corte/aterro/bota-fora em m³ → perguntar ao analista) e
         Telas Esgalha BM 05 muro (líquido R$ 33.456,56 não bate com "MURO - TELAS ESGALHA - MEDICAO 05" R$ 30.926,65 → **pulado**, perguntar). Resultado: a dividir R$ 305.392 → **R$ 113.481**; no bloco certo 50,3% → **94,3%**.
       - **Monte Mor:** DLN BM 02 (pavimentação; líquido R$ 191.775,36 = SAP) aplicado: RR2C 15.000 m², CBUQ 15.000 m², mobilização 1. O leitor pega o preço errado nesse Excel
         (coluna de quantidade do contrato), mas o casamento foi pelo acumulado anterior (bate). BJM guaritas (R$ 39.600 no SAP) **não aplicado**: o Excel do BJM não tem a coluna da medição e o PDF
         não foi lido (o Excel do analista divide em guarita 2 / guarita 3 / material). RENASCER BM 01 (R$ 120.518) não tem boletim na pasta 202608. Resultado: a dividir R$ 391.534 → **R$ 199.758**; no bloco certo 52,8% → **68,5%**.
       - **Sem boletim útil (arquivo não mudou):** Esmeraldas (o "a dividir" são reclassificações e materiais), Mantiqueira (BELITA BM 7 sem boletim na 202608), Parque Vitória (o grande é REDE ELÉTRICA
         R$ 136.871, sem boletim; Seno BM 11 é só R$ 5.325,72 de água). Rodados de novo sem gravar: **iguais**.
       - **Alto São Fernando — PULADO:** pelo total não fecha (Excel do analista set/26 = R$ 239.740; apuração M − (M−1) = −R$ 300.154). Continua fora da pasta. Perguntar ao analista.
       - Código mexido: `boletim_xlsx.py` (`ler_aba_bm`; em `casar` só ignora linha que **começa** com "MATERIAL" — "ASSENTAMENTO DE TAMPÃO - SERVIÇO E MATERIAL" é serviço);
         `montar_gerencial_set_todas.py` (BOLETINS VOT/FIVE/RMM, `disciplinas`, `leitor`, cache `_BOL`, `linha_desconto` aceita "DESC." e "A DESCONTAR" com o bloco de cima).
     - **Pasta `Banco de dados\Planejamento e Controle\Gerencial\Gerenciais\` (11/11, fim):** 10 obras com set/26 EM ABERTO (Eldorado, Esmeraldas, Five Funada, Mantiqueira, Parque Vitória,
       Monte Mor, Votorantim, Santa Maria, Ribeirão, Vista). Fora: Alto São Fernando (não fecha), Botanique, Canaã, Floratta (sem apuração de set/26).
     - **DECISÃO DO FELIPE (11/11, conversa "Gerencial set/26 com boletins"):** ele **não vai colher respostas dos analistas agora**. Quer **demonstrar a ferramenta**
       e corrigir a partir da demonstração. Cada pergunta pendente vira, na tela, um **"a confirmar com o analista"** (obra, linha, valor e motivo); Alto São Fernando
       entra com aviso ("total não fecha") em vez de ficar de fora.
       **Onde:** tudo o que for criado para conferir o Gerencial vai **dentro do módulo Gerencial, como submódulo** (`Planejamento e Controle\modulos\gerencial\<submódulo>\`),
       separado de `gerencial.js` (dono: "Inicio Planejamento e Controle"). **Temporário: removido quando a conferência fechar.** A página dos Esboços
       (`Gerencial set-26 - todas as obras (montado x Excel).html`) passa a ser o ponto de partida desse submódulo. Anotado também no AVISOS e na memória.
       Backup: `_backup\20261111_antes_regra_submodulos_gerencial\`.
     - **PASSO 6 — CONFERÊNCIA DETALHADA FEITA (11/11, fim; conversa "Gerencial set/26 com boletins"; só leitura nos dados; nada publicado).**
       Submódulo TEMPORÁRIO: `Planejamento e Controle\modulos\gerencial\conferencia-set26\` (index.html, conferencia.css, conferencia.js, dados.js).
       Abre direto (não pede pasta). 5 abas: Como funciona · As obras · Uma obra no detalhe · Perguntas aos analistas (copiar/CSV/e-mail) · O que corrigir.
       dados.js é gerado por `Esboços\Apuração - Gerencial teste\montar_conferencia_submodulo.py` a partir de `conferencia_set26_todas.json` +
       `analise_set26\analise_<COD>.json` (uma explicação por diferença) + `analise_set26\textos_conferencia.json`. Também guardados: `ler_resumo.py`, `resumos.json`, `BRIEF_analise_diferencas.md`.
       - **Resultado:** 10 obras, **159 diferenças explicadas** (134 comprovadas, 21 prováveis, 4 sem explicação), **64 perguntas prontas** aos analistas.
         Toda linha com diferença > R$ 10 está em algum item, e a "ponte" de cada obra (apuração do SAP → ajustes → Excel do analista) **fecha no centavo nas 10**.
       - **DESCOBERTA PRINCIPAL:** o analista fecha o mês na aba **RESUMO** da apuração: valor do mês = **AC. SET − AC. AGO** por categoria (acumulado = CJI3 + ME2L
         + colunas digitadas à mão: TRANSF. OUTRAS OBRAS, TRANSF. DIEGO, 9,25% RISSI, PROVISÃO PEDIDO, VERIFICAR PRÓXIMO MÊS…). A ferramenta usava só as linhas com MÊS/ANO = set/26.
         Daí vêm 3 tipos de diferença: notas antigas que mudaram (ex.: VOT CORR PLASTIK R$ 301.931,43 trocou Água→Esgoto), ajustes à mão (VISTA salários R$ 29.450,06/mês;
         VOT TRANSF. DIEGO R$ 21.235,86) e entra/fora pela **seção do RESUMO** (fora do total OBRA = Demais custos/Reclassificações/Outras áreas não vão ao Gerencial;
         custo indireto do mês = seção INDIRETO − rateio 3080, inclui vigilância, seguro, SSMA, juros).
         Obras por PEP: ELD — o analista divide cada PEP por serviço nas abas TPL/PAV/DRS/DRP/ESG/SAA/CPL/PSG e cada bloco bate com o PEP; PQV — a aba PQVIT tem 2ª tabela
         (CONTRAPARTIDA, R$ 72.549,95) que a ferramenta não lê, e o custo indireto do Excel é "a sobra" para o acumulado bater (−107.993,23).
       - **Achados para conversar com analistas:** ELD — Nóbrega BM 01 (R$ 824.879,72) está na aba PAV mas não foi ao Excel; FIVE — linha 44 do RESUMO (RISSI aditivo med. 3,
         R$ 33.655) sem fórmula; STM — "REDE DE ÁGUA - UNIQUE 2" R$ 303.434,97 fora do RESUMO (a aba CHECK!C30 já avisa "Não encontrado"); SURIB — bota-fora R$ 399,20;
         RMM — célula I84 (Politejo) vazia, Renascer material 550.339,76 × boletim 211.554,11; JDM — tela V S Moura sem categoria (19.361,01) e MOP RESERVATÓRIO sem linha no RESUMO;
         VOT — FD da OBRAGEN lançado para "acertar o acumulado" (não o FD da medição) → **Felipe decide a regra**.
       - **Correções propostas para a ferramenta (aba 5 da tela):** (1) mês = acumulado − acumulado como o RESUMO; (2) ler e mostrar ajustes à mão do RESUMO; (3) entra/fora pela
         seção do RESUMO (precisa OK do Felipe/gestor); (4) obras por PEP: o PEP decide o bloco, ler os quadros por serviço; (5) criar linha nova ao lançar; (6) regra do FD (Felipe decide).
       - Teste: servidor local desta conversa em `.claude\launch.json` ("conferencia-gerencial", porta 8776). Backups: `_backup\20261111_antes_conferencia_submodulo\`.
       - **Remover quando a conferência fechar:** a pasta `modulos\gerencial\conferencia-set26\` inteira (regra do Felipe; ver AVISOS).
     - **CORREÇÃO Nº 1 — TESTE FEITO (13/11, OK do Felipe; nada gravado no Banco; nada publicado).** `montar_gerencial_set_todas.py` ganhou a opção `--acumulado`
       (função `mes_pelo_acumulado`, usa `analise_set26\ler_resumo.py`): nas obras "categoria + mês" (menos STM) o mês de cada categoria = AC. SET − AC. AGO do RESUMO.
       Sem a opção, nada muda. Saída do teste: `_saida_teste_acum\` e `conferencia_set26_todas_ACUM.json` (a conferência atual não foi sobrescrita).
       Backup: `_backup\20261113_antes_correcao1_acumulado\`.
       - Diferença montado − Excel, antes → depois: **FIVE +106.811 → −255**; **SURIB +4.559 → +399** (= bota-fora esquecido); **RMM −61.062 → −15.187**;
         ESM +93.675 → +273.066; JDM −146.027 → −2.042.633; VISTA −39.044 → −835.502; VOT −104.936 → −382.610. ELD, PQV, STM iguais (não usam).
       - **Por que piorou em 4:** a conta pelo acumulado também traz categorias que ficam FORA do total OBRA do RESUMO (ESTOQUE VISTA −832.583, VOT −330.997;
         OUTRAS ÁREAS ESM 62 mi; "JDM OBRA - ATÉ MAIO/26" −19,7 mi), e a ferramenta não sabe que são fora → caem no "a dividir". Sem o ESTOQUE, Vista ficaria −2.919.
       - **Conclusão:** a correção 1 só funciona junto com a **correção 3** (entra/fora pela seção do RESUMO), que precisa do OK do Felipe. Perguntado a ele em 13/11.
     - **CORREÇÃO Nº 3 — TESTE FEITO (13/11, OK do Felipe: "Sim, pode testar"; nada gravado no Banco; nada publicado).** Opção `--secao` (só junto com `--acumulado`).
       Regra: entra só o que está no total OBRA do RESUMO — faixa do SUBTOTAL da linha OBRA (1º a coluna REAL); sem linha OBRA, fica fora a seção DEMAIS CUSTOS / OUTROS /
       RECLASSIFICAÇÕES / NOTAS DE DÉBITO / "ATÉ <MÊS>"; categoria que não está no RESUMO = fora (avisada). Seção INDIRETO (menos rateio) → linha do custo indireto do mês.
       Mês da categoria = coluna REAL quando é a conta AC.SET − AC.AGO; se a célula foi digitada, faz a conta. `ler_resumo.py` ganhou `real_formula` e `subtotais`.
       Saída: `_saida_teste_acum_secao\` e `conferencia_set26_ESM_FIVE_JDM_RMM_SURIB_VISTA_VOT_ACUM_SECAO.json`. Backup: `_backup\20261113_antes_correcao3_secao_resumo\`.
       - Diferença montado − Excel, antes → com 1+3: **ESM +93.675 → 0,00; FIVE +106.811 → +0,35; VISTA −39.044 → 0,00; SURIB +4.559 → +399** (bota-fora);
         JDM −146.027 → +22.903; VOT −104.936 → −34.058; RMM −61.062 → −169.077. ELD, PQV, STM não usam (iguais).
       - Em JDM, VOT e RMM o montado = **total do RESUMO do próprio analista**; a sobra é RESUMO × Excel do analista (JDM RESUMO 499.247 × Excel 476.344;
         VOT 956.050 × 990.108; RMM 1.051.801 × 1.220.878 — RMM já tinha achados: I84 Politejo vazia, Renascer material). Perguntar aos analistas.
       - Ainda não feito: gravar no Banco (`--gravar`) e atualizar a tela de conferência — aguardando o Felipe.
     - **ETIQUETAS POR OBRA na tela de conferência (13/11, pedido do Felipe: "etiquete lá no bloquinho da obra que não está batendo").**
       `textos_conferencia.json` → `etiquetas_obra` (por obra: ok / fica fora / perguntar ao analista / falta na ferramenta / você decide); `montar_conferencia_submodulo.py`
       copia as etiquetas e a diferença com as correções 1 e 3 (lida de `conferencia_set26_..._ACUM_SECAO.json`); `conferencia.js`/`.css`: etiquetas embaixo do nome da obra (aba 2),
       coluna nova "Com as correções 1 e 3 (teste)" e quadro "O que ainda não bate e o que fica fora" (aba 3). Os números do montado na tela continuam os de 11/11 (nada gravado).
       Testado no navegador do app. Backup: `_backup\20261113_antes_etiquetas_obra_conferencia\`. Ao mudar uma conclusão, atualizar as etiquetas no `textos_conferencia.json` e gerar de novo.
     Texto antigo do item: dividir o bloco "SET/26 - A DIVIDIR OU CLASSIFICAR" por serviço e quantidade,
     como na Santa Maria (regra do mês: entram os boletins fechados até o fechamento). Começar pelas de maior valor a dividir: Ribeirão, Eldorado, Vista, Votorantim. Depois rodar de novo
     `montar_gerencial_set_todas.py --gravar` e `montar_pagina_conferencia_todas.py`.
  4. ESM e PQV foram alterados às 09:36 de 11/11. Felipe: pode ter sido atualização ou só alguém abrindo para consulta → montar de novo no fim e comparar com o já montado; se nada mudou, fica.
     Alto São Fernando (Felipe, 11/11): se o arquivo é de set/26, a coluna "JUNHO"/"MARÇO/FEVEREIRO" é só **nome desatualizado** do mês anterior → montar e conferir pelo total.

## (feito 11/11 — ver item 3) TAREFA ANTERIOR — boletins obra a obra: Vista, Votorantim, Five, Monte Mor aplicados; Esmeraldas, Mantiqueira, Parque Vitória sem boletim útil; Alto São Fernando pulado
- Próximo (aguardando o Felipe): perguntas aos analistas (ver item 3) e boletins de out/26 quando a apuração de outubro chegar.
- **Boletins da VISTA DA SERRA** no Gerencial de set/26, do mesmo jeito do Ribeirão e da Eldorado (item 3 de "Onde parou"). Principal: **MENOTIS BM 07** (R$ 789.612, hoje "a dividir").
- Autorizado: ler `Planejamento e Controle - Urba\Medições\` (boletins de set/26 = pasta `202608`, mês ref. ago/26), a apuração
  `03 Custos CJI3 ME2L\2026 - CJI3\202610 - Outubro\20261015 - CJI3 - VISTA.xlsx` (NÃO usar a "Cópia de ..."), os Gerenciais 202608/202609 da Vista em
  `Dashboard Gestão de Obras\Gerenciais\2026`; mexer em `Esboços\Apuração - Gerencial teste\` (lista `BOLETINS`, `boletim_xlsx.py`, `montar_gerencial_set_todas.py`);
  gravar só `Gerencial_VISTA_DA_SERRA.json` (`python montar_gerencial_set_todas.py VISTA --gravar`), trocar a obra VISTA dentro de `conferencia_set26_todas.json`
  e gerar de novo a página (`montar_pagina_conferencia_todas.py`).
- Vista é apuração por **categoria** (não PEP) → modo normal do Ribeirão (líquido do boletim = categoria do SAP). Se o boletim for PDF, usar o campo `dados` (como na Eldorado).
  Se o líquido não bater com o SAP, avisar o Felipe. Rodar o Ribeirão e a Eldorado de novo **sem gravar** para conferir que não mudaram (SURIB +R$ 4.559 / 87,1%; ELD a dividir R$ 297.812 / 66,8%).
- NÃO autorizado: publicar nada; mexer na ferramenta (`apuracao.js`, `gerencial.js`…); regravar as outras obras; ler pastas fora das listadas.
- Fechar: backup em `_backup\<data>_antes_boletins_VISTA\` antes de alterar; anotar no item 3; dizer "Salvei em:". Depois: Votorantim.
- **Felipe, 11/11/2026 (antes do almoço): "Se não houver dúvidas, pode ir seguindo todas as obras, ok? Não precisa mais perguntar se você pode ir para a próxima.
  O que eu quero quando eu voltar é que eu tenha acesso à pasta do gerencial."** → depois da Vista, seguir sem perguntar: Votorantim, Five Funada, Esmeraldas,
  Mantiqueira, Monte Mor, Parque Vitória (e Alto São Fernando se fechar pelo total). Mesma autorização de leitura/gravação acima, valendo para cada obra
  (apuração de set/26 da obra na pasta `202610 - Outubro`, Gerenciais 202608/202609 dela, gravar só o `Gerencial_<OBRA>.json` dela). Parar só em dúvida de verdade
  (ex.: líquido do boletim ≠ SAP) e, nesse caso, pular a obra, anotar e seguir com a próxima. Ao final, a pasta `Banco de dados\Planejamento e Controle\Gerencial\Gerenciais\`
  tem de estar com todas as obras atualizadas e a página de conferência gerada de novo.
- Leitor de PDF: instalar `pdfplumber` só na pasta temporária da conversa (`pip install --target <scratchpad>\pylib pdfplumber`); escaneado → renderizar com pypdfium2 e ler como imagem.

## (feito 11/11 — ver item 3) TAREFA ANTERIOR — Eldorado (autorizada pelo Felipe em 11/11/2026)
- **Boletins da ELDORADO** no Gerencial de set/26, do mesmo jeito que foi feito no Ribeirão (item 3 de "Onde parou").
- Autorizado: ler `Planejamento e Controle - Urba\Medições\` (todas as pastas; boletins de set/26 = pasta `202608`, mês ref. ago/26, os fechados até o fechamento),
  a apuração `03 Custos CJI3 ME2L\2026 - CJI3\202610 - Outubro\20261013 - CJI3 - ELD.xlsx`, os Gerenciais 202608/202609 em `Dashboard Gestão de Obras\Gerenciais\2026`;
  mexer em `Esboços\Apuração - Gerencial teste\` (lista `BOLETINS`, `boletim_xlsx.py`, `montar_gerencial_set_todas.py`); gravar só `Gerencial_ELDORADO.json` na pasta Gerenciais do Banco de dados
  (`python montar_gerencial_set_todas.py ELD --gravar`), trocar a obra ELD dentro de `conferencia_set26_todas.json` e gerar de novo a página (`montar_pagina_conferencia_todas.py`).
- Cuidados: Eldorado é apuração **por PEP** (tabela dinâmica M − (M-1)), não por categoria → o casamento boletim × SAP é por PEP/contrato; ver primeiro o que está "a dividir"
  (R$ 1,18 mi) e no Excel do analista. Achado antigo: a apuração por PEP dá R$ 2,17 mi e o Excel R$ 1,35 mi (perguntar ao analista). Se o líquido do boletim não bater com o SAP, avisar.
- NÃO autorizado: publicar nada; mexer na ferramenta (`apuracao.js`, `gerencial.js`…); regravar as outras obras; ler pastas fora das listadas.
- Fechar: backup em `_backup\<data>_antes_<assunto>\` antes de alterar; anotar no item 3; dizer "Salvei em:".
- Depois: Vista da Serra (MENOTIS BM 07) e Votorantim.

## Ideias combinadas
- Seção "Ajustes do mês" na ferramenta (ex.: Salários - ND R$ 14.132, "a descontar" do faturamento direto), com valor, motivo e linha de destino.
  Hoje fica escondido numa célula da aba RESUMO. Levar à conversa "Apuração de Custos" / "Inicio Planejamento e Controle" quando for a hora.
- A ferramenta aprender o dicionário pelo histórico (como a sugestão de categoria) e o analista só conferir.

## Próximos passos (aguardando o Felipe)
1. Etapa 1 (apuração): as 251 linhas de set/26 que a ferramenta não tem → sugerir categoria e mês só com o histórico até ago → comparar com o analista.
2. Etapa 2 (visão do mês 9): Gerencial ago/26 + apuração set/26 → gerar a visão de setembro → comparar com o publicado.
   Antes: inventário de tudo o que o Gerencial mostra hoje (mais de 20 abas), para a tela nova não perder nada.
3. ~~Boletim de medição~~ FEITO com o BM 05 da Santa Maria (09/11): 87 de 95 itens batem pelo acumulado; o Gerencial de set/26 vai até o BM 04.
   Falta: (a) o Felipe dizer qual é o contrato/boletim das linhas ZANETTE-CP; (b) confirmar com o analista que o BM do mês entra no Gerencial do mês seguinte;
   (c) ~~testar com o BM 04~~ FEITO (09/11): Gerencial set = med. 03 + med. 04; as duas diferenças de set/26 explicadas.
   (d) ~~linhas ZANETTE-CP~~ FEITO (09/11): vêm do contrato "obra externa" (R$ 4 mi). Falta perguntar ao analista por que a pavimentação externa
   no Gerencial (R$ 344 mil) não segue o boletim (R$ 1 mi a 50%). Confirmar também a regra do mês com ele.
4. ~~Outra obra~~ FEITO com 5 obras (05/11): o dicionário é **por obra** (cada analista usa nomes próprios de categoria e de linha); só alguns padrões são gerais
   (família de medição "BM nº", indireto do mês, rateio 3080, "UNIQUE n" → FORN-n).
5. Quando o orçamento chegar: comparar com o Previsto do Gerencial.

## SET/26 FECHADO com o Gerencial oficial + como operar as obras em andamento (13/11/2026, conversa "Gerencial da Solar")
- **Decisão (Felipe, 13/11):** obra em andamento NÃO renasce do orçamento. Continua com o Gerencial dela; o **Excel do analista segue oficial** e a ferramenta roda
  **em paralelo** todo mês (monta o mês ao lado e mostra o ≠ contra o Excel). A obra passa para a ferramenta (via "Publicações") quando bater **2 meses seguidos**
  com as diferenças explicadas. Começar por Santa Maria, Vista da Serra e Five Funada (as que mais bateram no set/26). Obra nova (Solar) nasce do orçamento, só na ferramenta.
- **Feito:** os 10 `Gerencial_<OBRA>.json` agora = Excel `202609 - GERENCIAL <OBRA> (BI).xlsx` lido como o botão Importar, ref. set/26 (set/26 = "veio do Excel importado", como agosto).
  Dicionário (`vinculos`) mantido, ligado às linhas do Excel de setembro. O montado pela ferramenta ficou no campo novo `fechamentos["2026-09"].montadoPelaFerramenta` (a página ignora) e no backup
  `_backup\20261113_antes_fechar_set26_pelo_excel\`. Script `Esboços\Apuração - Gerencial teste\fechar_set26_pelo_excel.py`; resumo em `fechar_set26_resumo.json`.
- **Conferência (soma das linhas × linha de total do Excel do analista):** valor de set/26 igual no centavo em 8 obras. As diferenças que sobram são do próprio Excel
  (a linha de total não é a soma das linhas) e **já existiam igual no Excel de agosto**: Eldorado, Mantiqueira (288 itens soltos), Monte Mor, Parque Vitória, Santa Maria (previsto +12 mil),
  Votorantim (linha 662) e Five (previsto). **Novo em setembro, perguntar ao analista:** Vista da Serra, linha 241 "OBRAS DE LANÇAMENTO" (URBA): acumulado R$ 584.790,31,
  mas a soma dos meses dá R$ 332.130,09 (o acumulado foi digitado sem o mês correspondente). A ferramenta segue os meses.
- **Outubro (quando a apuração chegar, pasta `03 Custos CJI3 ME2L\2026 - CJI3\202611 - Novembro\`):** o Felipe avisa e libera a leitura; o Claude monta out/26 "em aberto"
  com o dicionário + boletins (igual ao set/26, mesmo script adaptado), guarda o valor do Excel do analista de out/26 em `conf` e o Felipe confere pelo ≠. Depois fecha com o oficial, como agora.
