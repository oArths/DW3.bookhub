import { Bookmark } from "lucide-react";
import { Link } from "react-router-dom";

export interface BookCardBook {
  id: string;
  title: string;
  author?: string;
  cover?: string;
  rating?: number;
  genres?: string[];
}

interface BookCardProps {
  book: BookCardBook;
  saved: boolean;
  onToggleSaved: () => void;
}

export default function BookCard({ book, saved, onToggleSaved }: BookCardProps) {
  const genre = book.genres?.[0];
  const rating = book.rating && book.rating > 0 ? book.rating.toFixed(1) : "";

  return (
    <article className="flex flex-col overflow-hidden rounded-md border border-slate-100 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <Link
        to={`/livros/${book.id}`}
        aria-label={`Ver detalhes de ${book.title}`}
        className="group flex h-28 items-center justify-center bg-slate-50 sm:h-36"
      >
        {book.cover ? (
          <img
            src={book.cover}
            alt={`Capa de ${book.title}`}
            loading="lazy"
            className="h-full w-full object-contain p-2"
          />
        ) : (
          <span className="px-2 text-center text-[10px] text-slate-300 transition group-hover:text-violet-400">
            Capa do livro
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <Link to={`/livros/${book.id}`} className="truncate text-[16px] font-medium text-slate-900 hover:text-violet-700">
          {book.title}
        </Link>
        <p className="mt-0.5 truncate text-[14px] text-slate-500">
          {book.author || "Autor desconhecido"}
          {genre ? ` · ${genre}` : ""}
          {rating ? ` · ★ ${rating}` : ""}
        </p>
        <div className="flex flex-row items-center justify-between gap-1">
          <Link
            className="w-full cursor-pointer rounded-md bg-violet-700 px-2 py-1.5 text-center text-[10px] font-semibold text-white transition-all hover:scale-[102%]"
            to={`/livros/${book.id}`}
          >
            Ver mais
          </Link>
          <button
            type="button"
            onClick={onToggleSaved}
            aria-pressed={saved}
            aria-label={saved ? `Remover ${book.title} dos salvos` : `Salvar ${book.title}`}
            className="cursor-pointer rounded-md bg-transparent transition-all hover:scale-[102%]"
          >
            <Bookmark size={24} className={saved ? "fill-red-600 stroke-red-600" : "stroke-gray-500"} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </article>
  );
}
