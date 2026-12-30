import { store } from '../data/store.js';
import { downloadBlob } from '../core/util.js';

export function downloadJSONBackup() {
  const names = store.exportFilenames();
  downloadBlob(names.json, store.exportJSON(), 'application/json;charset=utf-8');
  return names.json;
}

export function downloadCSVExport() {
  const names = store.exportFilenames();
  downloadBlob(names.csv, store.exportCSV(), 'text/csv;charset=utf-8');
  return names.csv;
}
