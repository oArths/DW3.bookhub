import { create } from "zustand";
import axios from "axios";
import {
  ensureBook,
  getSavedBooks,
  saveBook,
  unsaveBook,
  type LivroInput,
} from "../services/livros";

interface SavedState {
  userId: string | null;
  /** idExterno -> id interno do livro no banco. */
  saved: Record<string, string>;
  load: (userId: string) => Promise<void>;
  toggle: (userId: string, book: LivroInput) => Promise<boolean>;
  remove: (userId: string, idExterno: string, livroId: string) => Promise<void>;
}

export const useSavedStore = create<SavedState>()((set, get) => ({
  userId: null,
  saved: {},

  async load(userId) {
    if (get().userId === userId) return;

    set({ userId, saved: {} });

    try {
      const salvos = await getSavedBooks(userId);
      const saved: Record<string, string> = {};
      for (const salvo of salvos) {
        if (salvo.livroId) saved[salvo.livroId.idExterno] = salvo.livroId._id;
      }
      // Outro usuário pode ter carregado no meio do caminho.
      if (get().userId === userId) set({ saved });
    } catch {
      // Libera nova tentativa na próxima visita.
      if (get().userId === userId) set({ userId: null });
    }
  },

  async toggle(userId, book) {
    const livroId = get().saved[book.id];

    if (livroId) {
      await unsaveBook(userId, livroId);
      if (get().userId === userId) {
        set((state) => {
          const saved = { ...state.saved };
          delete saved[book.id];
          return { saved };
        });
      }
      return false;
    }

    const livro = await ensureBook(book);
    await saveBook(userId, livro._id);
    if (get().userId === userId) {
      set((state) => ({ saved: { ...state.saved, [book.id]: livro._id } }));
    }
    return true;
  },

  async remove(userId, idExterno, livroId) {
    try {
      await unsaveBook(userId, livroId);
    } catch (error) {
      // Já não estava salvo: o estado local também deve sair.
      const naoEstavaSalvo =
        axios.isAxiosError(error) && error.response?.status === 404;
      if (!naoEstavaSalvo) throw error;
    }

    if (get().userId === userId) {
      set((state) => {
        const saved = { ...state.saved };
        delete saved[idExterno];
        return { saved };
      });
    }
  },
}));
