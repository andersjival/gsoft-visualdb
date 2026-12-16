import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AprgitPaginationInfo } from "../../types/aprgit";

interface AprgitPaginationProps {
  pagination: AprgitPaginationInfo;
  loading: boolean;
  onPageChange: (page: number) => void;
}

function buildPageList(current: number, total: number): Array<number | "..."> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: Array<number | "..."> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) pages.push("...");
  for (let i = left; i <= right; i++) pages.push(i);
  if (right < total - 1) pages.push("...");
  pages.push(total);
  return pages;
}

export const AprgitPagination: React.FC<AprgitPaginationProps> = ({
  pagination,
  loading,
  onPageChange
}) => {
  const { page, limit, totalItems, totalPages } = pagination;
  if (totalItems <= 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(totalItems, page * limit);
  const items = buildPageList(page, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#171717] border border-[#282828] text-xs">
      <span className="text-neutral-400">
        Mostrando <strong className="text-neutral-200 font-mono">{start}–{end}</strong> de{" "}
        <strong className="text-neutral-200 font-mono">{totalItems}</strong>{" "}
        <span className="text-neutral-500">({limit} por página)</span>
      </span>

      {totalPages > 1 && (
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#202020] hover:bg-[#282828] text-neutral-300 border border-[#2f2f2f] disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Anterior</span>
          </button>

          {items.map((p, idx) =>
            p === "..." ? (
              <span key={`dots-${idx}`} className="px-1.5 text-neutral-500 select-none">...</span>
            ) : (
              <button
                key={p}
                type="button"
                disabled={loading}
                onClick={() => onPageChange(p)}
                className={`min-w-[28px] px-2 py-1 rounded-lg font-mono font-semibold border transition cursor-pointer disabled:opacity-50 ${
                  p === page
                    ? "bg-sky-400/20 text-sky-300 border-sky-400/60"
                    : "bg-[#202020] hover:bg-[#282828] text-neutral-300 border-[#2f2f2f]"
                }`}
              >
                {p}
              </button>
            )
          )}

          <button
            type="button"
            disabled={loading || page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#202020] hover:bg-[#282828] text-neutral-300 border border-[#2f2f2f] disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <span>Siguiente</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
