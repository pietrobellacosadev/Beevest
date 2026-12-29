-- Preenche ativo.dia, semana, mes e ano (0006_mercado.sql) de quem ainda é negociado.
-- A variação do dia é só a do último pregão: quem não teve negócio nele fica sem ela. Nem todo grupamento é conhecido: a B3 não lista os de BDRs, ETFs e outros fundos,
-- e um salto desse tamanho neles (`salto`) deixa sem variação os períodos que passam por ele.
-- O preço de comparação é o do dia pedido ou o último antes dele, se não passar de 15 dias: quem quase não é negociado fica sem variação. `max(dia || preço)` acha o mais novo dos quatro períodos numa leitura só: o D1 cobra por linha lida.
WITH vivo AS MATERIALIZED (
  SELECT codigo, tipo, data, valor, max(data) OVER (PARTITION BY tipo) AS ultimo, date(data, '-7 day') AS d7, date(data, '-30 day') AS d30, date(data, '-365 day') AS d365
  FROM ativo WHERE tipo NOT IN ('juros', 'inflacao', 'expectativa') AND data >= (SELECT date(max(data), '-10 day') FROM ativo WHERE tipo = 'acao')
), base AS MATERIALIZED (
  SELECT codigo, data, valor,
    max(CASE WHEN dia < data AND data = ultimo THEN dia || preco END) AS b1, max(CASE WHEN dia <= d7 THEN dia || preco END) AS b7,
    max(CASE WHEN dia <= d30 THEN dia || preco END) AS b30, max(CASE WHEN dia <= d365 THEN dia || preco END) AS b365,
    coalesce(max(CASE WHEN tipo IN ('bdr', 'etf', 'fundo') AND (razao < 0.55 OR razao > 1.8) THEN dia END), '') AS salto
  FROM (SELECT v.*, s.ano || '-' || d.key AS dia, d.value AS preco, d.value * 1.0 / lag(d.value) OVER (PARTITION BY v.codigo ORDER BY s.ano, d.key) AS razao FROM vivo v JOIN serie s ON s.codigo = v.codigo AND s.ano >= substr(date(d365, '-15 day'), 1, 4), json_each(s.dias) d WHERE d.value > 0)
  GROUP BY codigo
), muda AS (
  SELECT codigo, qual, CASE WHEN substr(de, 1, 10) >= salto AND substr(de, 1, 10) >= date(p.data, '-' || (qual + 15) || ' day') THEN round(valor * coalesce((SELECT exp(sum(ln(fator))) FROM evento e WHERE e.codigo = p.codigo AND e.data >= substr(de, 1, 10) AND e.data < p.data), 1) / CAST(substr(de, 11) AS REAL) - 1, 6) END AS v
  FROM (SELECT codigo, data, valor, salto, 1 AS qual, b1 AS de FROM base UNION ALL SELECT codigo, data, valor, salto, 7, b7 FROM base UNION ALL SELECT codigo, data, valor, salto, 30, b30 FROM base UNION ALL SELECT codigo, data, valor, salto, 365, b365 FROM base) p
), novo AS (
  SELECT codigo, max(CASE qual WHEN 1 THEN v END) AS dia, max(CASE qual WHEN 7 THEN v END) AS semana, max(CASE qual WHEN 30 THEN v END) AS mes, max(CASE qual WHEN 365 THEN v END) AS ano FROM muda GROUP BY codigo
)
UPDATE ativo SET dia = novo.dia, semana = novo.semana, mes = novo.mes, ano = novo.ano
FROM novo WHERE novo.codigo = ativo.codigo AND (ativo.dia, ativo.semana, ativo.mes, ativo.ano) IS NOT (novo.dia, novo.semana, novo.mes, novo.ano);
-- Quem deixou de ser negociado não fica com a última variação para sempre.
UPDATE ativo SET dia = NULL, semana = NULL, mes = NULL, ano = NULL
WHERE data < (SELECT date(max(data), '-10 day') FROM ativo WHERE tipo = 'acao') AND (dia, semana, mes, ano) IS NOT (NULL, NULL, NULL, NULL);
