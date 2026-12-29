-- O mercado de mentira dos testes: poucos ativos, com preços redondos.
INSERT OR REPLACE INTO ativo (codigo, tipo, nome, valor, data, volume, vencimento, taxa) VALUES
  ('PETR4', 'acao', 'PETROBRAS PN', 40, '2026-12-28', 2000, NULL, NULL),
  ('PETR3', 'acao', 'PETROBRAS ON', 45, '2026-12-28', 300, NULL, NULL),
  ('BTOW3', 'acao', 'B2W DIGITAL ON', 68, '2021-07-16', 9000, NULL, NULL),
  ('ITUB4', 'acao', 'ITAUUNIBANCO PN', 39.34, '2026-12-28', 400, NULL, NULL),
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
  ('BTC', 2025, '{"03-14": 200000}');
