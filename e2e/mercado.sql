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
INSERT OR REPLACE INTO serie (codigo, ano, dias) VALUES
  ('PETR4', 2024, '{"12-30": 35.5}'),
  ('PETR4', 2025, '{"01-02": 36, "03-14": 30, "03-17": 31}'),
  ('PETR4', 2026, '{"12-28": 40}'),
  ('BTC', 2025, '{"03-14": 200000}'),
  ('BTC', 2026, '{"12-28": 280000}'),
  ('BBAS3', 2024, '{"04-12": 56, "04-15": 28}'),
  ('HGLG11', 2025, '{"03-14": 150}'),
  ('HGLG11', 2026, '{"12-23": 158, "12-28": 160}'),
  ('IBOV', 2025, '{"03-14": 120000}'),
  ('IBOV', 2026, '{"12-28": 150000}'),
  ('CDI', 2025, '{"03-14": 5, "03-17": 1, "03-18": 1}'),
  ('IPCA', 2025, '{"04-01": 1}');
INSERT OR REPLACE INTO provento (codigo, com, tipo, parcela, valor, pagamento) VALUES
  ('PETR4', '2025-03-13', 'dividendo', 0, 9, '2025-04-01'),
  ('PETR4', '2025-03-17', 'jcp', 0, 1, '2025-04-01'),
  ('PETR4', '2026-12-21', 'dividendo', 0, 0.5, '2099-02-22');
INSERT OR REPLACE INTO evento (codigo, data, tipo, fator) VALUES ('BBAS3', '2024-04-12', 'desdobramento', 2);
