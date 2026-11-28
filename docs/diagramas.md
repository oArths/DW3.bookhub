# Diagramas do BookHub

Os diagramas abaixo descrevem a arquitetura, o modelo relacional de dados, os fluxos de navegação e as sequências de integração implementadas no sistema.

## 1. Arquitetura e integrações

```mermaid
flowchart LR
  Browser[Pessoa usuária / navegador]
  Frontend[React + Vite :5173]
  API[Express API :3000]
  Mongo[(MongoDB)]
  OpenLibrary[Open Library API]
  DiceBear[DiceBear Avatar API]
  PRH[Penguin Random House API]
  Resend[Resend E-mail API]

  Browser --> Frontend
  Frontend -->|REST JSON: usuários, perfil, salvos, listas, reviews| API
  Frontend -->|HTTPS: catálogo, busca e detalhes| OpenLibrary
  Frontend -->|HTTPS: avatares Bottts SVG| DiceBear
  API --> Mongo
  API -->|GET /livros/busca| PRH
  API -->|Envio de código por e-mail| Resend
```

> **Nota:** Livros visualizados no catálogo vêm da Open Library. Quando a pessoa usuária salva, adiciona a uma coleção ou avalia uma obra, o frontend primeiro faz upsert do livro em `POST /livros` para gerar ou obter o `_id` do MongoDB antes de criar os registros dependentes.

---

## 2. Modelo de dados (ER)

```mermaid
erDiagram
  USUARIO {
    ObjectId _id
    string nome
    string username UK
    string email UK
    string passwordHash
    string bio
    string avatarUrl
    string resetPasswordCode
    string resetPasswordToken
    date resetPasswordExpires
    date resetPasswordSentAt
    date createdAt
    date updatedAt
  }
  LIVRO {
    ObjectId _id
    string idExterno UK
    string titulo
    string autor
    string capaUrl
    date createdAt
    date updatedAt
  }
  LISTA {
    ObjectId _id
    ObjectId usuarioId FK
    string nome
    string descricao
    date createdAt
    date updatedAt
  }
  SALVO {
    ObjectId _id
    ObjectId usuarioId FK
    ObjectId livroId FK
    date createdAt
    date updatedAt
  }
  LISTA_LIVRO {
    ObjectId _id
    ObjectId listaId FK
    ObjectId usuarioId FK
    ObjectId livroId FK
    string statusLeitura
    date adicionadoEm
    date createdAt
    date updatedAt
  }
  REVIEW {
    ObjectId _id
    ObjectId usuarioId FK
    ObjectId livroId FK
    number nota
    string texto
    date createdAt
    date updatedAt
  }
  SEGUE {
    ObjectId _id
    ObjectId seguidorId FK
    ObjectId seguidoId FK
    date createdAt
    date updatedAt
  }

  USUARIO ||--o{ LISTA : possui
  LISTA ||--o{ LISTA_LIVRO : contem
  LIVRO ||--o{ LISTA_LIVRO : aparece_em
  USUARIO ||--o{ LISTA_LIVRO : dono
  USUARIO ||--o{ REVIEW : escreve
  LIVRO ||--o{ REVIEW : recebe
  USUARIO ||--o{ SALVO : salva
  LIVRO ||--o{ SALVO : marcado_em
  USUARIO ||--o{ SEGUE : seguidor
  USUARIO ||--o{ SEGUE : seguido
```

### Regras estruturais dos relacionamentos:
- **`LISTA_LIVRO`**: Possui índice único composto `{ listaId: 1, livroId: 1 }`, impedindo que o mesmo livro seja duplicado na mesma coleção.
- **`SALVO`**: Possui índice único composto `{ usuarioId: 1, livroId: 1 }`, garantindo idempotência ao salvar livros.
- **`SEGUE`**: Possui índice único composto `{ seguidorId: 1, seguidoId: 1 }` (modelo estruturado no schema, sem rotas na API nesta versão).
- **`ref` do Mongoose**: Permite consultas com `populate()`; integridade referencial estrita não é imposta automaticamente pelo MongoDB em exclusões.

---

## 3. Mapa de navegação e rotas do Frontend

```mermaid
flowchart TD
  subgraph Publicas [Rotas Públicas]
    R_Home["/ ou /catalogo (Catálogo principal)"]
    R_Livro["/livros/:id (Detalhes da obra)"]
    R_Login["/login (Entrar na conta)"]
    R_Cad["/cadastro (Criar conta)"]
    R_Recup["/recuperar-senha (Solicitar código)"]
    R_Conf["/confirmar-codigo (Inserir código)"]
    R_Nova["/nova-senha (Cadastrar nova senha)"]
  end

  subgraph Protegidas [Rotas Protegidas - ProtectedRoute]
    R_Perfil["/home (Meu Perfil e Painel Geral)"]
    R_Colecao["/colecao (Minha Estante e Coleções)"]
    R_Salvos["/livros-salvos (Livros Salvos)"]
  end

  R_Home -->|Visualizar detalhes| R_Livro
  R_Home -->|Acessar conta| R_Login
  R_Login -->|Sem cadastro| R_Cad
  R_Login -->|Esqueci senha| R_Recup
  R_Recup -->|Código enviado| R_Conf
  R_Conf -->|Código validado| R_Nova
  R_Nova -->|Senha alterada| R_Login

  R_Login -->|Login bem-sucedido| R_Perfil
  R_Perfil -->|Navegar para Coleções| R_Colecao
  R_Perfil -->|Navegar para Salvos| R_Salvos
  R_Livro -->|Adicionar à estante / Salvar| R_Colecao
```

---

## 4. Fluxo de recuperação de senha

```mermaid
sequenceDiagram
  actor Pessoa
  participant UI as Frontend React
  participant API as Express /usuarios
  participant DB as MongoDB
  participant Mail as Resend

  Pessoa->>UI: Informa e-mail em /recuperar-senha
  UI->>API: POST /usuarios/forgot-password
  API->>DB: Busca usuário e verifica cooldown (60s)
  API->>DB: Salva código de 6 dígitos e validade (1 hora)
  API->>Mail: Envia e-mail com código
  Mail-->>Pessoa: Recebe e-mail com código
  Pessoa->>UI: Informa código em /confirmar-codigo
  UI->>API: POST /usuarios/verify-reset-code
  API->>DB: Confere código e expiração
  API-->>UI: 200 OK ("Código válido.")
  Pessoa->>UI: Define nova senha em /nova-senha
  UI->>API: POST /usuarios/reset-password
  API->>DB: Salva novo hash bcrypt e limpa código/expiração
  API-->>UI: 201 Created (usuário sem passwordHash)
  UI->>Pessoa: Redireciona para /login
```

---

## 5. Fluxo de persistência a partir do catálogo

```mermaid
sequenceDiagram
  actor Pessoa
  participant UI as Frontend React
  participant OL as Open Library
  participant API as Express API :3000
  participant DB as MongoDB

  Pessoa->>UI: Abre catálogo / busca livro
  UI->>OL: Consulta obras (HTTPS)
  OL-->>UI: Retorna dados da obra (idExterno, titulo, autor, capa)
  
  alt Pessoa clica em "Salvar" (Bookmark)
    UI->>API: POST /livros (Upsert da obra com idExterno)
    API->>DB: Cria ou atualiza Livro no MongoDB
    API-->>UI: Retorna objeto Livro com _id
    UI->>API: POST /salvos (usuarioId, livroId)
    API->>DB: Grava documento na coleção salvos
    API-->>UI: 201 Created
  else Pessoa clica em "Adicionar à estante"
    UI->>API: POST /livros (Upsert da obra)
    API-->>UI: Retorna Livro com _id
    UI->>API: POST /listas/:listaId/livros (usuarioId, livroId, statusLeitura)
    API->>DB: Grava documento na coleção listalivros
    API-->>UI: 201 Created
  else Pessoa envia avaliação (Review)
    UI->>API: POST /livros (Upsert da obra)
    API-->>UI: Retorna Livro com _id
    UI->>API: POST /reviews (usuarioId, livroId, nota, texto)
    API->>DB: Grava documento na coleção reviews
    API-->>UI: 201 Created
  end
```

---

## 6. Fluxo de carregamento do perfil (`/home`)

```mermaid
sequenceDiagram
  actor Pessoa
  participant UI as Frontend (/home)
  participant API as Express API :3000
  participant DB as MongoDB

  Pessoa->>UI: Acessa /home (autenticado)
  par Carregar coleções
    UI->>API: GET /listas/usuario/:usuarioId
    API->>DB: Busca listas ordenadas por createdAt desc
    API-->>UI: Retorna Lista[]
  and Carregar livros salvos
    UI->>API: GET /salvos/usuario/:usuarioId
    API->>DB: Busca salvos com populate('livroId')
    API-->>UI: Retorna Salvo[]
  and Carregar resenhas do usuário
    UI->>API: GET /reviews/usuario/:usuarioId
    API->>DB: Busca reviews com populate('livroId')
    API-->>UI: Retorna Review[]
  end
  UI-->>Pessoa: Renderiza painel com informações, paginação de salvos (3/pág), coleções (6/pág) e resenhas (5/pág)
```
