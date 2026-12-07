/** INF3.0 — Acceso React al Universal Export Manager (useSyncExternalStore: sin renders perdidos ni duplicados). */
import { useSyncExternalStore } from 'react';
import { universalExportManager, type ExportManagerSnapshot } from './universalExportManager';

export function useExportJobs(): ExportManagerSnapshot {
  return useSyncExternalStore(universalExportManager.subscribe, universalExportManager.getSnapshot, universalExportManager.getSnapshot);
}

/** ¿Hay una exportación en curso de este dueño (workspace)? */
export function useOwnerExporting(ownerId: string): boolean {
  const snap = useExportJobs();
  return snap.jobs.some((j) => j.ownerId === ownerId && (j.state === 'running' || j.state === 'queued'));
}
