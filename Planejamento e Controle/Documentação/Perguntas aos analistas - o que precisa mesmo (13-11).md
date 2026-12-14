# Perguntas aos analistas — o que precisa mesmo (13/11/2026)

> Pergunta do Felipe: "Não entendi o que os analistas precisam responder e por que precisam responder hoje.
> Com base em todos os POPs e em todo o conhecimento que já te alimentei, por que ainda tem tanta pergunta?"
> Só leitura: nenhuma página, nenhum JSON e nenhum Excel mudou. Nada publicado.

## Resposta curta
- **Nada precisa ser respondido hoje.** Nenhuma das perguntas trava o caminho novo (o Gerencial nascer do orçamento, piloto Solar das Acácias).
- **O erro foi nosso.** As perguntas cresceram porque a ferramenta tentou bater, centavo a centavo, com o Excel de set/26 de cada analista
  (passado = carga inicial). Cada analista tem o seu jeito; cada jeito diferente virou pergunta. Não é falta de conhecimento.
- **Os manuais já explicavam boa parte.** A "descoberta" de 11/11 (o mês é fechado na aba RESUMO pela conta acumulado do mês − acumulado do mês anterior)
  já está no **PCP-MAN-004 §3.3** ("RESUMO: categorias acumuladas em M x M-1"; "olhar o acumulado, não só a variação mensal"). Devíamos ter lido antes.

## Onde estão os manuais que respondem
- **Atualizado em 13/11 (tarde), com os manuais oficiais que o Felipe passou.** Pasta oficial:
  `Planejamento e controle - Planejamento e Controle - Urba\Manuais de trabalho - Planejamento e Controle\0 - Manuais 2026\`.
  **Publicados (7. PUBLICADO), PCP-MAN-001 a 008:** 001 impressão do cronograma A0 · 002 mapa estratégico · 003 aprovação de requisição SAP/SLD ·
  **004 apuração de custos CJI3/ME2L** · **005 rateio MOP, reclassificação e ND** · **006 virada do Gerencial** · 007 performance mensal (caderno de metas) ·
  008 validação final para publicar o Gerencial (BI). **Em aprovação/análise (pode mudar):** 10 performance mensal, 11 acompanhamento de produtividade,
  13 ferramenta de validação CJI3 (`Validação CJI3 - v3.xlsm`), 015 painel BI.
  Os números mudaram: o antigo "MAN-007" (CJI3) agora é o **PCP-MAN-004**; o "MAN-008" é o **005**; o "MAN-009" é o **006**; o "MAN-003" é o **008**. Este arquivo já usa os números novos.
- `Planejamento e Controle\Documentação\Manuais\` só tem o **POP 15** e o **PCP-MAN-015** (o mesmo manual do Power BI). Achado: na capa dos manuais
  aparece o título "Manual validação final para publicação do orçamento gerencial (BI)" mesmo quando o assunto é outro (modelo copiado).
- O que responde as perguntas:
  - PCP-MAN-004 §3.3.2.1: o analista preenche 3 colunas — **mês de competência**, **obra ou outro departamento**, **categoria final** (lista BD da obra).
    A escolha da categoria é **critério do analista**, por obra ("critério subjetivo", §3.3.2.2).
  - PCP-MAN-005 §3.1: **mão de obra própria** é dividida entre serviços pelo **% que o engenheiro da obra informa** por cargo.
    §4: **transferência entre obras** = reclassificação (mesma divisão) ou ND (divisão diferente).
  - Manual 13 (em análise) e `Validação CJI3 - v3.xlsm`: compara o CJI3 do mês com o do mês anterior e mostra **notas novas, sumidas e com valor alterado**.
    É a resposta das perguntas "por que o valor mudou sem nota nova?".
- Existe também o **PCP-MAN-014 (Gestão contratual, boletim de medição e faturamento direto)**, ainda "não iniciado/em desenvolvimento". Não foi lido.
  Quando sair, deve responder a regra do faturamento direto (as 2 perguntas do tipo c da Votorantim).

## As 64 perguntas da tela de conferência set/26, por tipo
| Tipo | Quantas | O que é | Precisa de resposta? |
|---|---|---|---|
| **(a) Já respondida** pelo manual ou pelo Felipe | **23** | "Qual linha é a certa daqui para frente?" (critério do analista, PCP-MAN-004; a ferramenta aprende com o que ele faz, sem perguntar) · "Como dividiu a equipe própria entre escavação, reaterro e assentamento?" (% do engenheiro, PCP-MAN-005) · "De onde vem essa transferência de salário?" (reclassificação/ND, PCP-MAN-005) · "Por que o valor mudou sem nota nova?" (nota antiga que mudou no acumulado, PCP-MAN-004) | Não |
| **(b) Só sobre o passado** (set/26 × Excel do analista) | **37** | Nota que ficou fora, boletim dividido de um jeito, centavos que sobram, "pode lançar?" | Não. A conferência set/26 foi **parada** em 13/11 |
| **(c) Regra que o Felipe/gestor decide** | **4** | Regra do faturamento direto (2, Votorantim) · rateio 3080 entra inteiro? (Eldorado) · quantidade = valor ÷ preço ou m³ da nota? (Eldorado) | Sim, mas pelo Felipe, e só quando a ferramenta for lançar o mês |
| **(d) Só o analista sabe E trava o fluxo novo** | **0** | — | — |

Lista das 64, uma por uma, com o tipo: no fim deste arquivo.

## Outras perguntas anotadas (CONTINUAR e PENDÊNCIAS grupos 1, 2 e 11)
| Pergunta | Tipo | Por quê |
|---|---|---|
| Critério da folha da Esmeraldas em fev, mai e set/26 | (b) | Só melhora a sugestão de categoria; o analista corrige na tela e o mês seguinte aprende |
| Parque Vitória sem categoria | (a) | Felipe respondeu em 05/11: apuração no modelo antigo |
| Regra do mês (mês do SAP ou 1 antes) | (a) | Felipe respondeu em 05/11: não há regra, é do analista (PCP-MAN-004, coluna "mês de competência") |
| BM do mês entra no Gerencial do mês seguinte? | (a) | Visto nos dados: Gerencial set = medições 03 + 04 (09/11) |
| Divisão por serviço nas obras de equipe própria (Monte Mor, Mantiqueira) | (a) | PCP-MAN-005: % por cargo informado pela obra |
| Mantiqueira "Fat. Dir. Pavimentação" (−R$ 7.828,24); ago/26 sem categoria (Mantiqueira e Monte Mor); Esmeraldas linha 92 | (b) | Passado |
| Pavimentação externa ZANETTE-CP; Alto São Fernando; Eldorado (PEP R$ 2,17 mi × Excel R$ 1,35 mi) | (b) | Passado |
| Boletim sempre em Excel, com nome padrão | (c) | Felipe combina com as obras (ajuda o fluxo novo, mas é decisão dele) |
| Aporte COND / urbanização do Botanique entram no custo? | (c) | Regra do gestor (condomínio não está na regra loteamento × contrapartida) |
| Decidir quando levar a sugestão de categoria para a tela; mandar PDF ao gestor; medir o tempo do fechamento | (c) | Tarefas do Felipe, não do analista |

## Lista final enxuta — o que pode virar pergunta de verdade (nenhuma é para hoje)
Das 64, **nenhuma**. Para o fluxo novo, só aparecem perguntas sobre o **orçamento de partida**, e só quando a gente chegar lá:
1. **Solar das Acácias (piloto):** o orçamento Bernardi II Rev10 (01/09/2026) é o que vale para a obra, ou houve revisão depois? → analista da obra ou Orçamentos.
2. **Smart Urba Ribeirão:** das 4 abas do Agros 1 Rev15 (RETR REV, URBA, FADINI, RETROAMB), qual é o orçamento? → só para a comparação, não para o piloto.

## Aviso (não é pergunta; o Felipe decide se fala)
Na conferência apareceram valores grandes que **provavelmente ficaram fora do Gerencial oficial de set/26**:
Eldorado, medição BM 01 da Nóbrega **R$ 824.879,72**; Santa Maria, água da Unique 2 **R$ 303.434,97** (a própria aba CHECK do analista avisa "Não encontrado").
Menores: Five R$ 33.655; Mantiqueira R$ 19.361 e R$ 13.863. Pode já estar acertado em out/26. Não muda nada na ferramenta.

## Apêndice — as 64 perguntas com o tipo
(n = número da diferença na tela de conferência; texto encurtado)

| n | Obra | Pergunta (encurtada) | Valor R$ | Tipo | Motivo |
|---|---|---|---|---|---|
| 1 | STM | A NF 345 da Zanette (R$ 303.434,97, pedido 4509574687 item 50) está como 'REDE DE ÁGUA - UNIQUE 2', que não existe no RESUMO (a aba CHECK mostra 'Não encontrado'), e p... | 303.435,42 | (b) | passado (set/26) |
| 3 | STM | A NF 347 da Zanette (R$ 83,29, 29/09) é a carga e o transporte de entulho da medição 04 (6,27 m³ e 24,41). Ela está no RESUMO, mas não nas linhas de entulho do Gerenci... | 83,28 | (b) | passado (set/26) |
| 5 | SURIB | O bloco de concreto da KGB foi para a drenagem profunda em agosto (R$ 12.803,04) e para a superficial em setembro (R$ 13.618,08). Qual é o certo? Precisa corrigir agosto? | 13.618,08 | (a) | PCP-MAN-004: critério do analista; a ferramenta aprende |
| 7 | SURIB | O −R$ 4.040,05 nos materiais de construção do canteiro é o pedido da Morelli (guindaste, 4509265694) que saiu da categoria e foi para ESTOQUE? | 4.040,05 | (a) | PCP-MAN-004: nota antiga mudou no acumulado |
| 9 | SURIB | O bota-fora da BM 11 da Fadini (99,80 m³, R$ 399,20) não está no Gerencial de set/26. Pode lançar? | 399,20 | (b) | passado (set/26) |
| 11 | VISTA | As transferências mensais de R$ 29.450,06 (salários) e R$ 2.613,12 (veículos) vêm de qual obra? Até quando vão continuar? | 32.063,18 | (a) | PCP-MAN-005: transferência entre obras / acerto do acumulado |
| 13 | VISTA | O passeio da NF 1581 da 3R (R$ 11.427,90) é do aditivo? O pedido 4509548150 é o do aditivo? | 11.427,90 | (b) | passado (set/26) |
| 14 | VISTA | A NF 83 da Menotis (R$ 6.675,04) é serviço de drenagem pluvial, mas está como FD de materiais. Está certo? Por que não entrou em agosto? | 6.675,04 | (a) | PCP-MAN-004: nota antiga mudou no acumulado |
| 15 | VISTA | O caminhão da A&M Gouveia (R$ 4.900) foi para 'IMPLANTAÇÃO PAISAGISMO CONFORME PROJETO'. Essa é a linha para os próximos meses? | 4.900,00 | (a) | PCP-MAN-004: critério do analista; a ferramenta aprende |
| 17 | FIVE | Em set/26 entraram as medições 05 e 06 da Telas Esgalha (180 m de muro e 15 m de gradil)? O desconto de R$ 16.629,16 é o FD do BM 05 (R$ 9.285) + o FD do BM 06 + o aba... | 50.148,65 | (b) | passado (set/26) |
| 19 | FIVE | A linha 44 do RESUMO (RISSI aditivo quadras, medição 3) está sem fórmula, e os R$ 33.655 do SAP (NF 13, 16/09/26) não entraram no Gerencial de set/26. Foi esquecimento... | 33.655,00 | (b) | passado (set/26) |
| 23 | FIVE | O material do muro de set/26 (blocos, R$ 15.849,99) foi para o GRADIL; em agosto foi para o CONVENCIONAL. Qual é o critério? | 15.849,99 | (a) | PCP-MAN-004: critério do analista; a ferramenta aprende |
| 26 | FIVE | A manutenção de paisagismo de set/26 (R$ 5.462,30) foi para 'MANUTENÇÃO MENSAL DE TCRA'. Daqui para frente essa categoria vai sempre para o TCRA? | 5.462,30 | (a) | PCP-MAN-004: critério do analista; a ferramenta aprende |
| 28 | ESM | Os R$ 93.061,33 do indireto de setembro vão entrar no Gerencial da Canaã (e não no da Esmeraldas)? | 93.061,33 | (a) | PCP-MAN-005: transferência entre obras / acerto do acumulado |
| 35 | ESM | O aluguel de martelos e esmerilhadeira (Mariloc, R$ 2.000) foi para a linha de grama esmeralda; antes ia para 'SERVIÇO PASSEIO PÚBLICO'. Qual é o certo? | 2.000,00 | (a) | PCP-MAN-004: critério do analista; a ferramenta aprende |
| 38 | VOT | Na drenagem superficial da OBRAGEN você descontou R$ 16.001,21 de FD, e o boletim da medição 13 desconta R$ 86.927,90. Foi para o acumulado bater com o 'FD descontado ... | 70.926,69 | (c) | regra do FD |
| 39 | VOT | A areia da Raposão (R$ 3.153,24, NF 37236 de 02/08/25) ganhou categoria e linha novas no Gerencial, mas não tem linha no RESUMO. Pode criar a linha no RESUMO? | 41.940,03 | (b) | passado (set/26) |
| 40 | VOT | Na drenagem profunda você lançou Sarcedo −R$ 24.334,08 (o SAP tem +R$ 8.480,05) e criou 'MATERIAL BOITUVA' +R$ 32.075,18. A mesma nota da Boituva (Guarani, R$ 32.075,1... | 32.814,13 | (b) | passado (set/26) |
| 43 | VOT | O que é a TRANSF. DIEGO de R$ 21.235,86 (=(14.463,80 − 7.385,18) × 3) nos salários indiretos? Vem de outra obra? Vai se repetir nos próximos meses? | 21.235,86 | (a) | PCP-MAN-005: transferência entre obras / acerto do acumulado |
| 44 | VOT | No esgoto você descontou R$ 107.277,64 de FD (boletim da medição 13: R$ 86.636,67). Foi para o acumulado bater com o boletim (R$ 655.609,63)? | 20.640,97 | (c) | regra do FD |
| 45 | VOT | Em set/26 o SAP passou R$ 301.931,43 de tubos CORR PLASTIK da Água para o Esgoto, mas o esgoto do Gerencial recebeu R$ 282.898,86. A diferença (R$ 19.032,57) é a nota ... | 19.032,57 | (b) | passado (set/26) |
| 48 | VOT | Os juros do diesel (R$ 3.846,50) e de guia e sarjeta (R$ 1.936,39) estão no SAP de set/26, mas não têm linha no RESUMO nem no Gerencial. Ficaram fora de propósito? Em ... | 5.782,89 | (b) | passado (set/26) |
| 51 | VOT | Na água, o boletim da medição 13 desconta R$ 1.410,11 de FD e o Excel ficou com 0 na linha 'A DESCONTAR'. Foi esquecido? | 1.410,11 | (b) | passado (set/26) |
| 55 | RMM | Na rede elétrica (Renascer) você lançou material R$ 550.339,76 e desconto −R$ 550.339,75. O boletim BM 01 traz material/FD de R$ 211.554,11. De onde vem o 550.339,76 (... | 550.339,76 | (b) | passado (set/26) |
| 57 | RMM | A NF 093249 da Renascer (R$ 55.000,00, data 15/10) entrou em set/26 junto com o BM 01 (R$ 65.518,33). Ela é o BM 02 ou adiantamento? Deve ficar em set/26? | 120.518,33 | (b) | passado (set/26) |
| 60 | RMM | Na água de set/26 (93 m de rede), como você decide quanto vai para escavação, reaterro e assentamento (10.472,68 / 20.406,11 / 12.339,53)? | 44.835,04 | (a) | PCP-MAN-005: % da equipe própria pela obra |
| 62 | RMM | Na rede de esgoto (rua) de set/26 você usou 439,2 m / 244 m e dividiu o estouro em 10.500 / 13.000 / 13.501,56. De onde vêm as quantidades e como escolhe a divisão do ... | 44.287,89 | (a) | PCP-MAN-005: % da equipe própria pela obra |
| 63 | RMM | Terraplenagem de set/26 (R$ 38.933,80): o RESUMO e a aba DESVIOS dizem 'regularização de quadras', mas o valor está em LIMPEZA DA CAMADA VEGETAL (2.145 m², o saldo da ... | 33.209,08 | (a) | PCP-MAN-005: % da equipe própria pela obra |
| 68 | RMM | No custo indireto de set/26 o Gerencial ficou R$ 7.571,65 abaixo do REAL do RESUMO para igualar o acumulado. É a parte da gratificação de jun/26 que você passou para '... | 7.571,65 | (a) | PCP-MAN-005: transferência entre obras / acerto do acumulado |
| 73 | RMM | A alimentação de R$ 5.724,72 classificada como 'ALIMENTACAO ALAMBRADO' não tem linha no RESUMO e ficou fora do Gerencial de set/26. Foi esquecimento? Vai para o alambr... | 5.724,72 | (b) | passado (set/26) |
| 74 | RMM | Na linha 'MATERIAL PARA EXECUÇÃO GUARITA' de set/26 (R$ 9.327,17), de onde vêm R$ 5.621,82 além de diversos guarita (1.473,98) e material guarita 3 (2.231,37)? | 5.621,82 | (b) | passado (set/26) |
| 78 | RMM | O RESUMO diz que material guarita 1/2/3 está 'atualmente lançado como material muro', mas em set/26 o material da guarita 3 (R$ 2.231,37) não entrou no muro. Daqui par... | 2.231,37 | (a) | PCP-MAN-004: critério do analista; a ferramenta aprende |
| 81 | RMM | Na água, o Gerencial de agosto estava R$ 1.616,72 acima do acumulado da apuração (sem o Politejo). Você tirou essa diferença em set/26? De onde ela veio? | 1.616,72 | (a) | PCP-MAN-004: nota antiga mudou no acumulado |
| 86 | JDM | Na linha dupla de set/26, como você escolheu as quantidades (264 m, 454,13 m³, 50 m², 1 PV) e a divisão do estouro (10.707,26 iguais em 3 linhas e o resto no assentame... | 142.928,01 | (a) | PCP-MAN-005: % da equipe própria pela obra |
| 92 | JDM | A tela da V S Moura de R$ 19.361,01 (pedido 4509611246) está sem categoria na apuração e ficou fora do Gerencial de set/26. É a 2ª parte da tela da prefeitura? Vai par... | 19.361,01 | (b) | passado (set/26) |
| 93 | JDM | O FD de pavimentação TPLAN de R$ 17.837,38 (brita Santa Isabel, 31/08) está no REAL de set/26 do RESUMO, mas não foi ao Gerencial. Deve entrar (em qual linha) ou fica ... | 17.837,38 | (b) | passado (set/26) |
| 95 | JDM | A mão de obra de R$ 13.863,24 classificada como 'MOP RESERVATORIO' não tem linha no RESUMO e ficou fora do Gerencial de set/26. Em qual linha do reservatório ela deve ... | 13.863,24 | (b) | passado (set/26) |
| 97 | JDM | A brita da Polimix de R$ 7.475,50 (PASSEIOS, 31/08) está no REAL de set/26 do RESUMO mas não no Gerencial. Deve entrar? | 7.475,50 | (b) | passado (set/26) |
| 98 | JDM | Belita BM 7 (R$ 5.785,50): foram 2 meses de manutenção (5.400,00) + 385,50 de grama? Pode mandar o boletim? | 5.785,50 | (b) | passado (set/26) |
| 99 | JDM | Recomposição do muro ala (R$ 2.316,81) foi lançada inteira em set/26, mas a linha dupla do mês (R$ 209.460,54) já está toda nos outros serviços. De onde vem esse custo? | 2.316,81 | (b) | passado (set/26) |
| 102 | JDM | O cimento de R$ 1.227,00 lançado em agosto em 'MOP CONTENÇÕES' foi estornado em set/26 (com nova baixa de 1.134,40; líquido −92,60). Por que não entrou no Gerencial? | 92,60 | (b) | passado (set/26) |
| 103 | PQV | As NFs 102 e 103 da BLZ (R$ 18.683,59 e R$ 162.510,28; pedidos 4509570090 e 4509570456) são aditivos do contrato de pavimentação? Toda nota desses pedidos vai para as ... | 181.193,87 | (b) | passado (set/26) |
| 104 | PQV | A linha 'Estorno ISS, autorizado por EMERSON C.' (R$ 4.476,00, fev/26) estava na Rede Elétrica no fechamento de agosto e passou para Taxas em setembro? Se sim, o poste... | 141.346,54 | (b) | passado (set/26) |
| 105 | PQV | No custo indireto de set/26 você lançou +124.805,60 em 'JULHO/26' (=198.878,66 − 74.073,06) e −77.599,61 em MAIO/26 e nas duas JUN/26. De onde vêm esses três números? ... | 107.993,23 | (a) | PCP-MAN-005: transferência entre obras / acerto do acumulado |
| 106 | PQV | O valor das lixeiras (R$ 17.610,79) foi lançado em 'Travessias aéreas' (4.610,79), 'Placas' (3.000) e 'Cartilha (Estimado)' (10.000). Está certo? As placas e a cartilh... | 60.483,37 | (b) | passado (set/26) |
| 107 | PQV | A NF 9 da SENO (R$ 38.636,41, 'serviço projeto - equipamentos') foi dividida em Retrabalhos Tataki 14.471,40, Tampão 7.121,82, Juros 7.020,82, PV 5.022,20 e Assentamen... | 53.409,03 | (b) | passado (set/26) |
| 108 | PQV | Fat. Dir. Drenagem Profunda caiu R$ 50.977,47 sem nota nova (agosto 3.750.777,07 → setembro 3.699.799,60). É a retirada do ajuste 'BLZ LANÇAM' (aba DRP, B377)? Em qual... | 50.977,47 | (a) | PCP-MAN-004: nota antiga mudou no acumulado |
| 109 | PQV | Abastecimento Água: as notas somam R$ 44.826,42 (BLZ 18.726,36 + SENO 12.999,95 + 13.000,11 + ISS 100), mas a apuração mostra variação de R$ 41.699,26. De onde vêm os ... | 50.886,72 | (b) | passado (set/26) |
| 111 | PQV | A NF 100 da BLZ (R$ 41.065,70, 26/08) é devolução da retenção técnica da terraplanagem? Por que R$ 39.010,28 na retenção e o resto (com o diesel de R$ 2.432,64) em 'Li... | 43.498,34 | (b) | passado (set/26) |
| 112 | PQV | A NF 40 da LC PAVIMENTAÇÕES foi lançada na linha da LAMOUNIER ('INTERTRAVADO MÃO DE OBRA'). São a mesma empresa/contrato? | 40.871,40 | (b) | passado (set/26) |
| 113 | PQV | Os anéis e a laje de concreto da CONCRETON (R$ 20.204, material de esgoto) entraram em 'Retrabalhos de guias e sarjetas devido chuvas'. Está certo? | 33.626,82 | (b) | passado (set/26) |
| 115 | PQV | Os R$ 436,99 em 'Fornecimento material - areia - reparos' vieram de Praças (guarda-corpo/pintura)? Por que não foi tudo para 'Mão de obra - Praça 2'? | 25.937,94 | (b) | passado (set/26) |
| 116 | PQV | Os R$ 4.500 restantes de Consultorias Técnicas (talvez a ANGATU 'revisão do projeto das praças') devem ir para alguma linha de obra? | 23.100,00 | (b) | passado (set/26) |
| 117 | PQV | Os R$ 4.101,66 de depreciação/reforma/seguro (rateio do escritório que veio no PEP de esgoto) foram para 'Passeios - Praça 2'. É isso mesmo ou deveriam ir para o custo... | 16.628,71 | (b) | passado (set/26) |
| 120 | PQV | O canteiro de set/26 tem R$ 8.591,64 (digitado); a apuração mostra R$ 7.702,97 em Desmobilização de Canteiro. De onde vêm os R$ 888,67 a mais? | 8.591,64 | (b) | passado (set/26) |
| 123 | PQV | Muro APP (−1.731,30) e Fat. Dir. Pavimentação (−1.380,82) caíram sem nota nova. Foi a reclassificação das tomadas de passivo de dez/25 para VOLL? | 1.731,30 | (a) | PCP-MAN-004: nota antiga mudou no acumulado |
| 125 | PQV | Fat. Dir. Esg. Sani. BLZ subiu R$ 148,11 sem nota nova. Foi alguma reclassificação de linha antiga? | 148,11 | (a) | PCP-MAN-004: nota antiga mudou no acumulado |
| 126 | ELD | A medição BM 01 da Nóbrega (nota 57, R$ 824.879,72, paga em 25/09) está na aba PAV da apuração mas não no Gerencial de set/26. Foi esquecimento ou você quer lançar só ... | 824.879,72 | (b) | passado (set/26) |
| 128 | ELD | Todo o diesel e o aluguel de máquinas da base de set/26 (R$ 89.316,22) foram para o 'Reforço do subleito no entorno'. É só deste mês ou daqui em diante esses custos vã... | 89.316,22 | (a) | PCP-MAN-004: critério do analista; a ferramenta aprende |
| 129 | ELD | No meio-fio, diesel (R$ 552,50) e betoneira (R$ 899,82) entram mesmo na linha de concreto? E a quantidade deve ser valor ÷ R$ 557 ou os m³ das notas (131,59 m³)? | 78.943,35 | (c) | regra da quantidade |
| 131 | ELD | Na aba TPL, 'SALÁRIOS COMPACTAÇÃO DE ATERRO' (R$ 41.820,49 em set/26 e R$ 24.274,95 em ago/26) e o reembolso da compactação (R$ 500,00) estão marcados como escavação (... | 42.320,49 | (b) | passado (set/26) |
| 132 | ELD | Você anotou na PJ 'aumento de 8,4 mil de rateio não justificado'. O rateio de set/26 (R$ 28.665,44) fica inteiro no Gerencial? | 28.665,44 | (c) | rateio 3080 entra inteiro? |
| 137 | ELD | A baixa de estoque da grelha Lasmar (R$ 68.233,20, 30/09) ficou fora de set/26 (só R$ 526,79 entraram como material). Ela já estava no Gerencial antes? | 16.545,25 | (b) | passado (set/26) |
| 147 | ELD | O diesel lançado no objeto 'Limpeza' da terraplenagem vai sempre para 'Regularização de quadras' ou só em set/26? | 3.394,62 | (a) | PCP-MAN-004: critério do analista; a ferramenta aprende |

Total: (a) 23 · (b) 37 · (c) 4 · (d) 0
