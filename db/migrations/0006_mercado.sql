-- Quanto o preço mudou contra o dia anterior, 7 dias, 30 dias e um ano atrás, já descontados os desdobramentos. Frações: 0.012 é 1,2%. Quem calcula é coleta/variacoes.sql, no fim de cada coleta.
ALTER TABLE ativo ADD COLUMN dia REAL;
ALTER TABLE ativo ADD COLUMN semana REAL;
ALTER TABLE ativo ADD COLUMN mes REAL;
ALTER TABLE ativo ADD COLUMN ano REAL;

CREATE TABLE favorito (
  usuario_id INTEGER NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
  codigo TEXT NOT NULL,
  PRIMARY KEY (usuario_id, codigo)
) WITHOUT ROWID;
