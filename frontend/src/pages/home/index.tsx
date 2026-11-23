import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import AvatarPicker from "../../components/AvatarPicker";
import BookCard from "../../components/BookCard";
import CollectionForm from "../../components/CollectionForm";
import Pagination from "../../components/Pagination";
import ReviewCard from "../../components/ReviewCard";
import { useSession } from "../../store/session";
import { useSavedBooks } from "../../hooks/useSavedBooks";
import { updateUser, type ApiError, type UserInputUpdate } from "../../services/userario";
import {
  getSavedBooks,
  getUserListItems,
  getUserLists,
  getUserReviews,
  listaIdOf,
  type ItemListaLivro,
  type Lista,
  type Review,
  type Salvo,
} from "../../services/livros";
import { toastWarn } from "../../utils/toast";
import { avatarUrlSchema, nomeSchema, usernameSchema } from "../../utils/validacoes";
import { validarComErro, validarComToast } from "../../utils/validarComToast";
import { UserDeafult } from "../../assets";

type NavKey = "informacoes" | "minha-estante" | "livros-salvos" | "colecoes" | "resenhas";

const NAV_ITEMS: { key: NavKey; label: string; target: string }[] = [
  { key: "informacoes", label: "Informações pessoais", target: "informacoes" },
  { key: "minha-estante", label: "Minha estante", target: "livros-salvos" },
  { key: "livros-salvos", label: "Livros salvos", target: "livros-salvos" },
  { key: "colecoes", label: "Coleções de livros", target: "colecoes" },
  { key: "resenhas", label: "Resenhas de livros", target: "resenhas" },
];

const SAVED_PAGE_SIZE = 3;
const COLLECTIONS_PAGE_SIZE = 6;
const REVIEWS_PAGE_SIZE = 5;

function NavIcon({ id }: { id: NavKey }) {
  const conteudo = {
    informacoes: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" />
      </>
    ),
    "minha-estante": (
      <>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M9 4v16" />
      </>
    ),
    "livros-salvos": <path d="M6 4h12v16l-6-4-6 4z" />,
    colecoes: (
      <>
        <path d="M12 3 3 8l9 5 9-5z" />
        <path d="M3 13l9 5 9-5" />
      </>
    ),
    resenhas: <path d="M21 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z" />,
  }[id];

  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {conteudo}
    </svg>
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
      {children}
    </p>
  );
}

function SectionSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2" aria-hidden="true">
      {Array.from({ length: 2 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
          <div className="h-20 w-14 animate-pulse rounded bg-slate-100" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-3/4 animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface EditableRowProps {
  label: string;
  value: string;
  editing: boolean;
  draft: string;
  saving: boolean;
  error: string;
  placeholder?: string;
  onEdit: () => void;
  onCancel: () => void;
  onChange: (value: string) => void;
  onSave: () => void;
}

function EditableRow({
  label,
  value,
  editing,
  draft,
  saving,
  error,
  placeholder,
  onEdit,
  onCancel,
  onChange,
  onSave,
}: EditableRowProps) {
  return (
    <div className="py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
          {editing ? (
            <input
              value={draft}
              onChange={(event) => onChange(event.target.value)}
              placeholder={placeholder}
              disabled={saving}
              autoFocus
              className="mt-1 w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-violet-300 disabled:opacity-60"
            />
          ) : (
            <p className="mt-1 truncate text-sm font-medium text-slate-800">{value || "Não informado"}</p>
          )}
          {error && (
            <p className="mt-1 text-[10px] text-red-600" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-4">
          {editing ? (
            <>
              <button
                type="button"
                onClick={onSave}
                disabled={saving}
                className="rounded-lg bg-violet-700 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
              >
                {saving ? "Salvando..." : "Salvar"}
              </button>
              <button
                type="button"
                onClick={onCancel}
                disabled={saving}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onEdit}
              className="rounded-lg border border-violet-300 px-3 py-1.5 text-[10px] font-semibold text-violet-700 hover:bg-violet-50"
            >
              Editar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface StaticRowProps {
  label: string;
  value: string;
  onAction: () => void;
}

function StaticRow({ label, value, onAction }: StaticRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="mt-1 truncate text-sm font-medium text-slate-800">{value}</p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="shrink-0 rounded-lg border border-violet-300 px-3 py-1.5 text-[10px] font-semibold text-violet-700 hover:bg-violet-50"
      >
        Editar
      </button>
    </div>
  );
}

export default function Home() {
  const user = useSession((state) => state.user);
  const setUser = useSession((state) => state.setUser);
  const logout = useSession((state) => state.logout);
  const navigate = useNavigate();

  const [activeNav, setActiveNav] = useState<NavKey>("informacoes");

  const [listas, setListas] = useState<Lista[]>([]);
  const [livrosSalvos, setLivrosSalvos] = useState<Salvo[]>([]);
  const [itensListas, setItensListas] = useState<ItemListaLivro[]>([]);
  const [resenhas, setResenhas] = useState<Review[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [savedPage, setSavedPage] = useState(1);
  const [collectionsPage, setCollectionsPage] = useState(1);
  const [reviewsPage, setReviewsPage] = useState(1);
  const { isSaved, toggleSaved } = useSavedBooks();

  const [editingField, setEditingField] = useState<"nome" | "username" | null>(null);
  const [draft, setDraft] = useState("");
  const [savingField, setSavingField] = useState(false);
  const [fieldError, setFieldError] = useState("");

  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);

  const [novaColecaoAberta, setNovaColecaoAberta] = useState(false);

  const userId = user?._id;

  useEffect(() => {
    if (!userId) return;

    let active = true;

    (async () => {
      setDataLoading(true);
      setDataError("");

      try {
        const [listasData, salvosData, itensData, resenhasData] = await Promise.all([
          getUserLists(userId),
          getSavedBooks(userId),
          getUserListItems(userId),
          getUserReviews(userId),
        ]);

        if (!active) return;
        setListas(listasData);
        setLivrosSalvos(salvosData);
        setItensListas(itensData);
        setResenhas(resenhasData);
      } catch {
        if (!active) return;
        setDataError("Não foi possível carregar suas informações de leitura.");
      } finally {
        if (active) setDataLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [userId, reloadKey]);

  // Capa e contagem de cada coleção vêm dos itens de `listalivros`.
  const itensPorLista = useMemo(() => {
    const mapa = new Map<string, ItemListaLivro[]>();
    for (const item of itensListas) {
      const id = listaIdOf(item);
      const atual = mapa.get(id) ?? [];
      atual.push(item);
      mapa.set(id, atual);
    }
    return mapa;
  }, [itensListas]);

  // Paginação local: os dados já vieram inteiros do servidor.
  const savedPageCount = Math.max(1, Math.ceil(livrosSalvos.length / SAVED_PAGE_SIZE));
  const savedCurrentPage = Math.min(savedPage, savedPageCount);
  const savedVisible = livrosSalvos.slice(
    (savedCurrentPage - 1) * SAVED_PAGE_SIZE,
    savedCurrentPage * SAVED_PAGE_SIZE,
  );

  const collectionsPageCount = Math.max(1, Math.ceil(listas.length / COLLECTIONS_PAGE_SIZE));
  const collectionsCurrentPage = Math.min(collectionsPage, collectionsPageCount);
  const collectionsVisible = listas.slice(
    (collectionsCurrentPage - 1) * COLLECTIONS_PAGE_SIZE,
    collectionsCurrentPage * COLLECTIONS_PAGE_SIZE,
  );

  const reviewsPageCount = Math.max(1, Math.ceil(resenhas.length / REVIEWS_PAGE_SIZE));
  const reviewsCurrentPage = Math.min(reviewsPage, reviewsPageCount);
  const reviewsVisible = resenhas.slice(
    (reviewsCurrentPage - 1) * REVIEWS_PAGE_SIZE,
    reviewsCurrentPage * REVIEWS_PAGE_SIZE,
  );

  function irParaSecao(item: { key: NavKey; target: string }) {
    setActiveNav(item.key);
    document.getElementById(item.target)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function sair() {
    logout();
    navigate("/login");
  }

  function iniciarEdicao(field: "nome" | "username", valorAtual: string) {
    setEditingField(field);
    setDraft(valorAtual);
    setFieldError("");
  }

  function cancelarEdicao() {
    setEditingField(null);
    setDraft("");
    setFieldError("");
  }

  async function salvarCampo(field: "nome" | "username") {
    if (!user) return;

    // Valida com o mesmo schema do back-end; se falhar, mostra no toast
    // (e também inline, logo abaixo do campo).
    const resultado =
      field === "nome" ? validarComErro(nomeSchema, draft) : validarComErro(usernameSchema, draft);

    if (!resultado.ok) {
      setFieldError(resultado.erro);
      toastWarn(resultado.erro);
      return;
    }

    const valor = resultado.data;
    const payload: UserInputUpdate = field === "nome" ? { nome: valor } : { username: valor };

    setSavingField(true);
    try {
      const atualizado = await updateUser(user._id, payload);
      setUser({ ...user, ...atualizado });
      setEditingField(null);
      setDraft("");
      setFieldError("");
      toastSuccess(field === "nome" ? "Nome atualizado com sucesso." : "Nome de usuário atualizado com sucesso.");
    } catch (error) {
      if (axios.isAxiosError<ApiError>(error)) {
        setFieldError(error.response?.data?.erro ?? "Não foi possível salvar. Tente novamente.");
      } else {
        setFieldError("Ocorreu um erro inesperado ao salvar. Tente novamente.");
      }
    } finally {
      setSavingField(false);
    }
  }

  async function salvarAvatar(avatarUrl: string) {
    if (!user) return;

    const escolhido = validarComToast(avatarUrlSchema, avatarUrl);
    if (!escolhido) return;

    setSavingAvatar(true);
    try {
      const atualizado = await updateUser(user._id, { avatarUrl: escolhido });
      setUser({ ...user, ...atualizado });
      setAvatarPickerOpen(false);
      toastSuccess("Avatar atualizado com sucesso.");
    } catch {
      toastWarn("Não foi possível salvar o avatar. Tente novamente.");
    } finally {
      setSavingAvatar(false);
    }
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-100 font-sans text-slate-900">
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-5 py-16 text-center">
          <p className="text-sm text-slate-500">Você precisa estar logado para ver o perfil.</p>
          <Link
            to="/login"
            className="mt-4 inline-block rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800"
          >
            Entrar
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-900">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-5 py-6">
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          {/* Sidebar do perfil */}
          <aside className="lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              {/* <div className="flex items-center gap-3">
                <img
                  src={user.avatarUrl || UserDeafult}
                  alt={`Avatar de ${user.username}`}
                  className="h-12 w-12 rounded-full border border-slate-200 bg-white object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">{user.nome || user.username}</p>
                  <p className="truncate text-[10px] text-slate-500">@{user.username}</p>
                </div>
              </div> */}

              <nav className="mt-4 flex flex-col gap-1" aria-label="Navegação do perfil">
                {NAV_ITEMS.map((item) => {
                  const ativo = activeNav === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => irParaSecao(item)}
                      aria-current={ativo ? "true" : undefined}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${ativo
                        ? "bg-violet-50 text-violet-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-violet-700"
                        }`}
                    >
                      <NavIcon id={item.key} />
                      {item.label}
                    </button>
                  );
                })}
              </nav>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={sair}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50"
                >
                  <svg
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
                    <path d="M10 17l-5-5 5-5" />
                    <path d="M5 12h10" />
                  </svg>
                  Sair
                </button>
              </div>
            </div>
          </aside>

          {/* Conteúdo do perfil */}
          <div className="flex flex-col gap-8">
            <section id="informacoes" className="scroll-mt-6">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-700">Minha conta</p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Informações pessoais</h1>
                <p className="mt-1 text-xs text-slate-500">Gerencie os dados vinculados à sua conta.</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-col items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={user.avatarUrl || UserDeafult}
                      alt={`Avatar de ${user.username}`}
                      className="w-40 aspect-square rounded-full border border-slate-200 bg-white object-cover"
                    />
                  
                  </div>
                  <button
                    type="button"
                    onClick={() => setAvatarPickerOpen((aberto) => !aberto)}
                    className="rounded-lg border border-violet-300 px-3 py-1.5 text-[10px] font-semibold text-violet-700 hover:bg-violet-50"
                  >
                    Escolher avatar
                  </button>
                </div>

                {avatarPickerOpen && (
                  <AvatarPicker
                    initialSeed={user.username || user.nome || user._id}
                    busy={savingAvatar}
                    onCancel={() => setAvatarPickerOpen(false)}
                    onConfirm={salvarAvatar}
                  />
                )}

                <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                  <EditableRow
                    label="Nome completo"
                    value={user.nome ?? ""}
                    editing={editingField === "nome"}
                    draft={draft}
                    saving={savingField && editingField === "nome"}
                    error={editingField === "nome" ? fieldError : ""}
                    placeholder="Como você quer ser chamado"
                    onEdit={() => iniciarEdicao("nome", user.nome ?? "")}
                    onCancel={cancelarEdicao}
                    onChange={setDraft}
                    onSave={() => salvarCampo("nome")}
                  />

                  <EditableRow
                    label="Nome de usuário"
                    value={user.username}
                    editing={editingField === "username"}
                    draft={draft}
                    saving={savingField && editingField === "username"}
                    error={editingField === "username" ? fieldError : ""}
                    placeholder="nome_de_usuario"
                    onEdit={() => iniciarEdicao("username", user.username)}
                    onCancel={cancelarEdicao}
                    onChange={setDraft}
                    onSave={() => salvarCampo("username")}
                  />

                  <StaticRow
                    label="E-mail"
                    value={user.email}
                    onAction={() =>
                      toastWarn("A alteração de e-mail passa pela verificação da conta. Use a recuperação de senha.")
                    }
                  />

                  <StaticRow
                    label="Senha"
                    value="••••••••"
                    onAction={() => navigate("/recuperar-senha")}
                  />
                </div>
              </div>
            </section>

            {dataError && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
                role="alert"
              >
                <span>{dataError}</span>
                <button
                  type="button"
                  onClick={() => setReloadKey((current) => current + 1)}
                  className="rounded-md bg-red-700 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-red-800"
                >
                  Tentar novamente
                </button>
              </div>
            )}

            <section id="livros-salvos" className="scroll-mt-6">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Livros salvos</h2>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {dataLoading
                      ? "Carregando..."
                      : `${livrosSalvos.length} ${livrosSalvos.length === 1 ? "livro salvo" : "livros salvos"} na sua estante.`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <Link to="/livros-salvos" className="text-[10px] font-semibold text-violet-700 hover:underline">
                    Ver todos →
                  </Link>
                  <Link to="/catalogo" className="text-[10px] font-semibold text-violet-700 hover:underline">
                    Explorar catálogo →
                  </Link>
                </div>
              </div>

              {dataLoading ? (
                <SectionSkeleton />
              ) : livrosSalvos.length === 0 ? (
                <EmptyState>
                  Você ainda não salvou nenhum livro.{" "}
                  <Link to="/catalogo" className="font-semibold text-violet-700 hover:underline">
                    Explorar o catálogo
                  </Link>
                </EmptyState>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {savedVisible.map((salvo) => {
                    const livro = salvo.livroId;
                    if (!livro) return null;
                    const book = {
                      id: livro.idExterno,
                      title: livro.titulo,
                      author: livro.autor,
                      cover: livro.capaUrl,
                    };

                    return (
                      <BookCard
                        key={salvo._id}
                        book={book}
                        action="save"
                        active={isSaved(livro.idExterno)}
                        actionLabel={isSaved(livro.idExterno) ? `Remover ${livro.titulo} dos salvos` : `Salvar ${livro.titulo}`}
                        onAction={async () => {
                          const saved = await toggleSaved(book);
                          if (saved === false) {
                            setLivrosSalvos((current) =>
                              current.filter((item) => item.livroId?.idExterno !== livro.idExterno),
                            );
                          }
                        }}
                      />
                    );
                  })}
                </div>
              )}
              <Pagination
                page={savedCurrentPage}
                pageCount={savedPageCount}
                onChange={setSavedPage}
                label="Paginação dos livros salvos"
              />
            </section>

            <section id="colecoes" className="scroll-mt-6">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Coleções de livros</h2>
                  <p className="mt-0.5 text-[11px] text-slate-500">Organize seus livros em coleções.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setNovaColecaoAberta((aberta) => !aberta)}
                  className="shrink-0 rounded-lg bg-violet-700 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-violet-800"
                >
                  + Nova coleção
                </button>
              </div>

              {novaColecaoAberta && (
                <div className="mb-3">
                  <CollectionForm
                    usuarioId={user._id}
                    onCreated={(lista) => {
                      setListas((current) => [lista, ...current]);
                      setNovaColecaoAberta(false);
                    }}
                    onCancel={() => setNovaColecaoAberta(false)}
                  />
                </div>
              )}

              {dataLoading ? (
                <SectionSkeleton />
              ) : listas.length === 0 ? (
                <EmptyState>Você ainda não criou nenhuma coleção.</EmptyState>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {collectionsVisible.map((lista) => {
                    const itens = itensPorLista.get(lista._id) ?? [];
                    const capa = itens.find((item) => item.livroId?.capaUrl)?.livroId;

                    return (
                      <Link
                        key={lista._id}
                        to={`/colecao?colecaoId=${lista._id}`}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div className="flex h-28 items-center justify-center bg-gradient-to-br from-violet-100 to-violet-50">
                          {capa?.capaUrl ? (
                            <img
                              src={capa.capaUrl}
                              alt={`Capa de ${capa.titulo}`}
                              loading="lazy"
                              className="h-20 object-contain"
                            />
                          ) : (
                            <span className="text-violet-300">
                              <NavIcon id="colecoes" />
                            </span>
                          )}
                        </div>
                        <div className="p-3">
                          <p className="truncate text-xs font-bold text-slate-900">{lista.nome}</p>
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            {itens.length} {itens.length === 1 ? "livro" : "livros"}
                          </p>
                          {lista.descricao && (
                            <p className="mt-1 truncate text-[10px] text-slate-400">{lista.descricao}</p>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
              <Pagination
                page={collectionsCurrentPage}
                pageCount={collectionsPageCount}
                onChange={setCollectionsPage}
                label="Paginação das coleções"
              />
            </section>

            <section id="resenhas" className="scroll-mt-6">
              <div className="mb-3">
                <h2 className="text-base font-bold text-slate-900">Resenhas de livros</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">As avaliações que você escreveu.</p>
              </div>

              {dataLoading ? (
                <SectionSkeleton />
              ) : resenhas.length === 0 ? (
                <EmptyState>Você ainda não escreveu nenhuma resenha.</EmptyState>
              ) : (
                <div className="flex flex-col gap-3">
                  {reviewsVisible.map((resenha) => (
                    <ReviewCard
                      key={resenha._id}
                      review={resenha}
                      onChanged={(atualizada) =>
                        setResenhas((current) =>
                          current.map((item) => (item._id === atualizada._id ? atualizada : item)),
                        )
                      }
                      onDeleted={(reviewId) =>
                        setResenhas((current) => current.filter((item) => item._id !== reviewId))
                      }
                    />
                  ))}
                </div>
              )}
              <Pagination
                page={reviewsCurrentPage}
                pageCount={reviewsPageCount}
                onChange={setReviewsPage}
                label="Paginação das resenhas"
              />
            </section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
