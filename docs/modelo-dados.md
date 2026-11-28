# Modelo de dados

## 1. Banco e convenções

O backend utiliza **MongoDB** gerenciado através da biblioteca **Mongoose**. Não há esquema relacional SQL, migrações tabulares ou procedimentos armazenados. Cada modelo Mongoose cria e gerencia uma coleção MongoDB com o nome pluralizado em minúsculas (ex: `Usuario` → `usuarios`).

- **Identificador primário:** Todos os documentos geram automaticamente o campo `_id` do tipo `ObjectId` (24 caracteres hexadecimais).
- **Timestamps:** Todos os esquemas declaram `{ timestamps: true }`, criando e mantendo automaticamente `createdAt` e `updatedAt`.
- **Validação de entrada:** As regras declaradas no Mongoose são complementadas e validadas antecipadamente na camada HTTP pelo **Zod** (`backend/schemas/index.js`).
- **Sanitização NoSQL:** Um middleware global (`backend/middleware/sanitizarEntradas.js`) percorre `req.body` recursivamente e remove quaisquer chaves que contenham `$` ou `.`, prevenindo injeções de operadores NoSQL do MongoDB.

---

## 2. Dicionário de dados das coleções

### 2.1. `usuarios` — Modelo `Usuario`

Armazena as contas cadastradas na plataforma e os dados de perfil e recuperação de acesso.

| Campo                  | Tipo Mongoose | Validação / Default                         | Descrição                                           |
| ---------------------- | ------------- | ------------------------------------------- | --------------------------------------------------- |
| `_id`                  | `ObjectId`    | Automático                                  | Identificador único do documento                    |
| `nome`                 | `String`      | Default `""`, max 80                        | Nome de exibição público do usuário                 |
| `username`             | `String`      | Obrigatório, único, 3–30 chars, sem espaços | Handle único para identificação no sistema          |
| `email`                | `String`      | Obrigatório, único, formato de e-mail       | E-mail para login e recebimento de códigos          |
| `passwordHash`         | `String`      | Obrigatório                                 | Hash gerado com `bcryptjs` (salt 10)                |
| `bio`                  | `String`      | Default `""`, max 300                       | Biografia/apresentação do usuário                   |
| `avatarUrl`            | `String`      | Default `""`                                | URL da imagem do avatar (gerada via DiceBear)       |
| `resetPasswordCode`    | `String`      | Default `""`                                | Código numérico temporário (6 dígitos)              |
| `resetPasswordToken`   | `String`      | Default `""`                                | Campo legado, não utilizado pelo fluxo atual        |
| `resetPasswordExpires` | `Date`        | Default `""` *(string no schema)*           | Timestamp de expiração do código de reset           |
| `resetPasswordSentAt`  | `Date`        | Default `null`                              | Timestamp do último envio (cooldown de 60s)         |
| `createdAt`            | `Date`        | Automático                                  | Data de criação da conta                            |
| `updatedAt`            | `Date`        | Automático                                  | Data da última alteração no perfil                  |

- **Índices declarados:**
  - `{ username: 1 }` (`unique: true`)
  - `{ email: 1 }` (`unique: true`)

---

### 2.2. `livros` — Modelo `Livro`

Armazena a referência das obras externas salvas, colecionadas ou avaliadas no sistema.

| Campo       | Tipo Mongoose | Validação / Default                       | Descrição                                        |
| ----------- | ------------- | ----------------------------------------- | ------------------------------------------------ |
| `_id`       | `ObjectId`    | Automático                                | Identificador interno no BookHub                 |
| `idExterno` | `String`      | Obrigatório, único, `trim`, max 120       | ID da obra na fonte externa (Open Library / PRH) |
| `titulo`    | `String`      | Obrigatório, `trim`, max 300              | Título da obra                                   |
| `autor`     | `String`      | Default `""`, `trim`, max 200             | Nome do autor / autora                           |
| `capaUrl`   | `String`      | Default `""`, max 500                     | URL para renderização da capa                    |
| `createdAt` | `Date`        | Automático                                | Data da primeira sincronização                   |
| `updatedAt` | `Date`        | Automático                                | Data da última atualização                       |

- **Índices declarados:**
  - `{ idExterno: 1 }` (`unique: true`)
- **Operação de escrita:** A rota `POST /livros` realiza *upsert* atômico (`findOneAndUpdate` com `{ upsert: true }`), evitando duplicação do mesmo livro externo.

---

### 2.3. `listas` — Modelo `Lista`

Representa uma coleção de livros criada por um usuário (ex: "Clássicos", "Quero Comprar").

| Campo       | Tipo Mongoose | Validação / Default          | Descrição                       |
| ----------- | ------------- | ---------------------------- | ------------------------------- |
| `_id`       | `ObjectId`    | Automático                   | Identificador único da lista    |
| `usuarioId` | `ObjectId`    | Obrigatório, `ref: 'Usuario'`| Usuário proprietário da coleção |
| `nome`      | `String`      | Obrigatório, max 100         | Nome da coleção                 |
| `descricao` | `String`      | Default `""`, max 300        | Descrição opcional da coleção   |
| `createdAt` | `Date`        | Automático                   | Data de criação da lista        |
| `updatedAt` | `Date`        | Automático                   | Data de atualização da lista    |

- **Observação de modelagem:** A lista em si não armazena array de referências. O relacionamento N:N entre listas e livros é normalizado na coleção `listalivros`.

---

### 2.4. `listalivros` — Modelo `ListaLivro`

Tabela associativa entre `Lista` e `Livro`, contendo os metadados de leitura da obra dentro daquela coleção.

| Campo           | Tipo Mongoose | Validação / Default                             | Descrição                                      |
| --------------- | ------------- | ----------------------------------------------- | ---------------------------------------------- |
| `_id`           | `ObjectId`    | Automático                                      | Identificador do vínculo                       |
| `listaId`       | `ObjectId`    | Obrigatório, `ref: 'Lista'`                     | Referência à coleção                           |
| `usuarioId`     | `ObjectId`    | Obrigatório, `ref: 'Usuario'`                   | Proprietário da lista (desnormalizado p/ busca)|
| `livroId`       | `ObjectId`    | Obrigatório, `ref: 'Livro'`                     | Referência à obra                              |
| `statusLeitura` | `String`      | Enum: `quero_ler`, `lendo`, `lido`, `abandonado`| Status atual da leitura (default `quero_ler`)  |
| `adicionadoEm`  | `Date`        | Default `Date.now`, obrigatório                 | Data de adição do livro à coleção              |
| `createdAt`     | `Date`        | Automático                                      | Data de criação                                |
| `updatedAt`     | `Date`        | Automático                                      | Data de alteração do status                    |

- **Índices declarados:**
  - `{ listaId: 1, livroId: 1 }` (`unique: true`) — Impede a inserção repetida do mesmo livro na mesma lista.
  - `{ usuarioId: 1, statusLeitura: 1 }` — Acelera consultas de livros por status do usuário.

---

### 2.5. `salvos` — Modelo `Salvo`

Representa os marcadores (*bookmarks*) de livros salvos pelo usuário, independentes das coleções.

| Campo       | Tipo Mongoose | Validação / Default           | Descrição                 |
| ----------- | ------------- | ----------------------------- | ------------------------- |
| `_id`       | `ObjectId`    | Automático                    | Identificador do bookmark |
| `usuarioId` | `ObjectId`    | Obrigatório, `ref: 'Usuario'` | Usuário que favoritou     |
| `livroId`   | `ObjectId`    | Obrigatório, `ref: 'Livro'`   | Livro marcado             |
| `createdAt` | `Date`        | Automático                    | Data em que foi salvo     |
| `updatedAt` | `Date`        | Automático                    | Data de atualização       |

- **Índices declarados:**
  - `{ usuarioId: 1, livroId: 1 }` (`unique: true`) — Garante idempotência da ação de salvar.

---

### 2.6. `reviews` — Modelo `Review`

Armazena as avaliações com notas e resenhas críticas deixadas pelos usuários sobre as obras.

| Campo       | Tipo Mongoose | Validação / Default            | Descrição                       |
| ----------- | ------------- | ------------------------------ | ------------------------------- |
| `_id`       | `ObjectId`    | Automático                     | Identificador da avaliação      |
| `usuarioId` | `ObjectId`    | Obrigatório, `ref: 'Usuario'`  | Usuário autor da resenha        |
| `livroId`   | `ObjectId`    | Obrigatório, `ref: 'Livro'`    | Livro avaliado                  |
| `nota`      | `Number`      | Obrigatório, inteiro de 0 a 5  | Nota de avaliação em estrelas   |
| `texto`     | `String`      | Default `""`, max 2000         | Comentário/crítica escrita      |
| `createdAt` | `Date`        | Automático                     | Data da publicação              |
| `updatedAt` | `Date`        | Automático                     | Data de edição da resenha       |

- **Índices declarados:**
  - `{ usuarioId: 1, livroId: 1 }` — Agiliza a busca de avaliações de um usuário específico para um livro.
  - `{ livroId: 1, createdAt: -1 }` — Otimiza a listagem ordenada de resenhas na página da obra.

---

### 2.7. `segues` — Modelo `Segue`

Registra as relações de acompanhamento entre usuários (rede social de leitores).

| Campo        | Tipo Mongoose | Validação / Default           | Descrição                       |
| ------------ | ------------- | ----------------------------- | ------------------------------- |
| `_id`        | `ObjectId`    | Automático                    | Identificador do relacionamento |
| `seguidorId` | `ObjectId`    | Obrigatório, `ref: 'Usuario'` | Usuário que segue               |
| `seguidoId`  | `ObjectId`    | Obrigatório, `ref: 'Usuario'` | Usuário que está sendo seguido  |
| `createdAt`  | `Date`        | Automático                    | Data de início do vínculo       |
| `updatedAt`  | `Date`        | Automático                    | Data de atualização             |

- **Índices declarados:**
  - `{ seguidorId: 1, seguidoId: 1 }` (`unique: true`) — Impede duplicação de relação de seguidor.
- **Estado atual:** Modelo estruturado no banco, aguardando implementação de rotas e interface.

---

## 3. Relacionamentos e Integridade Referencial

```text
Usuario 1 --- N Lista (via Lista.usuarioId)
Lista   1 --- N ListaLivro (via ListaLivro.listaId)
Livro   1 --- N ListaLivro (via ListaLivro.livroId)
Usuario 1 --- N Salvo (via Salvo.usuarioId)
Livro   1 --- N Salvo (via Salvo.livroId)
Usuario 1 --- N Review (via Review.usuarioId)
Livro   1 --- N Review (via Review.livroId)
Usuario 1 --- N Segue (seguidorId / seguidoId)
```

- **Mongoose `ref`:** O mecanismo `ref` dá suporte aos métodos `.populate()` utilizados pelas rotas da API (por exemplo, trazendo título, autor e capaUrl nas listagens de salvos e reviews).
- **Integridade Referencial:** O MongoDB não aplica restrições de chave estrangeira com integridade referencial estrita (sem *foreign keys* nativas ou *cascade delete*). Se um `Usuario` ou `Livro` fosse removido diretamente no banco, os documentos dependentes em `listalivros`, `salvos` e `reviews` se tornariam órfãos.

---

## 4. Dívidas Técnicas e Limitações Conhecidas

1. **Default do campo `resetPasswordExpires`:** No arquivo `backend/models/Usuario.js`, o campo foi tipado como `Date`, mas com default declarado como string vazia `default: ''` em vez de `null`.
2. **Campo `resetPasswordToken` legado:** Permanece no schema `Usuario` com default `""`, porém não é utilizado nem preenchido pelo fluxo de recuperação de senha por código numérico de 6 dígitos.
3. **Escopo reduzido do modelo `Livro`:** O modelo armazena somente `idExterno`, `titulo`, `autor` e `capaUrl`. Informações suplementares como sinopse, editora, quantidade de páginas, ano e gêneros não são salvas no MongoDB pelo backend.
4. **Ausência de TTL Index:** Os códigos de recuperação em `Usuario` não utilizam índices TTL (*Time To Live*) nativos do MongoDB; a validação de expiração é feita programaticamente na rota Express comparando datas (`$gt: new Date()`).
