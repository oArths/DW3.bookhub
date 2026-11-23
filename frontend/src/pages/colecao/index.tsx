import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import BookCard from "../../components/BookCard";
import CollectionForm from "../../components/CollectionForm";
import { useSession } from "../../store/session";
import { useSavedBooks } from "../../hooks/useSavedBooks";
import {
  getListBooks,
  getUserLists,
  removeBookFromList,
  STATUS_LABELS,
  type ItemListaLivro,
  type Lista,
} from "../../services/livros";
import { toastSuccess, toastWarn } from "../../utils/toast";

export default function Colecao() {
  const user = useSession((state) => state.user);
  const { isSaved, toggleSaved } = useSavedBooks();
  const [params, setParams] = useSearchParams();

  const [listas, setListas] = useState<Lista[]>([]);
  const [items, setItems] = useState<ItemListaLivro[]>([]);
  const [loadingListas, setLoadingListas] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("title");
  const [removing, setRemoving] = useState<ItemListaLivro | null>(null);
  const [removingBusy, setRemovingBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const requestedId = params.get("colecaoId");
  const selectedId = listas.some((lista) => lista._id === requestedId)
    ? (requestedId as string)
    : (listas[0]?._id ?? "");
  const selected = listas.find((lista) => lista._id === selectedId);

  useEffect(() => {
    if (!user?._id) return;

    let active = true;

    (async () => {
      setLoadingListas(true);
      setError("");
      try {
        const data = await getUserLists(user._id);
        if (active) setListas(data);
      } catch {
        if (active) setError("Não foi possível carregar suas coleções.");
      } finally {
        if (active) setLoadingListas(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [user?._id]);

  useEffect(() => {
    if (!selectedId) return;

    let active = true;

    (async () => {
      setLoadingItems(true);
      setItems([]);
      setError("");
      try {
        const data = await getListBooks(selectedId);
        if (active) setItems(data);
      } catch {
        if (active) setError("Não foi possível carregar os livros desta coleção.");
      } finally {
        if (active) setLoadingItems(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [selectedId]);

  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");

    return items
      .filter((item) => {
        if (!query) return true;
        const livro = item.livroId;
        return `${livro?.titulo ?? ""} ${livro?.autor ?? ""}`.toLocaleLowerCase("pt-BR").includes(query);
      })
      .sort((left, right) => {
        const a = left.livroId?.titulo ?? "";
        const b = right.livroId?.titulo ?? "";
        return sort === "recent"
          ? new Date(right.adicionadoEm).getTime() - new Date(left.adicionadoEm).getTime()
          : a.localeCompare(b, "pt-BR");
      });
  }, [items, search, sort]);

  function selecionarColecao(id: string) {
    setParams({ colecaoId: id });
    setSearch("");
  }

  async function confirmarRemocao() {
    if (!removing?.livroId || !selectedId || !user) return;

    setRemovingBusy(true);
    try {
      await removeBookFromList(selectedId, removing.livroId._id, user._id);
      setItems((current) => current.filter((item) => item._id !== removing._id));
      setRemoving(null);
      toastSuccess("Livro removido da coleção.");
    } catch {
      toastWarn("Não foi possível remover o livro. Tente novamente.");
    } finally {
      setRemovingBusy(false);
    }
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-100 font-sans text-slate-900">
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-5 py-16 text-center">
          <p className="text-sm text-slate-500">Você precisa estar logado para ver suas coleções.</p>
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
    <div className="min-h-screen bg-[#f7f7fb] font-sans text-slate-900">
      <SiteHeader />

      <main className="mx-auto min-h-[calc(100vh-126px)] max-w-6xl px-5 py-5 sm:py-7">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold">Minha coleção</h1>
            <p className="mt-0.5 text-[10px] text-slate-500">
              {loadingListas
                ? "Carregando..."
                : `${listas.length} ${listas.length === 1 ? "coleção" : "coleções"}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="rounded-md bg-violet-700 px-3 py-2 text-[11px] font-semibold text-white shadow-sm hover:bg-violet-800"
          >
            Criar Coleção
          </button>
        </div>

        {error && (
          <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700" role="alert">
            {error}
          </p>
        )}

        {loadingListas ? (
          <p className="text-[10px] text-slate-500">Carregando suas coleções...</p>
        ) : listas.length === 0 ? (
          <section className="grid min-h-[300px] place-items-center rounded-md border border-slate-200 bg-white px-5 py-12 text-center">
            <div>
              <h2 className="text-sm font-bold">Você ainda não tem coleções</h2>
              <p className="mt-1 text-[10px] text-slate-500">
                Crie uma coleção e adicione livros pela página de cada livro.
              </p>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="mt-3 rounded-md bg-violet-700 px-3 py-2 text-[10px] font-semibold text-white hover:bg-violet-800"
              >
                ＋ Criar coleção
              </button>
            </div>
          </section>
        ) : (
          <>
            <label className="block max-w-sm text-[10px] font-semibold text-slate-500">
              Coleção
              <select
                value={selectedId}
                onChange={(event) => selecionarColecao(event.target.value)}
                className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
              >
                {listas.map((lista) => (
                  <option key={lista._id} value={lista._id}>{lista.nome}</option>
                ))}
              </select>
            </label>

            {selected?.descricao && (
              <p className="mt-2 text-[10px] text-slate-500">{selected.descricao}</p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="flex-1">
                <span className="sr-only">Buscar por título ou autor</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar por título ou autor"
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[11px] outline-none placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </label>
              <label className="flex items-center gap-2 text-[10px] text-slate-500">
                <span className="hidden sm:inline">Ordenar:</span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                  className="rounded border border-slate-200 bg-white px-2 py-1.5 text-[10px] text-slate-700 outline-none focus:ring-2 focus:ring-violet-200"
                >
                  <option value="title">Título</option>
                  <option value="recent">Adicionados recentemente</option>
                </select>
              </label>
            </div>

            <p className="my-3 text-[10px] text-slate-500" aria-live="polite">
              {loadingItems
                ? "Carregando livros..."
                : `${visibleItems.length} ${visibleItems.length === 1 ? "livro" : "livros"}`}
            </p>

            {visibleItems.length === 0 ? (
              <section className="grid min-h-[240px] place-items-center rounded-md border border-slate-200 bg-white px-5 py-12 text-center">
                <div>
                  <h2 className="text-sm font-bold">
                    {search.trim() ? "Nenhum livro encontrado" : "Esta coleção está vazia"}
                  </h2>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {search.trim()
                      ? "Tente outro título ou autor."
                      : "Abra um livro no catálogo e use “Adicionar à estante”."}
                  </p>
                  {search.trim() ? (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="mt-3 rounded-md border border-slate-200 px-3 py-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Limpar busca
                    </button>
                  ) : (
                    <Link
                      to="/catalogo"
                      className="mt-3 inline-block rounded-md bg-violet-700 px-3 py-2 text-[10px] font-semibold text-white hover:bg-violet-800"
                    >
                      Explorar catálogo
                    </Link>
                  )}
                </div>
              </section>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleItems.map((item) => {
                  const livro = item.livroId;
                  if (!livro) return null;
                  const book = {
                    id: livro.idExterno,
                    title: livro.titulo,
                    author: livro.autor,
                    cover: livro.capaUrl,
                  };

                  return (
                    <div key={item._id} className="relative">
                      <span className="absolute left-2 top-2 z-10 rounded-full bg-violet-700/90 px-2 py-0.5 text-[9px] font-semibold text-white">
                        {STATUS_LABELS[item.statusLeitura]}
                      </span>
                      <BookCard
                        book={book}
                        saved={isSaved(livro.idExterno)}
                        onToggleSaved={() => toggleSaved(book)}
                      />
                      <button
                        type="button"
                        onClick={() => setRemoving(item)}
                        className="mt-1 text-[10px] font-semibold text-red-600 hover:underline"
                      >
                        Remover da coleção
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      <SiteFooter />

      {createOpen && (
        <div
          className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCreateOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-collection-title"
            className="w-full max-w-lg rounded-lg bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <h2 id="create-collection-title" className="text-base font-bold">Criar coleção</h2>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setCreateOpen(false)}
                className="rounded px-2 py-1 text-lg leading-none text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            <CollectionForm
              usuarioId={user._id}
              onCancel={() => setCreateOpen(false)}
              onCreated={(lista) => {
                setListas((current) => [lista, ...current]);
                setCreateOpen(false);
                selecionarColecao(lista._id);
              }}
            />
          </section>
        </div>
      )}

      {removing?.livroId && (
        <div
          className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !removingBusy) setRemoving(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-title"
            className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl"
          >
            <h2 id="remove-title" className="text-base font-bold">Remover livro?</h2>
            <p className="mt-2 text-sm text-slate-600">
              “{removing.livroId.titulo}” será removido desta coleção.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRemoving(null)}
                disabled={removingBusy}
                className="rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarRemocao}
                disabled={removingBusy}
                className="rounded-md bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {removingBusy ? "Removendo..." : "Remover"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
