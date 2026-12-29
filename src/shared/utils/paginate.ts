import type { PaginatedResponse } from "@/shared/@types/pagination.types";

/** Uma página de uma lista que já está inteira na memória. */
export function paginate<T>(
  items: T[],
  { page, pageSize }: { page: number; pageSize: number },
): PaginatedResponse<T> {
  return {
    data: items.slice((page - 1) * pageSize, page * pageSize),
    pagination: {
      page,
      pageSize,
      total: items.length,
      totalPages: Math.ceil(items.length / pageSize),
    },
  };
}
