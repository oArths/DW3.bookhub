interface PaginationProps {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
  disabled?: boolean;
  label?: string;
}

/** Paginação reutilizável: janela de até 5 números, com anterior/próxima. */
export default function Pagination({
  page,
  pageCount,
  onChange,
  disabled = false,
  label = "Paginação",
}: PaginationProps) {
  if (pageCount <= 1) return null;

  const firstVisiblePage = Math.max(1, Math.min(page - 2, pageCount - 4));
  const visiblePages = Array.from(
    { length: Math.min(5, pageCount) },
    (_, index) => firstVisiblePage + index,
  );

  return (
    <nav className="flex items-center justify-center gap-1 pt-4" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={disabled || page === 1}
        className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-violet-100 disabled:opacity-40"
        aria-label="Página anterior"
      >
        ‹
      </button>
      {visiblePages.map((pageNumber) => (
        <button
          key={pageNumber}
          type="button"
          onClick={() => onChange(pageNumber)}
          disabled={disabled}
          aria-current={page === pageNumber ? "page" : undefined}
          className={`min-w-7 rounded px-2 py-1 text-[10px] font-semibold disabled:opacity-40 ${
            page === pageNumber ? "bg-violet-700 text-white" : "text-slate-500 hover:bg-violet-100"
          }`}
        >
          {pageNumber}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange(Math.min(pageCount, page + 1))}
        disabled={disabled || page === pageCount}
        className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-violet-100 disabled:opacity-40"
        aria-label="Próxima página"
      >
        ›
      </button>
    </nav>
  );
}
