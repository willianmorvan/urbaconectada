# CONTINUAR — Base de boletins de medição (2026)

> Frente aberta em 11/11/2026, na conversa "Apuração → Gerencial" (pedido do Felipe: "Sim, montar a base").
> Nasceu do trabalho de `CONTINUAR - Apuração Gerencial.md` (boletins usados para dividir o Gerencial de set/26).
> **Nada publicado.** Módulo: **Contratos e Medições** (decisão de 19/11). Página em teste desde 19/11 em
> `Planejamento e Controle\modulos\contratos-medicoes\` — o cartão da Central continua "Em breve" até a conversa "Publicações".

## Decisões do Felipe (11/11/2026, conversa "Base de boletins 2026")
- **Módulo: "Contratos e Medições"** (o cartão que já existe, sem renomear). O "Avaliação BM" continua separado. Pasta e prefixo `medicao_` deixam de ser provisórios.
- **Leitura liberada de tudo o que for necessário, inclusive meses passados** (apurações de jan–ago/26 e anos anteriores). Cuidado: mês ainda não apurado não serve para comparar.

## O que é
Uma base com **os valores de cada boletim de medição de 2026** (pasta `Planejamento e Controle - Urba\Medições\2026mm\`, liberada inteira em 09/11),
para cruzar com o SAP (apuração) e com o Gerencial. Depois a página do módulo só lê essa base.

## Onde está
- Script: `Esboços\Boletins - base 2026\montar_base_boletins.py` (só o Claude roda). Usa `Esboços\Apuração - Gerencial teste\boletim_xlsx.py` (leitores de Excel).
  - `python montar_base_boletins.py --ler-excel <inventario.json> <saida.jsonl>`: lê os Excel (4 processos, continua de onde parou).
  - `python montar_base_boletins.py <pdfs_2026.jsonl> <xlsx_lidos.jsonl> [--gravar]`: monta as tabelas. Sem `--gravar` → `_saida_teste\`.
  - Os caches (`pdfs_2026.jsonl` = texto dos PDFs com pypdfium2; `xlsx_2026.json` = abas dos Excel; `xlsx_2026_lidos.jsonl`) ficam na pasta temporária da conversa.
    Numa conversa nova: instalar `pypdfium2` (e `pdfplumber`) com `pip install --target <scratchpad>\pylib` e refazer os caches (os PDFs levam ~1 min; os Excel, bem mais).
- Destino (com `--gravar`): `Banco de dados\Planejamento e Controle\Contratos e Medições\` — `medicao_boletim.json`, `medicao_disciplina.json`, `medicao_item.json`
  (formato de tabela das "Regras para página nova": lista de registros com `id`, `criado_em`, `alterado_em`, `alterado_por`; mês = dia 1).
  Prefixo `medicao_` provisório até o Felipe decidir o módulo. Obra gravada como `obra_sigla` (da pasta, ex. VISTA, BNV) — falta ligar ao `comum_obra` (conversa "Modelo de dados").

## Achados até agora (11/11)
- 2026 (jan–out): 1.569 arquivos; **1.196 PDFs** (1.138 com texto, 54 escaneados, 4 não abrem) e **343 Excel** (296 modelo padrão "BOLETIM ANALÍTICO", 17 modelo OBRAGEN "BM + RESUMO", 29 outros modelos/abas por BM, 1 corrompido).
  Quase todos estavam só na nuvem: o OneDrive baixou ~1,8 GB para o PC (dá para liberar espaço depois pelo OneDrive, "Liberar espaço").
- PDFs: **606** no modelo "GESTÃO DO CONTRATO / RESUMO DA MEDIÇÃO" (cabeçalho, medição, mês de ref., bruto/FD/líquido por disciplina) e **211** de 1 página
  (valores pelo rodapé "MEDIÇÃO nn BRUTO / FAT. DIRETO / LÍQUIDA" ou pela última linha do "RELATÓRIO DE MEDIÇÕES"). Em todos, bruto − FD = líquido.
  Ainda sem leitura: 54 escaneados + ~320 com texto em outros modelos (ex.: ASF A.J.M. Miranda com "Valor Bruto/Líquido da Medição" fora de ordem).
- O texto do pypdfium2 traz os números inteiros, mas fora de ordem (FD, bruto, líquido); o script acerta pela conta bruto − FD = líquido.
- **Cruzamento já visível:** o histórico ("RELATÓRIO DE MEDIÇÕES") dentro de um boletim nem sempre bate com o boletim antigo. MENOTIS (Vista): BM 04 no próprio boletim
  bruto R$ 1.424.000,53 / líquido R$ 931.467,73; no histórico do BM 07, R$ 1.417.000,53 / R$ 924.467,73 (−R$ 7.000). BM 05: líquido R$ 980.318,16 × R$ 972.732,96 no histórico.
- Nº da medição no nome do arquivo ≠ nº dentro do boletim aparece (ex.: BNV "BM 21 - DNP INTERNO" traz medição 18) → campo `obs`.
- **Existe outro trabalho na pasta Medições:** `Medições\202610\_AVALIACAO_TESTE\` (04/11/2026, skill "avaliacao-boletins-medicao-urba"): nota/checklist de 8 BMs de out/26
  (vigência vencida, sem assinatura, LOF divergente, pendências de recebimento). É o módulo **Avaliação BM**. A base de valores complementa; não mexer nessa pasta.

## BASE GRAVADA (11/11/2026) — `Banco de dados\Planejamento e Controle\Contratos e Medições\`
- Como rodar de novo: `python montar_base_boletins.py <pdfs_2026.jsonl> <xlsx_2026_lidos.jsonl> --gravar` e depois `python cruzar_sap_set26.py "<pasta Contratos e Medições>"`.
- **Números:** 1.538 arquivos de boletim (1.196 PDF + 342 Excel). Com valor: **1.096** (606 PDF modelo RESUMO, 211 PDF de 1 página, 274 Excel padrão, 5 Excel OBRAGEN);
  **219 duplicados** (mesmo boletim em PDF e Excel, ou copiado em duas pastas) → **877 boletins únicos, R$ 54,4 mi líquidos** (jan–out/26). Em todos, bruto − FD = líquido.
  Não lidos: 442 (54 PDF escaneados, 4 PDF que não abrem, ~320 PDF em outros modelos, 63 Excel: 33 sem nº da medição no nome, 29 em outro modelo, 1 corrompido).
  `medicao_disciplina` 1.226 linhas; `medicao_item` 1.060 itens (só Excel; 61 Excel com soma dos itens ≠ bruto do resumo, marcado em `obs`); `medicao_historico` 2.765 linhas.
- **Cruzamentos (`medicao_cruzamento`):**
  - `historico_diferente` (59): o "RELATÓRIO DE MEDIÇÕES" de um boletim posterior diz outro valor para uma medição antiga. Ex.: Fadini infra (Ribeirão) — o histórico das medições 5 a 8
    muda de boletim para boletim (FD redistribuído); MENOTIS BM 04/05 (Vista) −R$ 7.000 / −R$ 7.585. **A conferir**: parte pode ser erro do leitor em modelos diferentes.
  - `boletim_nao_achado` (26): medição que aparece no histórico, entre a primeira e a última que temos, sem boletim lido (falta o arquivo, ou ele é escaneado/de outro modelo).
  - **Boletim × SAP set/26** (só boletins da pasta 202608 e só as apurações autorizadas da `202610 - Outubro`): **46 achados por pedido** do fornecedor e **2 por categoria**;
    **21 não achados** (ex.: AB Engenharia ELD R$ 12.500; Abadia/pipa ELD R$ 26.636; BJM RMM R$ 27.264 e R$ 39.623,76; Terral e A C Santos STM — obra de lançamento;
    Seno PQV R$ 5.325,72; Nova Era VISTA R$ 4.500). 27 boletins de obras sem apuração de set/26 (BOT 10, BUONA 8, FLO 8, CNA 1).
- Leitores: PDF pelo texto do pypdfium2 (números inteiros, mas fora de ordem: FD, bruto, líquido → acerta pela conta; "x, x, -" = sem FD). Contrato = obra + LOF + objeto
  (a Seno tem dois contratos com a mesma LOF). Nº da medição no nome do arquivo ≠ no boletim → `obs`.

## BOLETIM × SAP EM TODOS OS MESES (19/11/2026) — gravado em `medicao_cruzamento.json` (tipos `sap_2026_*`)
- Scripts: `Esboços\Boletins - base 2026\extrair_sap_2026.py` (lê a aba CJI3 de todas as apurações de 2026, ~140 arquivos, ~5 min, cache na pasta temporária)
  e `cruzar_sap_2026.py <pasta Contratos e Medições> <cache>`. Resumo por mês em `Esboços\Boletins - base 2026\resumo_sap_2026.json`. Os antigos `sap_set26_*` ficaram.
- **Cuidado achado:** as apurações de ASF, BNV, FLO, JSR e Moinho de jan–jun são o MESMO arquivo com todas as obras juntas → a obra sai da coluna
  "Descrição do projeto" do SAP (tabela `PROJ_DA_OBRA` no script), não do nome do arquivo. A mesma linha repetida em apurações "acumuladas" conta uma vez só.
- Linha do SAP **sem nº de documento = previsão do pedido** (nota ainda não lançada); só vale como "só previsão".
- Como acha: mesmo fornecedor (palavras do nome, ignorando CNPJ) + soma = líquido (± R$ 1) por documento › pedido no documento › uma linha › pedido no dia › pedido no mês;
  depois pelo bruto, depois aproximado (até 0,5%), depois só previsão. Busca em rodadas (mês seguinte ao boletim primeiro, depois mesmo mês, +2, −1, +3) para um
  fornecedor que cobra o mesmo valor todo mês não "roubar" o pagamento do mês ao lado.
- **Resultado (866 boletins únicos com valor):** 412 achados exatos + 38 aproximados = **450 (52%)**; 29 só com a previsão do pedido; **236 não achados**;
  137 sem SAP no período (BNV, BOT e BUONA só têm apuração até jun/26; FLO até ago/26; out/26 de várias obras); 14 de obras sem apuração (VAM 9, CNA 3, SDA 2).
  **Defasagem:** 319 dos 450 foram lançados no SAP no mês seguinte ao da pasta do boletim; 78 dois meses depois; 32 no mesmo mês.
- Comparado com o cruzamento antigo de set/26: 7 que ele "achava" não fecham no SAP (ele somava previsão + nota); 8 novos achados.
- Fornecedores que não aparecem no SAP da obra: SURIB Brasmódulos (14) e Paladar (9); ESM/BNV Suportte; FLO AVOC; PQV Lamonier e "Empreendimento Loteamento Bairro Vitória" → a conferir com o Felipe.

## TODOS OS ANOS + PÁGINA DO MÓDULO (19/11/2026, tarde) — pedido do Felipe: "todas as medições estão em Medições, já comece a análise e volte com o módulo ativo"
- **Página:** `Planejamento e Controle\modulos\contratos-medicoes\index.html` (EM TESTE; cartão da Central ainda "Em breve" → publicar pela "Publicações").
  Teste local do Claude: `Esboços\Contratos e Medições\teste.html` (servidor "proposta-operacao", porta 8774; troca a conexão de pastas por leitura direta).
- **Como refazer a base (ordem):** `ler_medicoes.py <cache>` (inventário de 2023–2026, texto dos PDFs, inclusive .zip, e Excel; ~1 h na 1ª vez por causa do OneDrive)
  → `ler_pdf_posicao.py <cache>\pdfs.jsonl <cache>\pos.jsonl` (modelo antigo ENGENHARIA URBA, pela posição) → `montar_base_boletins.py pdfs.jsonl xlsx.jsonl pos.jsonl --gravar`
  → `extrair_sap_2026.py` em cada `AAAA - CJI3` (um cache por ano) → `cruzar_sap_2026.py <pasta da base> <cache 2026> <2025> <2024> <2023>`. pypdfium2 via `pip --target <scratchpad>\pylib` + PYTHONPATH.
- **Números:** 4.605 arquivos; 3.431 com valor; 3.017 boletins únicos (414 repetidos); **R$ 167,2 mi líquidos** (bruto 216,7 · FD 49,5); 909 contratos; 635 empresas.
  Lidos por ano: 2023 46% · 2024 69% · 2025 71% · 2026 87%. Não lidos: 1.174 (≈340 escaneados/sem abrir; ≈280 PDF em outro modelo; o resto Excel em modelos antigos, quase sempre cópia de um PDF lido).
- **Boletim × SAP (2023–2026):** 1.714 exatos + 108 aproximados + 1 pelo bruto = **1.823 de 2.810 com SAP lido (65%)**; 130 só previsão; 857 não achados; 177 sem SAP no período; 14 sem apuração.
  Defasagem: 1.360 entram no SAP no mês seguinte, 314 dois meses depois, 87 no mesmo mês. Os tipos agora são `sap_*` (os `sap_2026_*`/`sap_set26_*` saíram).
- Siglas de pasta que o cadastro único não conhece: JSF, MARILIA, PRO (ficam como vieram). Variações juntadas em `SIGLA_IGUAL` (montar_base_boletins.py).

## Próximos passos
1. ~~Publicar a página~~ — feito em 23/11/2026 pela "Publicações" (cartão ativo na Central, EM TESTE; E090 = Publicado).
2. Apurações mais novas de BNV/BOT (só até jun/26) e FLO (até ago/26) — onde estão?
3. Ler os que faltam: ~280 PDF em outros modelos (ex. "OBRA: / NÚMERO DA LOF" com várias medições), Excel antigos (abas "BM 01", "JAN 24"…), escaneados (OCR).
4. Boletim × Gerencial (acumulado por serviço), como feito para set/26.
5. "Modelo de dados": `obra_sigla` → `obra_id`, apelidos com `sistema` = "medicoes" para JSF/MARILIA/PRO, ligar disciplina a `comum_disciplina`, gerar de novo o modelo.
