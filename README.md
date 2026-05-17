# 💸 Gastou

Controlador de gastos pessoais feito com Electron + SQLite.

## Estrutura do projeto

```
gastou/
├── package.json         # configuração e dependências
└── src/
    ├── main.js          # processo principal do Electron (Node.js)
    ├── preload.js       # ponte segura entre main e front end
    ├── index.html       # interface do app
    └── app.js           # lógica do front end
```

## Como funciona

```
[index.html + app.js]  ←→  [preload.js]  ←→  [main.js + SQLite]
     Front end               Ponte              Back end
```

- **main.js**: roda em Node.js, cria a janela e acessa o banco de dados
- **preload.js**: expõe funções seguras pro front end via `window.gastou`
- **app.js**: chama essas funções e atualiza a tela

## Instalação e execução

```bash
# 1. Instalar dependências
npm install

# 2. Rodar o app
npm start
```

## Banco de dados

O arquivo `gastou.db` é criado automaticamente na pasta de dados do app.
Você pode abrir ele com o [DB Browser for SQLite](https://sqlitebrowser.org/) pra ver os dados.

## Tabelas

```sql
categorias (id, nome, cor)
gastos (id, descricao, valor, categoria_id, data)
```

## Ideias para evoluir o projeto

- [ ] Definir um limite/orçamento mensal por categoria
- [ ] Exportar relatório em CSV
- [ ] Gráfico de linha com histórico dos últimos meses
- [ ] Modo de gastos recorrentes (aluguel, assinaturas)
- [ ] Ícones personalizados por categoria
