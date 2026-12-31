import { useState } from 'react';

type UsePagedItemsOptions = {
  pageSize?: number;
  resetKey?: string | number;
};

export function usePagedItems<T>(
  items: readonly T[],
  { pageSize = 20, resetKey }: UsePagedItemsOptions = {},
) {
  const resolvedPageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / resolvedPageSize));
  const [storedPage, setStoredPage] = useState({ key: resetKey, page: 0 });
  const requestedPage = storedPage.key === resetKey ? storedPage.page : 0;
  const page = Math.min(requestedPage, totalPages - 1);
  const setPage = (nextPage: number) => {
    setStoredPage({
      key: resetKey,
      page: Math.max(0, Math.min(nextPage, totalPages - 1)),
    });
  };

  return {
    page,
    pageSize: resolvedPageSize,
    totalPages,
    totalItems: items.length,
    pageItems: items.slice(page * resolvedPageSize, (page + 1) * resolvedPageSize),
    setPage,
  };
}
