interface Props {
  page: number;
  pages: number;
  total: number;
  disabled: boolean;
  onPage: (page: number) => void;
}

export function ReportPager({ page, pages, total, disabled, onPage }: Props) {
  const style = 'rounded-lg border border-border px-3 py-2 disabled:opacity-40';
  return <nav aria-label="Report pages" className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
    <span>{total} records · Page {page} of {Math.max(1, pages)}</span>
    <div className="flex gap-2">
      <button className={style} disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <button className={style} disabled={disabled || page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  </nav>;
}
