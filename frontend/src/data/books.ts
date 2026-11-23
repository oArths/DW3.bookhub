export interface Book {
  id: string;
  title: string;
  author: string;
  cover?: string;
  rating: number;
  reviewCount: number;
  description: string;
  publisher: string;
  publicationDate: string;
  isbn: string;
  pages: number;
  language: string;
  genres: string[];
  /** Quantidade de edições catalogadas na Open Library. */
  editionCount?: number;
  /** Existe exemplar para leitura/empréstimo no archive.org. */
  availableOnline?: boolean;
  /** Identificador do item no archive.org (campo `ia`). */
  archiveId?: string;
  /** Página da obra na Open Library. */
  openLibraryUrl?: string;
}
