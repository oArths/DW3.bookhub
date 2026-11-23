import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import BookCard from "../../components/BookCard";
import { useSession } from "../../store/session";
import { useSavedBooks } from "../../hooks/useSavedBooks";
import { getSavedBooks, type Salvo } from "../../services/livros";
import { toastSuccess } from "../../utils/toast";

export default function LivrosSalvos() {
  const user = useSession((state) => state.user);
  const { removeSaved } = useSavedBooks();

  const [salvos, setSalvos] = useState<Salvo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("title");
  const [removing, setRemoving] = useState<Salvo | null>(null);
  const [removingBusy, setRemovingBusy] = useState(false);

  useEffect(() => {
    if (!user?._id) return;

    let active = true;

    (async () => {
      setLoading(true);
      setError("");
      try {
        const data = await getSavedBooks(user._id);
        if (active) setSalvos(data);
      } catch {
        if (active) setError("Não foi possível carregar seus livros salvos.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [user?._id]);

  const visible = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");

    return salvos
      .filter((salvo) => {
        if (!query) return true;
        const livro = salvo.livroId;
        return `${livro?.titulo ?? ""} ${livro?.autor ?? ""}`.toLocaleLowerCase("pt-BR").includes(query);
      })
      .sort((left, right) => {
        if (sort === "recent") {
          return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
        }
        return (left.livroId?.titulo ?? "").localeCompare(right.livroId?.titulo ?? "", "pt-BR");
      });
  }, [salvos, search, sort]);

  async function confirmarRemocao() {
    if (!removing?.livroId || !user) return;

    setRemovingBusy(true);
    const ok = await removeSaved(removing.livroId.idExterno, removing.livroId._id);
    if (ok) {
      setSalvos((current) => current.filter((item) => item._id !== removing._id));
      toastSuccess("Livro removido dos salvos.");
    }
    setRemoving(null);
    setRemovingBusy(false);
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-100 font-sans text-slate-900">
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-5 py-16 text-center">
          <p className="text-sm text-slate-500">Você precisa estar logado para ver seus livros salvos.</p>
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
            <h1 className="text-xl font-bold">Livros salvos</h1>
            <p className="mt-0.5 text-[10px] text-slate-500">
              {loading
                ? "Carregando..."
                : `${salvos.length} ${salvos.length === 1 ? "livro salvo" : "livros salvos"}`}
            </p>
          </div>
          <Link
            to="/catalogo"
            className="rounded-md bg-violet-700 px-3 py-2 text-[11px] font-semibold text-white shadow-sm hover:bg-violet-800"
          >
            Explorar catálogo
          </Link>
        </div>

        {error && (
          <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700" role="alert">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-[10px] text-slate-500">Carregando seus livros salvos...</p>
        ) : salvos.length === 0 ? (
          <section className="grid min-h-[300px] place-items-center rounded-md border border-slate-200 bg-white px-5 py-12 text-center">
            <div>
              <h2 className="text-sm font-bold">Você ainda não salvou nenhum livro</h2>
              <p className="mt-1 text-[10px] text-slate-500">
                Use o marcador nos cards do catálogo para guardar livros aqui.
              </p>
              <Link
                to="/catalogo"
                className="mt-3 inline-block rounded-md bg-violet-700 px-3 py-2 text-[10px] font-semibold text-white hover:bg-violet-800"
              >
                Explorar catálogo
              </Link>
            </div>
          </section>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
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
                  <option value="recent">Salvos recentemente</option>
                </select>
              </label>
            </div>

            <p className="my-3 text-[10px] text-slate-500" aria-live="polite">
              {visible.length} {visible.length === 1 ? "livro" : "livros"}
            </p>

            {visible.length === 0 ? (
              <section className="grid min-h-[240px] place-items-center rounded-md border border-slate-200 bg-white px-5 py-12 text-center">
                <div>
                  <h2 className="text-sm font-bold">Nenhum livro encontrado</h2>
                  <p className="mt-1 text-[10px] text-slate-500">Tente outro título ou autor.</p>
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="mt-3 rounded-md border border-slate-200 px-3 py-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Limpar busca
                  </button>
                </div>
              </section>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visible.map((salvo) => {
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
                      action="remove"
                      actionLabel={`Remover ${livro.titulo} dos salvos`}
                      onAction={() => setRemoving(salvo)}
                    />
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      <SiteFooter />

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
            aria-labelledby="remove-saved-title"
            className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl"
          >
            <h2 id="remove-saved-title" className="text-base font-bold">Remover dos salvos?</h2>
            <p className="mt-2 text-sm text-slate-600">
              “{removing.livroId.titulo}” sairá dos seus livros salvos. Coleções não são alteradas.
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
