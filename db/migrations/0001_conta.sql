-- Datas em segundos. Toda tabela com dados da pessoa aponta para `usuario` com ON DELETE CASCADE: é isso que faz "Excluir a conta" apagar tudo.
CREATE TABLE usuario (
  id INTEGER PRIMARY KEY,
  google TEXT NOT NULL UNIQUE, -- o número da conta no Google: o e-mail pode mudar, ele não
  nome TEXT NOT NULL,
  email TEXT NOT NULL,
  foto TEXT,
  criado_em INTEGER NOT NULL
);

CREATE TABLE sessao (
  hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
  vence_em INTEGER NOT NULL
);
CREATE INDEX sessao_usuario ON sessao (usuario_id);
