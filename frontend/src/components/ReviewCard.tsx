import { useState } from "react";
import { Link } from "react-router-dom";
import ReviewForm from "./ReviewForm";
import { useSession } from "../store/session";
import {
  deleteReview,
  reviewBook,
  reviewUserId,
  updateReview,
  type Review,
} from "../services/livros";
import { toastSuccess, toastWarn } from "../utils/toast";
import { UserDeafult } from "../assets";

function Stars({ nota }: { nota: number }) {
  const valor = Math.max(0, Math.min(5, Math.round(nota)));
  return (
    <span className="inline-flex gap-0.5 text-xs" aria-label={`Nota ${valor} de 5`}>
      {[1, 2, 3, 4, 5].map((estrela) => (
        <span key={estrela} className={estrela <= valor ? "text-amber-400" : "text-slate-200"} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

function formatDate(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  return data.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}

interface ReviewCardProps {
  review: Review;
  onChanged?: (review: Review) => void;
  onDeleted?: (reviewId: string) => void;
}

/** Resenha com edição/exclusão para o próprio autor. Usada no perfil e no livro. */
export default function ReviewCard({ review, onChanged, onDeleted }: ReviewCardProps) {
  const user = useSession((state) => state.user);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);

  const book = reviewBook(review);
  const author = typeof review.usuarioId === "object" ? review.usuarioId : null;
  const mine = Boolean(user && reviewUserId(review) === user._id);
  const nome = author
    ? author.nome || author.username
    : mine
      ? user?.nome || user?.username
      : "Leitor";
  const avatarUrl = author?.avatarUrl || (mine ? user?.avatarUrl : "") || UserDeafult;

  async function remover() {
    if (!user) return;

    setRemoving(true);
    try {
      await deleteReview(review._id, user._id);
      toastSuccess("Avaliação removida.");
      onDeleted?.(review._id);
      setConfirming(false);
    } catch {
      toastWarn("Não foi possível remover a avaliação. Tente novamente.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex gap-3">
          <img
            src={avatarUrl}
            alt={`Foto de ${nome}`}
            className="h-9 w-9 shrink-0 rounded-full border border-slate-200 bg-white object-cover"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">{nome}</p>
                {book && (
                  <Link
                    to={`/livros/${book.idExterno}`}
                    className="truncate text-[10px] text-slate-500 hover:text-violet-700"
                  >
                    {book.titulo}
                  </Link>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <time className="text-[10px] text-slate-400">{formatDate(review.createdAt)}</time>
                {mine && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="text-[10px] font-semibold text-violet-700 hover:underline"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(true)}
                      className="text-[10px] font-semibold text-red-600 hover:underline"
                    >
                      Remover
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="mt-1">
              <Stars nota={review.nota} />
            </div>
            {review.texto && (
              <p className="mt-2 whitespace-pre-line text-[11px] leading-5 text-slate-500">{review.texto}</p>
            )}
          </div>
        </div>
      </article>

      {editing && (
        <div
          className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditing(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={`edit-review-${review._id}`}
            className="w-full max-w-lg rounded-lg bg-white p-5 shadow-xl"
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 id={`edit-review-${review._id}`} className="text-base font-bold">Editar avaliação</h2>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setEditing(false)}
                className="rounded px-2 py-1 text-lg leading-none text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            <ReviewForm
              initialRating={review.nota}
              initialComment={review.texto}
              title="Sua avaliação"
              submitLabel="Salvar alterações"
              onSuccess={() => setEditing(false)}
              onSubmit={async ({ rating, comment }) => {
                if (!user) return false;
                try {
                  const updated = await updateReview(review._id, {
                    usuarioId: user._id,
                    nota: rating,
                    texto: comment,
                  });
                  onChanged?.({ ...review, nota: updated.nota, texto: updated.texto });
                  toastSuccess("Avaliação atualizada.");
                  return true;
                } catch {
                  toastWarn("Não foi possível salvar a avaliação. Tente novamente.");
                  return false;
                }
              }}
            />
          </section>
        </div>
      )}

      {confirming && (
        <div
          className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !removing) setConfirming(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={`remove-review-${review._id}`}
            className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl"
          >
            <h2 id={`remove-review-${review._id}`} className="text-base font-bold">Remover avaliação?</h2>
            <p className="mt-2 text-sm text-slate-600">Esta ação não pode ser desfeita.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={removing}
                className="rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={remover}
                disabled={removing}
                className="rounded-md bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {removing ? "Removendo..." : "Remover"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
