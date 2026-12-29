const SUMMARY_CACHE_KEY = 'bora.lastSummary';

/** The last summary received from the server, kept for offline use. */
export const summaryCache = {
  get() {
    try {
      const cached = JSON.parse(globalThis.localStorage?.getItem(SUMMARY_CACHE_KEY) ?? 'null');
      return cached && Array.isArray(cached.summary?.rounds) ? cached : null;
    } catch {
      return null;
    }
  },
  set(summary) {
    try {
      globalThis.localStorage?.setItem(SUMMARY_CACHE_KEY, JSON.stringify({ summary, at: new Date().toISOString() }));
    } catch {
      // Offline display is a convenience; nothing else depends on it.
    }
  },
  clear() {
    try {
      globalThis.localStorage?.removeItem(SUMMARY_CACHE_KEY);
    } catch {
      // Same as above.
    }
  },
};
