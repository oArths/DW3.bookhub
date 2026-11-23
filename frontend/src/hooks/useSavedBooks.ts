import { useEffect } from "react";
import { useSession } from "../store/session";
import { useSavedStore } from "../store/saved";
import { useRequireAuth } from "./useRequireAuth";
import { toastWarn } from "../utils/toast";
import type { LivroInput } from "../services/livros";

/**
 * Estado compartilhado do bookmark "livros salvos".
 * Carrega uma vez por usuário e mantém catálogo, detalhe e home em sincronia.
 */
export function useSavedBooks() {
  const user = useSession((state) => state.user);
  const { requireAuth } = useRequireAuth();
  const userId = useSavedStore((state) => state.userId);
  const saved = useSavedStore((state) => state.saved);
  const load = useSavedStore((state) => state.load);
  const toggle = useSavedStore((state) => state.toggle);

  useEffect(() => {
    if (user?._id) load(user._id);
  }, [user?._id, load]);

  // Só usa o estado se ele pertence ao usuário logado agora.
  const current = user && userId === user._id ? saved : {};

  function isSaved(idExterno: string): boolean {
    return Boolean(current[idExterno]);
  }

  async function toggleSaved(book: LivroInput): Promise<boolean | undefined> {
    if (!requireAuth("Você precisa estar logado para salvar livros.")) return;
    if (!user) return;

    try {
      return await toggle(user._id, book);
    } catch {
      toastWarn("Não foi possível atualizar seus livros salvos. Tente novamente.");
      return undefined;
    }
  }

  return { isSaved, toggleSaved };
}
