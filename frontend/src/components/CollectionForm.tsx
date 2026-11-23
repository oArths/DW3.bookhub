import { useState, type FormEvent } from "react";
import { createList, type Lista } from "../services/livros";
import { colecaoFormSchema } from "../utils/validacoes";
import { validarComErro } from "../utils/validarComToast";
import { toastSuccess, toastWarn } from "../utils/toast";

interface CollectionFormProps {
  usuarioId: string;
  onCreated: (lista: Lista) => void;
  onCancel?: () => void;
}

/** Formulário de criação de coleção, usado na home e na página de coleção. */
export default function CollectionForm({ usuarioId, onCreated, onCancel }: CollectionFormProps) {
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [criando, setCriando] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const resultado = validarComErro(colecaoFormSchema, { nome, descricao });
    if (!resultado.ok) {
      setError(resultado.erro);
      toastWarn(resultado.erro);
      return;
    }

    setCriando(true);
    try {
      const lista = await createList({
        usuarioId,
        nome: resultado.data.nome,
        descricao: (resultado.data.descricao ?? "").trim(),
      });
      setNome("");
      setDescricao("");
      setError("");
      toastSuccess("Coleção criada com sucesso.");
      onCreated(lista);
    } catch {
      setError("Não foi possível criar a coleção. Tente novamente.");
    } finally {
      setCriando(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-violet-100 bg-violet-50/40 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[10px] font-semibold text-slate-500">
          Nome da coleção
          <input
            value={nome}
            onChange={(event) => setNome(event.target.value)}
            disabled={criando}
            autoFocus
            placeholder="Ex.: Clássicos da literatura"
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-violet-300 disabled:opacity-60"
          />
        </label>
        <label className="text-[10px] font-semibold text-slate-500">
          Descrição (opcional)
          <input
            value={descricao}
            onChange={(event) => setDescricao(event.target.value)}
            disabled={criando}
            placeholder="Sobre o que é essa coleção"
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-violet-300 disabled:opacity-60"
          />
        </label>
      </div>
      {error && (
        <p className="mt-2 text-[10px] text-red-600" role="alert">
          {error}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={criando}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={criando}
          className="rounded-lg bg-violet-700 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
        >
          {criando ? "Criando..." : "Criar coleção"}
        </button>
      </div>
    </form>
  );
}
