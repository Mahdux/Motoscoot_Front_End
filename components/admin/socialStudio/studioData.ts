/**
 * motoScootStudioData — the studio's data adapter (catalog + rankings).
 *
 * Real routes (same API as the rest of the back-office, admin JWT through
 * apiClient; 401/403 follow the existing auth flow):
 *   catalog({category})  → GET /api/admin/social-studio/catalog?category=SCOOTER|MOTO
 *   rankings(query)      → GET /api/admin/social-studio/rankings?kind&period&month&from&to&category&timezone&limit
 * Both are read-only (BackendNodeJs/src/controllers/socialStudioController.js).
 * No demo data, no fallback: an error stays an error. Tests may inject
 * another implementation of StudioDataAdapter.
 */
import { apiClient } from '../../../services/apiClient';
import { normalizeCatalog } from './specValues';

export * from './studioDataContract';
import { validateRanking, rankingParams, type StudioDataAdapter } from './studioDataContract';

export const motoScootStudioData: StudioDataAdapter = {
  async catalog({ category }, signal) {
    const raw = await apiClient.get<unknown>('/admin/social-studio/catalog', { query: { category }, signal });
    return normalizeCatalog(raw);
  },
  async rankings(q, signal) {
    const raw = await apiClient.get<unknown>('/admin/social-studio/rankings', { query: rankingParams(q), signal });
    return validateRanking(raw);
  },
};
