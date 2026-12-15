const PAGE_LIMIT = 1000;

type PageRequest = { offset: number; limit: number };

export const fetchAllPages = async <T>(
  fetchPage: (request: PageRequest) => Promise<{ total: number; items: T[] }>,
): Promise<T[]> => {
  const collected: T[] = [];
  let total = 0;

  for (let offset = 0; offset === 0 || offset < total; offset += PAGE_LIMIT) {
    const page = await fetchPage({ offset, limit: PAGE_LIMIT });
    collected.push(...page.items);
    total = page.total;
  }

  return collected;
};
