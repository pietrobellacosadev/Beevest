-- Datas em segundos. Toda tabela com dados da pessoa aponta para `usuario` com ON DELETE CASCADE: é isso que faz "Excluir a conta" apagar tudo.
CREATE TABLE usuario (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE, -- sempre em minúsculas
  google TEXT UNIQUE, -- o número da conta no Google: o e-mail pode mudar, ele não. Vazio em quem só entrou com o código
  nome TEXT,
  foto TEXT,
  criado_em INTEGER NOT NULL
);

CREATE TABLE sessao (
  hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
  vence_em INTEGER NOT NULL
);
CREATE INDEX sessao_usuario ON sessao (usuario_id);

-- Os códigos enviados por e-mail. Depois de uma hora, o próximo pedido, de qualquer pessoa, apaga: até lá, serve para contar quantos foram pedidos.
CREATE TABLE codigo (
  pedido TEXT PRIMARY KEY, -- hash do sorteio que fica no navegador de quem pediu
  email TEXT NOT NULL,
  hash TEXT NOT NULL,
  tentativas INTEGER NOT NULL DEFAULT 0,
  criado_em INTEGER NOT NULL
);
CREATE INDEX codigo_email ON codigo (email);
