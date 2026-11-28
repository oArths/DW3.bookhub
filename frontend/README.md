# BookHub Frontend

Frontend React com Vite. O catálogo usa a Open Library diretamente; chamadas à API BookHub usam o endereço `http://localhost:3000` definido em `src/services/api.ts`.

## Requisitos

- Node.js 20.19+ ou 22.12+ e npm.
- Backend disponível em `http://localhost:3000` para os fluxos que usam a API.

## Instalação e scripts

Na pasta `frontend`:

```bash
npm ci
npm run dev
```

O Vite normalmente disponibiliza o site em `http://localhost:5173`.

Para testar a compilação de produção e visualização:

```bash
npm run build
npm run preview
npm run lint
```

O proxy `/api` configurado em `vite.config.js` não é usado pelo cliente Axios atual, cuja URL base é `http://localhost:3000`.

## Organização

```text
src/                    Aplicação React
src/components/         Componentes reutilizáveis (cabeçalho, rodapé, cards, modais, formulários)
src/pages/              Telas da aplicação (Catálogo, Detalhes, Coleção, Salvos, Home/Perfil, Auth)
src/services/           Serviços de comunicação (BookHub API e Open Library API)
src/store/              Estado persistido e gerenciamento de sessão (Zustand)
src/utils/              Utilitários de validação e notificações (Toast)
public/bookhub/         Páginas e recursos estáticos
vite.config.js          Configuração do Vite
```

Para os passos de uso, consulte o [Manual de utilização](../docs/manual-usuario.md). Para o contrato dos endpoints, consulte a [Especificação da API](../docs/api.md).
