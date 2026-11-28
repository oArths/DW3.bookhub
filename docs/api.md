# API do BookHub

Especificação técnica e contrato de rotas extraídos de `backend/server.js`, `backend/routes/*.js`, `backend/schemas/index.js`, `backend/middleware/sanitizarEntradas.js` e `backend/services/livroConsulta.js`.

---

## 1. Convenções Globais

- **Endereço base local:** `http://localhost:3000`.
- **Formato de comunicação:** JSON em todas as requisições com corpo (`Content-Type: application/json`) e em todas as respostas de dados.
- **Prefixos de rotas:** Não há prefixo global `/api`. Os prefixos reais montados no servidor Express são:
  - `/usuarios`
  - `/livros`
  - `/reviews`
  - `/listas`
  - `/salvos`
- **Identificadores:** IDs internos são strings de 24 caracteres hexadecimais correspondentes a `ObjectId` do MongoDB.
- **Formato de erros de validação (Zod):** Quando o corpo da requisição não atende aos esquemas declarados, o servidor responde com status `400 Bad Request` na estrutura:
  ```json
  {
    "erro": "Primeira mensagem de erro",
    "erros": [
      {
        "campo": "nome_do_campo",
        "mensagem": "Descrição do problema de validação"
      }
    ]
  }
  ```
- **Proteção contra Injeção NoSQL:** Um middleware global intercepta todas as requisições com corpo e higieniza chaves que contenham operadores com `$` ou `.`. O parser de query do Express utiliza o modo `simple`.

---

## 2. Rota de Saúde

### `GET /`
Verifica se o servidor Express está ativo e pronto para atender requisições.

- **Resposta de sucesso:** `200 OK`
- **Corpo retornado:** Texto simples `API do BookHub está no ar!`

---

## 3. Usuários (`/usuarios`)

### `POST /usuarios` — Cadastrar conta
Cria uma nova conta de usuário no sistema com senha criptografada via bcrypt.

- **Corpo da requisição:**
  ```json
  {
    "username": "maria_leitora",
    "email": "maria@example.com",
    "password": "senha-segura-123",
    "nome": "Maria Silva",
    "bio": "Leitora ávida de ficção científica."
  }
  ```
- **Regras:**
  - `username` (obrigatório): 3 a 30 caracteres, sem espaços.
  - `email` (obrigatório): formato válido de e-mail.
  - `password` (obrigatório): 8 a 72 caracteres.
  - `nome` (opcional): até 80 caracteres.
  - `bio` (opcional): até 300 caracteres.
- **Sucesso:** `201 Created` com os dados do usuário criado (omitindo `passwordHash`).
- **Erros:**
  - `400 Bad Request`: falha na validação dos campos.
  - `409 Conflict`: `Username ou email já cadastrado.` (violação do índice único do MongoDB).
  - `500 Internal Server Error`: erro inesperado no servidor.

---

### `POST /usuarios/login` — Autenticar usuário
Valida as credenciais do usuário.

- **Corpo da requisição:**
  ```json
  {
    "email": "maria@example.com",
    "password": "senha-segura-123"
  }
  ```
- **Sucesso:** `201 Created` *(código retornado pelo Express)* com o documento do usuário (sem `passwordHash`).
- **Erros:**
  - `400 Bad Request`: dados incompletos ou inválidos.
  - `404 Not Found`: `Email ou senha incorretos.` *(código HTTP utilizado pelo controller)*.
  - `500 Internal Server Error`: erro inesperado no servidor.
- **Aviso arquitetural:** Este endpoint não emite tokens JWT, cookies HTTP-only nem sessões de servidor. A interface armazena o `_id` retornado no `localStorage` do navegador.

---

### Recuperação de Senha

#### 1. `POST /usuarios/forgot-password`
Gera um código numérico de 6 dígitos para redefinição de senha e o envia por e-mail via Resend.

- **Corpo:** `{ "email": "maria@example.com" }`
- **Regras:** Cooldown obrigatório de 60 segundos entre envios para o mesmo endereço. O código gerado é válido por 1 hora no banco de dados. *(Nota: o e-mail HTML enviado exibe visualmente o aviso de "10 minutos", embora a validade no banco seja de 1 hora).*
- **Sucesso:** `200 OK` `{ "mensagem": "Código enviado para o seu email." }`
- **Erros:**
  - `400 Bad Request`: e-mail ausente ou inválido.
  - `404 Not Found`: `Email não encontrado.`
  - `429 Too Many Requests`: `Aguarde X segundo(s) antes de solicitar um novo código.`
  - `500 Internal Server Error`: falha no envio via Resend.

#### 2. `POST /usuarios/verify-reset-code`
Verifica se o código fornecido é válido e não expirou.

- **Corpo:** `{ "email": "maria@example.com", "code": "123456" }`
- **Sucesso:** `200 OK` `{ "mensagem": "Código válido." }`
- **Erros:** `400 Bad Request` com mensagem `Código inválido ou expirado.`, ou `500`.

#### 3. `POST /usuarios/reset-password`
Altera a senha do usuário e invalida o código de verificação.

- **Corpo:** `{ "email": "maria@example.com", "code": "123456", "password": "nova-senha-segura" }`
- **Sucesso:** `201 Created` com os dados do usuário atualizado (sem `passwordHash`).
- **Erros:** `400 Bad Request` (validação de senha ou código expirado) ou `500`.

---

### `GET /usuarios/:id` — Consultar perfil
Retorna os dados públicos do perfil do usuário por seu `_id`.

- **Sucesso:** `200 OK` com o documento do usuário (sem `passwordHash`).
- **Erros:**
  - `404 Not Found`: usuário não encontrado.
  - `500 Internal Server Error`: disparado caso o ID enviado não seja um ObjectId válido de 24 hexadecimais (`CastError` não interceptado com 400 nesta rota).

---

### `PATCH /usuarios/:id` — Atualizar perfil
Atualiza campos editáveis do perfil (nome, username, bio ou avatarUrl).

- **Corpo da requisição:** (deve conter ao menos um dos campos abaixo)
  ```json
  {
    "nome": "Maria Silva",
    "username": "maria_dev",
    "bio": "Apaixonada por livros.",
    "avatarUrl": "https://api.dicebear.com/7.x/bottts/svg?seed=maria"
  }
  ```
- **Sucesso:** `200 OK` com o usuário atualizado (sem `passwordHash`).
- **Erros:**
  - `400 Bad Request`: `id inválido.` ou nenhum campo enviado para atualização.
  - `404 Not Found`: usuário não encontrado.
  - `409 Conflict`: `Nome de usuário já cadastrado.` (duplicação de `username`).
  - `500 Internal Server Error`: erro inesperado.

---

## 4. Livros (`/livros`)

### `GET /livros`
Lista todos os livros previamente persistidos no MongoDB, ordenados por `createdAt` decrescente.

- **Sucesso:** `200 OK` `[ { "_id": "...", "idExterno": "...", "titulo": "...", "autor": "...", "capaUrl": "..." } ]`

---

### `GET /livros/busca?q={termo}&maxResults={n}`
Pesquisa livros em tempo real diretamente na API da **Penguin Random House** (requer `PRH_USERNAME` e `PRH_PASSWORD` no `.env`).

- **Query params:**
  - `q` (obrigatório): termo de busca.
  - `maxResults` (opcional): quantidade máxima de resultados (1 a 40, padrão 20).
- **Sucesso:** `200 OK` com array de objetos:
  ```json
  [
    {
      "titulo": "The Great Gatsby",
      "autor": "F. Scott Fitzgerald",
      "capaUrl": "https://...",
      "descricao": "Texto da sinopse...",
      "anoPublicacao": 1925,
      "generos": ["Fiction", "Classics"]
    }
  ]
  ```
- **Erros:**
  - `400 Bad Request`: `Informe um termo para buscar livros.`
  - `502 Bad Gateway`: falha na comunicação ou credenciais inválidas com a Penguin Random House.

---

### `GET /livros/externo/:idExterno` e `GET /livros/:id`
Buscam uma obra respectivamente pelo `idExterno` da fonte externa ou pelo `_id` interno do MongoDB.

- **Sucesso:** `200 OK` com o documento do livro.
- **Erros:** `404 Not Found` se não existir; na rota por `_id`, responde `400 Bad Request` para ID malformado.

---

### `POST /livros` — Upsert de referência de livro
Garante que uma obra externa exista no MongoDB antes de criar favoritos, resenhas ou vínculos com coleções. Se o `idExterno` já existir, atualiza os dados em vez de duplicar.

- **Corpo da requisição:**
  ```json
  {
    "idExterno": "OL12345W",
    "titulo": "Dom Casmurro",
    "autor": "Machado de Assis",
    "capaUrl": "https://covers.openlibrary.org/b/id/123-L.jpg"
  }
  ```
- **Sucesso:** `200 OK` com o documento do livro (incluindo seu `_id` gerado/existente).
- **Erros:** `400 Bad Request` se campos obrigatórios não forem atendidos.

---

## 5. Livros Salvos / Bookmarks (`/salvos`)

Permite salvar obras marcadas pelo usuário de maneira independente de listas ou coleções.

### `GET /salvos/usuario/:usuarioId`
Retorna todos os livros salvos por um usuário, ordenados por data decrescente, com `livroId` populado com os detalhes da obra (`titulo`, `autor`, `capaUrl`, `idExterno`).

- **Sucesso:** `200 OK` com array de documentos `Salvo`.

### `POST /salvos`
Salva um livro para o usuário. A operação é idempotente (não duplica caso o livro já esteja salvo).

- **Corpo:** `{ "usuarioId": "<ObjectId>", "livroId": "<ObjectId>" }`
- **Sucesso:** `201 Created`
- **Erros:** `400 Bad Request` para IDs malformados; `404 Not Found` se o livro não existir.

### `DELETE /salvos/:usuarioId/:livroId`
Remove o bookmark do livro para o usuário informado.

- **Sucesso:** `204 No Content` (sem corpo).
- **Erros:** `404 Not Found` se o bookmark não existir.

---

## 6. Avaliações e Resenhas (`/reviews`)

### `POST /reviews` — Criar avaliação
Cria uma resenha para um livro.

- **Corpo da requisição:**
  ```json
  {
    "usuarioId": "<ObjectId>",
    "livroId": "<ObjectId>",
    "nota": 5,
    "texto": "Livro fascinante, recomendo a todos!"
  }
  ```
- **Regras:** `nota` deve ser inteiro de 0 a 5; `texto` opcional (até 2.000 caracteres).
- **Sucesso:** `201 Created` com a review criada.
- **Erros:** `400 Bad Request` para validações violadas.

---

### `GET /reviews/usuario/:usuarioId`
Lista todas as avaliações escritas por um usuário, populando `livroId` com `titulo`, `autor`, `capaUrl` e `idExterno`.

- **Sucesso:** `200 OK` ordenado por `createdAt` decrescente.

---

### `GET /reviews/livro/:livroId` e `GET /reviews/livro/externo/:idExterno`
Lista todas as avaliações de uma obra específica (por `_id` ou por `idExterno`), populando `usuarioId` com `username` e `avatarUrl`.

- **Sucesso:** `200 OK` ordenado por `createdAt` decrescente.

---

### `PATCH /reviews/:id` — Editar avaliação
Permite ao autor alterar a nota ou o comentário de uma resenha já publicada.

- **Corpo da requisição:**
  ```json
  {
    "usuarioId": "<ObjectId>",
    "nota": 4,
    "texto": "Texto da avaliação corrigido."
  }
  ```
- **Regras:** Requer que o `usuarioId` enviado corresponda ao autor do documento.
- **Sucesso:** `200 OK` com a resenha atualizada.
- **Erros:**
  - `400 Bad Request`: sem campos para atualizar ou nota fora de 0 a 5.
  - `403 Forbidden`: `Você não pode alterar a avaliação de outra pessoa.`
  - `404 Not Found`: resenha não encontrada.

---

### `DELETE /reviews/:id?usuarioId={ObjectId}` — Excluir avaliação
Permite ao autor remover uma resenha.

- **Query params:** `usuarioId` (obrigatório, identifica o solicitante).
- **Sucesso:** `204 No Content`
- **Erros:**
  - `403 Forbidden`: tentativa de remover avaliação pertencente a outro usuário.
  - `404 Not Found`: resenha não encontrada.

---

## 7. Coleções e Listas (`/listas`)

### `POST /listas` — Criar coleção
Cria uma nova coleção de livros.

- **Corpo:**
  ```json
  {
    "usuarioId": "<ObjectId>",
    "nome": "Ficção Científica Favorita",
    "descricao": "Obras que li e recomendo."
  }
  ```
- **Regras:** `nome` obrigatório (1 a 100 caracteres); `descricao` opcional (até 300 caracteres).
- **Sucesso:** `201 Created`

---

### `GET /listas/usuario/:usuarioId`
Lista todas as coleções pertencentes a um determinado usuário.

- **Sucesso:** `200 OK`

---

### `POST /listas/:listaId/livros` — Adicionar livro à coleção
Adiciona uma obra a uma coleção existente com um status de leitura inicial.

- **Corpo:**
  ```json
  {
    "usuarioId": "<ObjectId>",
    "livroId": "<ObjectId>",
    "statusLeitura": "quero_ler"
  }
  ```
- **Status válidos:** `quero_ler`, `lendo`, `lido`, `abandonado` (default: `quero_ler`).
- **Sucesso:** `201 Created`
- **Erros:**
  - `403 Forbidden`: `Esta lista não pertence ao usuário.`
  - `404 Not Found`: lista ou livro não encontrado.
  - `409 Conflict`: `Livro já está nesta lista.`

---

### `GET /listas/livros/usuario/:usuarioId`
Retorna todos os livros vinculados a qualquer coleção do usuário, trazendo os dados populados do livro e da lista.

- **Sucesso:** `200 OK`

---

### `GET /listas/:listaId/livros?status={status}`
Lista os livros de uma coleção específica, com filtro opcional por `status`.

- **Sucesso:** `200 OK`
- **Erros:** `400 Bad Request` caso o status não pertença ao enum.

---

### `PATCH /listas/:listaId/livros/:livroId` — Atualizar status de leitura
Altera o status de leitura de um livro dentro de uma coleção.

- **Corpo:** `{ "usuarioId": "<ObjectId>", "statusLeitura": "lido" }`
- **Sucesso:** `200 OK` com o item atualizado.
- **Erros:** `403 Forbidden`, `404 Not Found` ou `400 Bad Request`.

---

### `DELETE /listas/:listaId/livros/:livroId?usuarioId={ObjectId}` — Remover livro da lista
Remove a obra da coleção especificada.

- **Query param:** `usuarioId` (obrigatório).
- **Sucesso:** `204 No Content`
- **Erros:** `403 Forbidden` ou `404 Not Found`.

---

## 8. Segurança e Limitações Conhecidas

1. **Autenticação e Autorização:**
   - Não há middleware baseado em JWT, tokens de autorização no header (`Authorization: Bearer <token>`) ou cookies de sessão.
   - Os endpoints de alteração e exclusão recebem o `usuarioId` no corpo ou na query string e realizam verificações de posse comparando diretamente o ID fornecido pelo cliente com o documento no banco.
2. **CORS:**
   - A biblioteca `cors()` está habilitada sem restrição de origens no servidor atual (`app.use(cors())`).
3. **Paginação na API:**
   - As rotas de listagem da API Express (`GET /livros`, `GET /reviews/...`, `GET /listas/...`, `GET /salvos/...`) retornam arrays completos sem suporte aos parâmetros `page` e `limit`. A paginação atual do sistema é realizada na camada de apresentação (React) do frontend.
4. **Ausência de Documentação OpenAPI / Swagger UI:**
   - A API não possui especificação OpenAPI em formato YAML/JSON nem endpoint de documentação interativa (Swagger UI) integrado.
5. **Endpoints Faltantes:**
   - Não há rotas para renomear ou deletar uma lista inteira (`PATCH /listas/:id`, `DELETE /listas/:id`).
   - O recurso de seguir usuários (`Segue`) não possui rotas implementadas.
