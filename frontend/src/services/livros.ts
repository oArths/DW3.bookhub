import { api } from "./api";

/** Referência resumida de um livro guardado no banco (populate de `livroId`). */
export interface LivroResumo {
  _id: string;
  idExterno: string;
  titulo: string;
  capaUrl: string;
  autor?: string;
}

/** Uma coleção (lista) de livros do usuário. */
export interface Lista {
  _id: string;
  usuarioId: string;
  nome: string;
  descricao: string;
  createdAt: string;
}

export type StatusLeitura = "quero_ler" | "lendo" | "lido" | "abandonado";

export const STATUS_LABELS: Record<StatusLeitura, string> = {
  quero_ler: "Quero ler",
  lendo: "Lendo",
  lido: "Lido",
  abandonado: "Abandonado",
};

/** Um livro dentro de uma lista do usuário. */
export interface ItemListaLivro {
  _id: string;
  listaId: string | { _id: string; nome: string };
  usuarioId: string;
  livroId: LivroResumo | null;
  statusLeitura: StatusLeitura;
  adicionadoEm: string;
}

/** Livro salvo (bookmark) do usuário. */
export interface Salvo {
  _id: string;
  usuarioId: string;
  livroId: LivroResumo | null;
  createdAt: string;
}

/** Usuário que escreveu a review (populate de `usuarioId`). */
export interface ReviewUser {
  _id: string;
  nome?: string;
  username: string;
  avatarUrl?: string;
}

/** Avaliação escrita pelo usuário. */
export interface Review {
  _id: string;
  usuarioId: string | ReviewUser | null;
  livroId: string | LivroResumo | null;
  nota: number;
  texto: string;
  createdAt: string;
}

/** Id do autor da review, aceitando populado ou não. */
export function reviewUserId(review: Review): string {
  if (!review.usuarioId) return "";
  return typeof review.usuarioId === "string"
    ? review.usuarioId
    : review.usuarioId._id;
}

/** Livro da review quando veio populado. */
export function reviewBook(review: Review): LivroResumo | null {
  return review.livroId && typeof review.livroId === "object" ? review.livroId : null;
}

/** Dados mínimos de um livro para salvar/colecionar/avaliar. */
export interface LivroInput {
  id: string;
  title: string;
  cover?: string;
  author?: string;
}

/** Extrai o id da lista, aceitando populado ou não. */
export function listaIdOf(item: ItemListaLivro): string {
  return typeof item.listaId === "string" ? item.listaId : item.listaId._id;
}

/** Cria (ou atualiza) o livro no banco e devolve o registro interno. */
export async function ensureBook(book: LivroInput): Promise<LivroResumo> {
  const { data } = await api.post<LivroResumo>("/livros", {
    idExterno: book.id,
    titulo: book.title,
    capaUrl: book.cover ?? "",
    autor: book.author ?? "",
  });
  return data;
}

/** Todas as coleções (listas) de um usuário. */
export async function getUserLists(usuarioId: string): Promise<Lista[]> {
  const { data } = await api.get<Lista[]>(`/listas/usuario/${usuarioId}`);
  return data;
}

/** Livros de uma lista específica. */
export async function getListBooks(listaId: string): Promise<ItemListaLivro[]> {
  const { data } = await api.get<ItemListaLivro[]>(`/listas/${listaId}/livros`);
  return data;
}

/** Todos os livros de todas as listas do usuário. */
export async function getUserListItems(
  usuarioId: string,
): Promise<ItemListaLivro[]> {
  const { data } = await api.get<ItemListaLivro[]>(
    `/listas/livros/usuario/${usuarioId}`,
  );
  return data;
}

/** Cria uma nova coleção para o usuário. */
export async function createList(payload: {
  usuarioId: string;
  nome: string;
  descricao?: string;
}): Promise<Lista> {
  const { data } = await api.post<Lista>("/listas", payload);
  return data;
}

/** Adiciona um livro a uma coleção. */
export async function addBookToList(
  listaId: string,
  payload: { usuarioId: string; livroId: string; statusLeitura?: StatusLeitura },
): Promise<ItemListaLivro> {
  const { data } = await api.post<ItemListaLivro>(
    `/listas/${listaId}/livros`,
    payload,
  );
  return data;
}

/** Remove um livro de uma coleção. */
export async function removeBookFromList(
  listaId: string,
  livroId: string,
  usuarioId: string,
): Promise<void> {
  await api.delete(`/listas/${listaId}/livros/${livroId}`, {
    params: { usuarioId },
  });
}

/** Livros salvos (bookmark) do usuário. */
export async function getSavedBooks(usuarioId: string): Promise<Salvo[]> {
  const { data } = await api.get<Salvo[]>(`/salvos/usuario/${usuarioId}`);
  return data;
}

/** Salva um livro (bookmark). */
export async function saveBook(
  usuarioId: string,
  livroId: string,
): Promise<Salvo> {
  const { data } = await api.post<Salvo>("/salvos", { usuarioId, livroId });
  return data;
}

/** Remove um livro dos salvos. */
export async function unsaveBook(
  usuarioId: string,
  livroId: string,
): Promise<void> {
  await api.delete(`/salvos/${usuarioId}/${livroId}`);
}

/** Avaliações escritas por um usuário. */
export async function getUserReviews(usuarioId: string): Promise<Review[]> {
  const { data } = await api.get<Review[]>(`/reviews/usuario/${usuarioId}`);
  return data;
}

/** Avaliações de um livro (busca pelo id externo, sem exigir cadastro prévio). */
export async function getReviewsByBook(idExterno: string): Promise<Review[]> {
  const { data } = await api.get<Review[]>(
    `/reviews/livro/externo/${encodeURIComponent(idExterno)}`,
  );
  return data;
}

/** Cria uma avaliação de um livro. */
export async function createReview(payload: {
  usuarioId: string;
  livroId: string;
  nota: number;
  texto?: string;
}): Promise<Review> {
  const { data } = await api.post<Review>("/reviews", payload);
  return data;
}

/** Edita uma avaliação do próprio usuário. */
export async function updateReview(
  reviewId: string,
  payload: { usuarioId: string; nota?: number; texto?: string },
): Promise<Review> {
  const { data } = await api.patch<Review>(`/reviews/${reviewId}`, payload);
  return data;
}

/** Remove uma avaliação do próprio usuário. */
export async function deleteReview(
  reviewId: string,
  usuarioId: string,
): Promise<void> {
  await api.delete(`/reviews/${reviewId}`, { params: { usuarioId } });
}
