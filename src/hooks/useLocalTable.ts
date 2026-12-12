import { useState, useCallback } from 'react';
import { localDb } from '../services/localDatabaseService';

/**
 * Generic React Hook for Reactive Local Database Tables
 * Keeps component state in sync with localStorage and triggers re-renders on mutations.
 */
export function useLocalTable<T>(tableKey: string, defaultData: T[]) {
  const [data, setData] = useState<T[]>(() => {
    return localDb.getTable<T[]>(tableKey, defaultData);
  });

  const saveRecord = useCallback(
    (record: T, primaryKey: keyof T) => {
      const current = localDb.getTable<T[]>(tableKey, defaultData);
      const idVal = record[primaryKey];
      const index = current.findIndex((item) => item[primaryKey] === idVal);

      let updated: T[];
      if (index >= 0) {
        updated = [...current];
        updated[index] = record;
      } else {
        updated = [record, ...current];
      }

      localDb.saveTable(tableKey, updated);
      setData(updated);
      return updated;
    },
    [tableKey, defaultData]
  );

  const deleteRecord = useCallback(
    (primaryKeyVal: any, primaryKey: keyof T) => {
      const current = localDb.getTable<T[]>(tableKey, defaultData);
      const updated = current.filter((item) => item[primaryKey] !== primaryKeyVal);
      localDb.saveTable(tableKey, updated);
      setData(updated);
      return updated;
    },
    [tableKey, defaultData]
  );

  const reload = useCallback(() => {
    const fresh = localDb.getTable<T[]>(tableKey, defaultData);
    setData(fresh);
  }, [tableKey, defaultData]);

  return {
    data,
    saveRecord,
    deleteRecord,
    reload,
  };
}
