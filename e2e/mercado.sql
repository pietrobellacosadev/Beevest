-- O mercado de mentira dos testes: poucos ativos, com preços redondos.
INSERT OR REPLACE INTO ativo (codigo, tipo, nome, valor, data, volume, vencimento, taxa) VALUES
  ('PETR4', 'acao', 'PETROBRAS PN', 40, '2026-12-28', 2000, NULL, NULL),
  ('PETR3', 'acao', 'PETROBRAS ON', 45, '2026-12-28', 300, NULL, NULL),
  ('BTOW3', 'acao', 'B2W DIGITAL ON', 68, '2021-07-16', 9000, NULL, NULL),
  ('ITUB4', 'acao', 'ITAUUNIBANCO PN', 39.34, '2026-12-28', 400, NULL, NULL),
  ('BBAS3', 'acao', 'BRASIL ON', 25, '2026-12-28', 500, NULL, NULL),
  ('LJQQ3', 'acao', 'QUERO-QUERO ON', 3, '2026-12-28', 5, NULL, NULL),
  ('HGLG11', 'fii', 'FII CSHG LOG', 160, '2026-12-28', 90, NULL, NULL),
  ('XRP', 'cripto', 'XRP', 11, '2026-12-28', 3, NULL, NULL),
  ('XRPH11', 'etf', 'HASHDEX XRP', 20, '2026-12-28', 9, NULL, NULL),
  ('BTC', 'cripto', 'Bitcoin', 280000, '2026-12-28', 21, NULL, NULL),
  ('Tesouro Selic 01/03/2029', 'tesouro', 'Tesouro Selic 2029', 17000, '2026-12-28', NULL, '2029-03-01', 0.1),
  ('IBOV', 'indice', 'Ibovespa', 160000, '2026-12-28', NULL, NULL, NULL);
-- Os juros e as expectativas.
INSERT OR REPLACE INTO ativo (codigo, tipo, nome, valor, data) VALUES
  ('SELIC', 'juros', 'Meta da Selic, % ao ano', 13.75, '2026-12-28'), ('CDI', 'juros', 'CDI, % ao dia', 0.05, '2026-12-28'), ('IPCA', 'inflacao', 'IPCA, % no mês', 0.36, '2026-11-01'),
  ('USD', 'moeda', 'Dólar PTAX', 5.68, '2026-12-28'), ('Focus IPCA 2027', 'expectativa', 'IPCA esperado para 2027', 5.38, '2026-12-24');
INSERT OR REPLACE INTO serie (codigo, ano, dias) VALUES
  ('PETR4', 2024, '{"12-30": 35.5}'),
  ('PETR4', 2025, '{"01-02": 36, "03-14": 30, "03-17": 31}'),
  ('PETR4', 2026, '{"03-02": 40, "12-28": 40}'),
  ('BTC', 2025, '{"03-14": 200000}'),
  ('BTC', 2026, '{"03-02": 280000, "12-28": 280000}'),
  ('BBAS3', 2024, '{"04-12": 56, "04-15": 28}'),
  ('HGLG11', 2025, '{"03-14": 150}'),
  ('HGLG11', 2026, '{"03-02": 158, "12-23": 158, "12-28": 160}'),
  ('BTOW3', 2021, '{"07-15": 70, "07-16": 68}'),
  ('Tesouro Selic 01/03/2029', 2025, '{"03-14": 15000}'),
  ('Tesouro Selic 01/03/2029', 2026, '{"03-02": 16000, "12-28": 17000}'),
  ('IBOV', 2025, '{"03-14": 120000}'),
  ('IBOV', 2026, '{"12-28": 150000}'),
  ('CDI', 2025, '{"03-14": 5, "03-17": 1, "03-18": 1}'),
  ('IPCA', 2025, '{"04-01": 1}'),
  ('SELIC', 2025, '{"12-30": 15}'),
  ('SELIC', 2026, '{"06-18": 14, "12-28": 13.75}'),
  ('BBAS3', 2026, '{"12-23": 24, "12-28": 25}');
INSERT OR REPLACE INTO provento (codigo, com, tipo, parcela, valor, pagamento) VALUES
  ('PETR4', '2025-03-13', 'dividendo', 0, 9, '2025-04-01'),
  ('PETR4', '2025-03-17', 'jcp', 0, 1, '2025-04-01'),
  ('PETR4', '2026-12-21', 'dividendo', 0, 0.5, '2099-02-22');
INSERT OR REPLACE INTO evento (codigo, data, tipo, fator) VALUES ('BBAS3', '2024-04-12', 'desdobramento', 2);
-- A Petrobras lucra R$ 120 por ano com 12 ações: R$ 10 por ação, e P/L 4.
INSERT OR REPLACE INTO empresa (raiz, cnpj, setor) VALUES ('PETR', '33000167000101', 'Petróleo e Gás');
INSERT OR REPLACE INTO balanco (cnpj, fim, inicio, receita, lucro, patrimonio, acoes) VALUES
  ('33000167000101', '2024-12-31', '2024-01-01', 900, -30, 500, 12), ('33000167000101', '2025-09-30', '2025-01-01', 700, 70, 550, 12),
  ('33000167000101', '2025-12-31', '2025-01-01', 1000, 100, 560, 12), ('33000167000101', '2026-09-30', '2026-01-01', 900, 90, 600, 12);
INSERT OR REPLACE INTO serie (codigo, ano, dias) VALUES ('HGLG11 patrimonio', 2026, '{"11-01": 200}');
-- As manchetes: duas citam a Petrobras, e as outras enchem a página para o "Mostrar mais".
INSERT OR REPLACE INTO noticia (url, titulo, fonte, em) VALUES
  ('https://exemplo.com/petrobras', 'Petrobras (PETR4) anuncia dividendos', 'InfoMoney', unixepoch('2026-12-29 12:00')), ('https://exemplo.com/petroleo', 'Petrobras descobre óleo novo', 'Money Times', unixepoch('2026-12-28 12:00')), ('https://exemplo.com/pix', 'BC muda regras do Pix', 'Banco Central', unixepoch('2026-12-20 12:00'));
WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 20) INSERT OR REPLACE INTO noticia SELECT 'https://exemplo.com/' || i, 'Bolsas da Europa fecham de lado ' || i, 'Exame', unixepoch('2026-12-10 12:00') + i FROM n;
-- Os preços daqui não mudam: um alerta do XRP nasce como se o último fechamento conferido fosse antigo, e assim o de 28/12 vale como novo.
CREATE TRIGGER IF NOT EXISTS alerta_que_chega AFTER INSERT ON alerta WHEN new.codigo = 'XRP' BEGIN UPDATE alerta SET base = '2026-12-01', valor = 12 WHERE id = new.id; END;
