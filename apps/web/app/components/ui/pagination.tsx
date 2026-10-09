import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '~/lib/utils';

/** Page numbers with ellipses: 1 … 4 5 6 … 12 */
export function pageWindow(page: number, totalPages: number): Array<number | 'gap'> {
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages]
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);
  const result: Array<number | 'gap'> = [];
  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1]! > 1) result.push('gap');
    result.push(value);
  });
  return result;
}

interface PaginationProps {
  page: number;
  totalPages: number;
  /** Builds the link for a page (keeps other query parameters). */
  hrefFor: (page: number) => string;
  label?: string;
  className?: string;
}

/** Link-based pagination: crawlable, shareable and keyboard friendly. */
export function Pagination({
  page,
  totalPages,
  hrefFor,
  label = 'Pagination',
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;
  const item =
    'inline-flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-semibold transition-colors';
  return (
    <nav aria-label={label} className={cn('flex items-center justify-center gap-1', className)}>
      {page > 1 ? (
        <Link
          to={hrefFor(page - 1)}
          className={cn(item, 'hover:bg-sand')}
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span className={cn(item, 'opacity-35')} aria-hidden="true">
          <ChevronLeft className="size-4" />
        </span>
      )}
      <ol className="flex items-center gap-1">
        {pageWindow(page, totalPages).map((value, index) =>
          value === 'gap' ? (
            <li key={`gap-${index}`} className="px-1 text-charcoal-500" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={value}>
              <Link
                to={hrefFor(value)}
                aria-current={value === page ? 'page' : undefined}
                className={cn(
                  item,
                  'tabular-nums',
                  value === page ? 'bg-charcoal-950 text-ivory' : 'hover:bg-sand',
                )}
              >
                <span className="sr-only">Page </span>
                {value}
              </Link>
            </li>
          ),
        )}
      </ol>
      {page < totalPages ? (
        <Link to={hrefFor(page + 1)} className={cn(item, 'hover:bg-sand')} aria-label="Next page">
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span className={cn(item, 'opacity-35')} aria-hidden="true">
          <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}
