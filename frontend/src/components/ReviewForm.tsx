import { useState, type FormEvent } from "react";
import { toastWarn } from "../utils/toast";
import { reviewFormSchema } from "../utils/validacoes";
import { validarComErro } from "../utils/validarComToast";

export interface ReviewSubmission {
  rating: number;
  comment: string;
}

interface ReviewFormProps {
  /** Retorne `false` para indicar que o envio falhou ou foi bloqueado (ex.: usuário não logado). */
  onSubmit: (review: ReviewSubmission) => boolean | void | Promise<boolean | void>;
  initialRating?: number;
  initialComment?: string;
  title?: string;
  submitLabel?: string;
  onSuccess?: () => void;
}

export default function ReviewForm({
  onSubmit,
  initialRating = 0,
  initialComment = "",
  title = "Deixe sua avaliação",
  submitLabel = "Enviar avaliação",
  onSuccess,
}: ReviewFormProps) {
  const [rating, setRating] = useState(initialRating);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState(initialComment);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Mesma validação da API (Zod). A mensagem aparece no toast e inline.
    const resultado = validarComErro(reviewFormSchema, { nota: rating, texto: comment });
    if (!resultado.ok) {
      setError(resultado.erro);
      toastWarn(resultado.erro);
      setSubmitted(false);
      return;
    }

    setSending(true);
    try {
      const accepted = await onSubmit({
        rating: resultado.data.nota,
        comment: (resultado.data.texto ?? "").trim(),
      });
      if (accepted === false) {
        setSubmitted(false);
        return;
      }
      setError("");
      setSubmitted(true);
      onSuccess?.();
    } finally {
      setSending(false);
    }
  }

  const displayedRating = hoveredRating || rating;

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
      <p className="mt-1 text-xs text-slate-500">Quanto você gostou deste livro?</p>

      <fieldset className="mt-3">
        <legend className="sr-only">Escolha uma nota de 1 a 5 estrelas</legend>
        <div className="flex items-center gap-1" onMouseLeave={() => setHoveredRating(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setRating(value);
                setError("");
                setSubmitted(false);
              }}
              onMouseEnter={() => setHoveredRating(value)}
              aria-label={`${value} ${value === 1 ? "estrela" : "estrelas"}`}
              aria-pressed={rating === value}
              className="rounded p-1 text-3xl leading-none transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
            >
              <span className={value <= displayedRating ? "text-amber-400" : "text-slate-300"} aria-hidden="true">
                ★
              </span>
            </button>
          ))}
          <span className="ml-2 text-xs text-slate-500" aria-live="polite">
            {displayedRating > 0 ? `${displayedRating} de 5` : "Selecione as estrelas"}
          </span>
        </div>
      </fieldset>

      <label htmlFor="review-comment" className="mt-4 block text-xs font-medium text-slate-700">
        Comentário <span className="font-normal text-slate-400">(opcional)</span>
      </label>
      <textarea
        id="review-comment"
        value={comment}
        onChange={(event) => {
          setComment(event.target.value);
          setSubmitted(false);
        }}
        maxLength={1000}
        rows={3}
        placeholder="Conte o que achou da leitura..."
        className="mt-1 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none placeholder:text-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[10px] text-slate-400">Sua nota ajuda outros leitores.</p>
        <button
          type="submit"
          disabled={sending}
          className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:opacity-50"
        >
          {sending ? "Enviando..." : submitLabel}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600" role="alert">{error}</p>}
      {submitted && (
        <p className="mt-2 text-xs text-emerald-700" role="status">
          Avaliação enviada.
        </p>
      )}
    </form>
  );
}
