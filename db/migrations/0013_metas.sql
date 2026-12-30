CREATE TABLE meta (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
  carteira_id INTEGER REFERENCES carteira (id) ON DELETE SET NULL, -- vazio conta todas as carteiras de verdade: excluir a carteira não apaga a meta
  nome TEXT NOT NULL,
  valor REAL NOT NULL,
  prazo TEXT NOT NULL -- o mês, como 2028-12
);
CREATE INDEX meta_usuario ON meta (usuario_id);
CREATE INDEX meta_carteira ON meta (carteira_id);
