# PROPOSTA — Cadastro da obra: onde nasce cada dado (30/11/2026)

Pedido do Felipe: fechar os dados de cada empreendimento que **não nascem dentro de uma área** (lotes, localização etc.), com visão disso dentro da ferramenta,
e definir 100% onde nasce cada dado. **APROVADA pelo Felipe em 30/11/2026 ("Pode seguir").** Carga feita em `comum_obra_campo.json` e `comum_obra_ficha.json`
(1.430 valores, 49 obras, 10 "a conferir"); tela na cópia de teste da Governança (abas Cadastro e Campos). Flor do Sertão e Flor do Mandacaru: ainda sem decisão.

## De onde li (só leitura)
- **Curva das Obras** › `Dashboard Gestão de Obras\Curva das Obras\2026\Curvas das Obras-A261026 - SET-26 - R01.xlsx` › aba **DADOS OBRAS URBA (BI)** (49 linhas, 46 colunas).
- **BaseDashboard** › `Pública\Planejamento e Controle\BaseDashboard_v2.xlsx` › aba **dLocalizacaoObras** (50 linhas, 20 colunas).
- Ligação com a lista única: 45 obras da Curva e 49 da BaseDashboard se ligaram pelo nome.

## A regra proposta: 4 "donos"
1. **Cadastro da obra** (dono: Planejamento e Controle, tela **Governança**): o que identifica a obra e não muda todo mês. Nasce aqui e todas as áreas leem daqui.
2. **Viabilidade** (dono: Orçamentos/viabilidade): números da aprovação do negócio. Enquanto Orçamentos não tiver a própria base na ferramenta, ficam no cadastro
   como **"foto da viabilidade"** (só se muda com nova viabilidade aprovada).
3. **Cronograma** (dono: Planejamento): datas que mudam com a obra (TVO, entrega, % físico). **Não entram no cadastro**: já nascem no Cronograma/Curva.
4. **Contas** (ninguém digita): percentuais e R$/m² são calculados na hora a partir dos números acima.

## Campo por campo
| Campo | Dono (onde nasce) | Hoje está em | Observação |
|---|---|---|---|
| Nome oficial, nome curto, sigla, situação | Cadastro | lista única (já existe) | — |
| Cidade, UF | Cadastro | BaseDashboard (49) e Curva (48) | 5 diferenças a resolver (abaixo) |
| Endereço, CEP | Cadastro | BaseDashboard (26) | faltam 11 obras |
| Latitude, longitude | Cadastro | BaseDashboard (34) e Curva (38), sem diferença | faltam 9 obras |
| Lotes | Cadastro | BaseDashboard (35) e Curva (47) | 7 diferenças a resolver |
| Tipologia, Aberto/Fechado, produto | Cadastro | Curva (45) | — |
| Lançamento (data) | Cadastro | Curva (41) | é do Comercial, mas não muda depois |
| Classificação nova/antiga | Cadastro | BaseDashboard (21) | — |
| Código do Comercial, nome no Comercial | Cadastro | BaseDashboard (43) | liga com o sistema do Comercial |
| Links (imagem, logo, plano de obra, pasta do relatório fotográfico) e texto de apresentação | Cadastro | BaseDashboard (13 a 33) | — |
| Equipe: engenheiro, analista de planejamento, AT, auxiliar de engenharia (com e-mail) | Cadastro (aba Equipe) | Curva (22 a 48) | muda às vezes; guardar desde quando |
| Áreas (total, útil, viária, pavimentação), extensões (viária, guias), redes (água, esgoto, drenagem), poço, reservatório | Cadastro, como "dados do projeto aprovado" | Curva (8 a 43) | quando Projetos tiver a base própria, passa a ser deles |
| CFO, orçamento de viabilidade, custo contrapartida, custo loteamento (R$) | Viabilidade (foto) | Curva (33 a 42) | — |
| TVO, entrega, status da obra | Cronograma | Curva | não copiar; a tela mostra lendo do Cronograma |
| Aproveitamento %, índice viário %, R$/m², médias Urba | Contas | Curva | não guardar |
| Mês, Nº, colunas de controle do BI | — | Curva | descartar |

## O que falta ou não bate (a resolver na tela, sem digitar tudo de novo)
- **Lotes diferentes** entre Curva × BaseDashboard: Unique Club One/Two (443 × 439), Regatas (729 × 732), Santa Iria (1101 × 1143), Vila América (644 × 569),
  Urba Uberaba Estilo/Ess./Viver (589 × 281), Estilo Urba Prudente (263 × 429), Essência Urba Prudente (166 × 429).
- **Cidade/UF diferentes:** Balneário (Presidente Prudente × Alvares Machado); Urba Uberaba Estilo/Smart (a Curva diz Cuiabá/MT → linha errada na Curva);
  Unique (Distrito Federal × "Brasília"); Bem Viver Prudente (só a grafia).
- **Sem latitude/longitude (9):** Bem Viver Prudente, Smart Urba Canaã, Solar das Acácias, Arana - Fase 1, Ibra, Monte Carlo, Balneário, Smart Urba Uberaba, Dunlop 3.
- **Sem endereço (11):** Bem Viver Prudente, Botanique Cuiabá, Unique Club One/Two, Parque Vista da Serra, Smart Urba Canaã, Solar das Acácias, Arana - Fase 1, Ibra, Monte Carlo, Balneário, Smart Urba Uberaba.
- **Sem dados técnicos/viabilidade (~10):** Ibra, Monte Carlo, Balneário, Recanto do Moinho (Avenida), Porto Ville, Amparo, Viver Urba Uberaba, Smart Urba Uberaba, Dunlop 3, Arana - Fase 1.
- A Curva tem **Flor do Sertão** e **Flor do Mandacaru** (concluídas), que não estão na lista única. E o **Portal das Águas** da Curva é o Amparo (falta esse nome alternativo).

## Como trazer o que falta
1. **Carga inicial pelo Claude:** junta as duas planilhas no cadastro. Onde só uma tem o dado, entra direto, com a fonte anotada. Onde as duas têm e não batem,
   **não escolho**: o campo fica "a conferir" com os dois valores lado a lado.
2. **Tela Governança, aba "Cadastro":** uma ficha por obra, com os campos vazios ou "a conferir" em laranja e um filtro "faltando dado".
   Latitude/longitude: colar o link do Google Maps que a tela separa os números. Endereço e CEP: digitar.
3. **Dados técnicos e viabilidade que não existem em planilha nenhuma:** a tela gera uma lista "pedir ao engenheiro/Orçamentos" por obra, para você mandar.
4. **Depois:** a dLocalizacaoObras e a aba da Curva passam a ser **cópias** do cadastro (não se digita mais lá). Isso é uma etapa separada, com a Publicações.

## Decisões que preciso do Felipe
- Pode seguir com os 4 donos acima?
- Flor do Sertão e Flor do Mandacaru entram na lista única (como "fora de execução")?
