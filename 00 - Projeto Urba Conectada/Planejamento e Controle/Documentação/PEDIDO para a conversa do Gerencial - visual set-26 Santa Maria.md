# PEDIDO para a conversa "Inicio Planejamento e Controle" (dona do Gerencial) — 09/11/2026

**De:** conversa de entrada de Planejamento e Controle (frente Apuração → Gerencial). **Aprovado pelo Felipe em 09/11/2026 ("Sim, pode levar").**
Nada foi publicado. A página Gerencial não foi mexida. Publicar só pela conversa "Publicações".

## O que o Felipe aprovou
O visual do esboço `Esboços\Apuração - Gerencial teste\Gerencial set-26 - visual no painel (esboço).html`
(Santa Maria, set/26, montado pela ferramenta com o SAP + boletins de medição e comparado com o Excel do analista).

## O que levar para a página Gerencial
1. **Coluna "Excel do mês"** ao lado do Valor do mês (só para comparar enquanto o analista ainda faz o Excel).
2. **Marcas por linha:** ✓ igual ao Excel · ⚠ diferente · ↔ valor veio do boletim de medição.
3. **Filtro "⚠ Diferente do Excel"** junto de Tudo / Com valor no mês.
4. **Quadro lateral "Comparação com o Excel"** com os 4 níveis do que precisa bater:
   1) total do mês = dinheiro do SAP; 2) por disciplina; 3) por serviço (quantidade e valor do boletim); 4) tendência/riscos = opinião do analista (só guardar).
   E a lista "Por que difere" e "Perguntar ao analista".
5. **Boletim de medição como fonte da divisão por serviço** (hoje a página tem o "↔ Distribuir" digitado à mão):
   valor do mês = acumulado do boletim até o último BM fechado − acumulado do mês anterior; idem quantidade;
   "FATURAMENTO DIRETO - A DESCONTAR" = FD do boletim; "JÁ DESCONTADO" = SAP. Regra do mês: entra o boletim já fechado quando o analista fecha.
6. **Mudança de previsto no mês** precisa ficar registrada (ex.: PEAD DN63 Água U2: R$ 67 mil em ago → R$ 278 mil em set).

## Onde está tudo
- Como foi montado e os números: `Planejamento e Controle\Documentação\CONTINUAR - Apuração Gerencial.md`, seção "Gerencial de set/26 MONTADO".
- Scripts e dados: `Esboços\Apuração - Gerencial teste\montar_gerencial_set.py` → `gerencial_set_montado.json`; páginas: `montar_pagina_set.py`.
- Resultado: montado R$ 4.496.617,01 = SAP; Excel R$ 4.193.096,09; diferença explicada (Água U2 R$ 303.435,42 fora do Excel; entulhos R$ 83,28; R$ 2,22 arredondamento).
