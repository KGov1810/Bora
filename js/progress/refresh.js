import { createApiClient } from '../api/client.js';
import { createCodeStore } from '../api/storage.js';
import { API_BASE_URL } from '../config.js';
import { recorder } from './recorder.js';
import { summaryCache } from './summary-cache.js';

export async function refreshSummary() {
  const code = createCodeStore().get();
  if (!code) return null;
  await recorder.sync();
  const result = await createApiClient({ baseUrl: API_BASE_URL }).getSummary(code);
  if (result.status !== 'ok') return null;
  summaryCache.set(result.summary);
  return result.summary;
}
