import { useCallback, useEffect, useState } from 'react';
import {
  contentPoolApi,
  type ContentPoolItem,
  type ContentPoolUpsertPayload,
} from '../infrastructure/api/contentPoolApi';

export function useContentPool() {
  const [poolItems, setPoolItems] = useState<ContentPoolItem[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshPool = useCallback(async () => {
    setLoading(true);
    try {
      const items = await contentPoolApi.list();
      setPoolItems(items);
    } catch {
      // Keep current state when backend is temporarily unreachable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshPool();
  }, [refreshPool]);

  const saveToPool = useCallback(
    async (
      payload: ContentPoolUpsertPayload,
      existingPoolId?: string,
    ): Promise<ContentPoolItem> => {
      const saved = existingPoolId
        ? await contentPoolApi.update(existingPoolId, payload)
        : await contentPoolApi.create(payload);
      await refreshPool();
      return saved;
    },
    [refreshPool],
  );

  const removeFromPool = useCallback(
    async (id: string): Promise<void> => {
      await contentPoolApi.remove(id);
      await refreshPool();
    },
    [refreshPool],
  );

  return {
    poolItems,
    loading,
    refreshPool,
    saveToPool,
    removeFromPool,
  };
}
