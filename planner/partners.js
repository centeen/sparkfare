// Which partners are live right now (T3.1). The planner links a partner only when GET /api/partners lists its slug; until that answers, or if it
// fails, the set is empty and every partner tile simply has no button (or its free fallback). Nothing here is stored or sent.
export const livePartners = new Set();
let loaded = false;

export async function loadLivePartners(afterLoad) {
  if (loaded || typeof fetch === 'undefined') return;
  loaded = true;
  try {
    const r = await fetch('/api/partners', { headers: { Accept: 'application/json' } });
    if (!r.ok) return;
    const d = await r.json();
    for (const p of Array.isArray(d && d.partners) ? d.partners : []) if (p && typeof p.slug === 'string') livePartners.add(p.slug);
    if (livePartners.size && typeof afterLoad === 'function') afterLoad();
  } catch { /* offline or blocked: no partner buttons, which is the safe state */ }
}
