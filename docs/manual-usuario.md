# Manual de utilização do BookHub

## 1. Requisitos e inicialização

- Node.js 20.19+ ou 22.12+ e npm.
- MongoDB acessível pela URI `MONGO_URI`.
- Credenciais de e-mail Resend para testar recuperação de senha.
- Credenciais Penguin Random House são necessárias somente para o endpoint de busca do backend. O catálogo do frontend usa a Open Library.

Na raiz do repositório, instale e inicie o backend:

```bash
cd backend
npm ci
```

Crie `backend/.env` com as configurações fornecidas para o ambiente:

```dotenv
MONGO_URI=<uri-do-mongodb>
PORT=3000
RESEND_API_KEY=<chave-resend>
RESEND_FROM_EMAIL=<remetente-verificado-no-resend>
PRH_USERNAME=<usuario-prh>
PRH_PASSWORD=<senha-prh>
```

`PORT` é opcional (padrão `3000`); `RESEND_FROM_EMAIL` é opcional e, quando omitida, o código usa `BookHub <onboarding@resend.dev>`. `PRH_USERNAME` e `PRH_PASSWORD` são necessários apenas para `GET /livros/busca`. Nunca publique valores reais do `.env`.

Inicie o servidor:

```bash
npm start
```

Em outro terminal, instale e inicie o frontend:

```bash
cd frontend
npm ci
npm run dev
```

Abra o endereço mostrado pelo Vite (normalmente `http://localhost:5173`). A API Express usa `http://localhost:3000`. Para gerar o pacote de produção, execute `npm run build`.

## 2. Navegação e uso

### Catálogo e busca

1. Abra `/` ou `/catalogo`.
2. Pesquise pelo título, autor ou assunto e selecione os filtros/ordenação disponíveis na tela.
3. Abra um resultado para ver seus detalhes em `/livros/:id`.
4. Em cada card de livro do catálogo, o ícone de marcador permite salvar ou remover a obra dos seus salvos com um clique (requer login).

Os resultados e os detalhes visuais vêm da Open Library diretamente pelo frontend. Ao realizar ações de persistência (salvar, colecionar ou avaliar), o frontend sincroniza automaticamente a obra no banco de dados MongoDB através de `POST /livros`. A busca do backend em `GET /livros/busca` é uma integração separada com a Penguin Random House.

### Criar conta e entrar

1. Em `/cadastro`, informe username, e-mail e senha e confirme o cadastro.
2. O username deve ter de 3 a 30 caracteres e não pode conter espaços. A senha deve ter de 8 a 72 caracteres. Opcionalmente, preencha nome e biografia.
3. Em `/login`, use o e-mail e a senha cadastrados. Ao autenticar com sucesso, você será redirecionado para `/home` (Perfil).

O backend compara hashes de senha com bcryptjs e não devolve `passwordHash`. A interface mantém o usuário no armazenamento persistente do navegador (`localStorage`) e grava o `_id` do usuário num campo chamado `token`. Esse valor é apenas um identificador, não uma credencial de sessão assinada. **Isso não equivale a uma sessão de servidor:** atualmente o backend não emite nem valida JWT ou tokens de sessão.

### Perfil e gerenciamento de conta (`/home`)

A tela `/home` é a central do usuário autenticado (acessível pelo avatar no cabeçalho ou após o login):

- **Informações pessoais**:
  - Exibe e permite editar o **Nome completo** e o **Nome de usuário** (`PATCH /usuarios/:id`).
  - **Avatar**: Clique em "Escolher avatar" para abrir o seletor integrado do DiceBear (estilo Bottts), gerando avatares visuais únicos com salvamento direto no perfil.
  - Exibe o e-mail cadastrado e atalho para alteração de senha.
- **Livros salvos**: Lista os livros marcados pelo usuário, paginados de 3 em 3. Inclui atalho para a tela completa `/livros-salvos`.
- **Coleções de livros**: Exibe as coleções criadas pelo usuário, paginadas de 6 em 6, com contador de obras e capa dinâmica. O botão `+ Nova coleção` permite criar novas listas com nome e descrição (`POST /listas`).
- **Resenhas de livros**: Lista todas as avaliações feitas pelo usuário, paginadas de 5 em 5. Cada resenha exibe a nota em estrelas, data e comentário, com botões para **Editar** nota/comentário (`PATCH /reviews/:id`) e **Remover** (`DELETE /reviews/:id`).
- **Sair**: Encerra a sessão local no navegador e redireciona para `/login`.

### Recuperar senha

1. Na tela de login, escolha “Esqueceu a senha?”.
2. Informe o e-mail cadastrado; o código de seis dígitos é gerado pelo backend e enviado pelo Resend.
3. Digite o código recebido na tela `/confirmar-codigo`.
4. Defina uma nova senha na tela `/nova-senha`.

O código expira em 1 hora no banco de dados e há um intervalo mínimo (*cooldown*) de 1 minuto entre solicitações para o mesmo e-mail. *(Nota: no corpo visual do e-mail HTML enviado pelo serviço é exibido o texto descritivo de expiração em 10 minutos, mas o servidor aceita o código por até 1 hora).*

### Livros salvos (`/livros-salvos`)

- O ícone de marcador presente no catálogo, nos detalhes do livro e no perfil salva ou remove o livro dos seus bookmarks.
- O vínculo fica gravado no MongoDB na coleção `salvos`, associado ao seu usuário.
- A tela `/livros-salvos` (rota protegida) lista todos os livros salvos com busca em tempo real, ordenação (por título, autor ou data de adição) e botão de lixeira em cada card para remoção rápida (`DELETE /salvos/:usuarioId/:livroId`).
- Remover um livro dos salvos não o remove das suas coleções.

### Minha estante e coleções (`/colecao`)

- A tela `/colecao` (rota protegida) gerencia suas coleções e status de leitura.
- No topo da página, um seletor dropdown permite alternar entre suas diferentes coleções cadastradas.
- O botão `+ Nova coleção` permite criar uma nova lista com nome e descrição a qualquer momento.
- Para cada coleção, é possível filtrar por status (`Todos`, `Quero ler`, `Lendo`, `Lido`), pesquisar por título/autor e ordenar.
- Cada livro na coleção possui botão de remoção (lixeira), que o desvincula da lista selecionada (`DELETE /listas/:listaId/livros/:livroId`).
- Um mesmo livro pode estar em coleções distintas, mas não pode ser duplicado dentro da mesma coleção.

### Detalhes e avaliações (`/livros/:id`)

Na página de detalhes de uma obra:
- **Salvar**: O botão com ícone de marcador alterna o status de salvo do livro no MongoDB.
- **Adicionar à estante**: Abre um modal que permite selecionar em qual das suas coleções incluir o livro e qual o status inicial de leitura (`Quero ler`, `Lendo` ou `Lido`).
- **Formulário de avaliação**: Permite selecionar de 1 a 5 estrelas e escrever um comentário opcional (até 1.000 caracteres no formulário; até 2.000 na API). Ao enviar, a avaliação é salva no MongoDB (`POST /reviews`).
- **Resenhas da comunidade**: Exibidas logo abaixo dos detalhes, paginadas de 5 em 5. Mostram o avatar e nome do autor, nota em estrelas, data e comentário.
- **Edição e exclusão de resenhas**: Se o usuário logado for o autor de uma resenha exibida, ele pode clicar em **Editar** para alterar nota/comentário ou em **Remover** para excluí-la.

## 3. Ajuda e limitações

- **Conexão**: Se a API não responder, confirme que o backend iniciou e conectou ao MongoDB; verifique a URI `MONGO_URI` e a porta `PORT`.
- **E-mails**: Se a recuperação não enviar e-mail, confira a chave `RESEND_API_KEY` e o remetente configurado em `RESEND_FROM_EMAIL`.
- **Busca Penguin Random House**: Se a busca do backend falhar (`GET /livros/busca`), confira as credenciais `PRH_USERNAME` e `PRH_PASSWORD`. Lembre-se de que o catálogo do frontend busca diretamente na Open Library.
- **Autenticação**: Rotas que alteram recursos recebem `usuarioId` do cliente, mas não há autenticação/autorização baseada em token JWT validado criptograficamente pelo servidor. O sistema não deve ser exposto publicamente em produção sem implementação de autenticação robusta.
- **Seguidores**: O modelo de dados `Segue` existe no banco, mas não possui endpoints de API nem interface implementada nesta versão.
