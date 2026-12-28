import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../services/apiClient';
import type { BackendListing, PaginationMeta } from '../../services/listingsApi';
import { techSpecsApi } from '../../services/techSpecsApi';
import type { TechSpec } from '../../types';
import { listingRow, sheetRow, type Row } from './searchModel';

const PAGE_SIZE = 100; // the API's maximum
const MAX_PAGES = 10;

/**
 * Every listing online, one request per hundred. The API's facet counts
 * ignore the other filters (?type=Scooter gives the same brand counts), so
 * the card counts by itself: each choice shows what it would really give.
 */
export const useListingRows = () =>
  useQuery<Row[]>({
    queryKey: ['listings', 'home-preview'],
    queryFn: async ({ signal }) => {
      const rows: Row[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const data = await apiClient.get<{ listings: BackendListing[]; pagination?: PaginationMeta }>(
          '/listings', { query: { page, limit: PAGE_SIZE }, signal },
        );
        rows.push(...(data.listings || []).map(listingRow));
        if (page >= (data.pagination?.totalPages ?? 1)) break;
      }
      return rows;
    },
    staleTime: 1000 * 60 * 2,
  });

const toRows = (sheets: TechSpec[]) => sheets.map(sheetRow);

/** Every technical sheet, only once « Neuf » is used (one request per brand;
 *  same cache as the comparator, hooks/useTechSpecs.ts useCatalogTechSpecs). */
export const useSheetRows = (enabled: boolean) =>
  useQuery<TechSpec[], Error, Row[]>({
    queryKey: ['tech-specs', 'catalog'],
    queryFn: ({ signal }) => techSpecsApi.getAll(signal),
    select: toRows,
    enabled,
    staleTime: 1000 * 60 * 30,
  });
