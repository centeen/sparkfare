// D-201 PR B: remember what the visitor pressed while signed out, and run it exactly once after they sign in.
// The note lives in sessionStorage (this tab only), never in an address. It holds a word and a random id for this page load, nothing
// about the plan, its dates or the visitor. Reading it clears it, so a reload or a second sign-in event cannot run it again.
const KEY = 'sparkfare_pending_action';
const ACTIONS = ['save', 'print'];
const pageId = Math.random().toString(36).slice(2, 10);
const store = () => { try { return typeof sessionStorage === 'undefined' ? null : sessionStorage; } catch { return null; } };

export const PAGE_ID = pageId;
export function rememberAction(action) {
  const s = store();
  if (!s || !ACTIONS.includes(action)) return false;
  try { s.setItem(KEY, JSON.stringify({ action, planId: pageId })); return true; } catch { return false; }
}
// Returns the pending action once, or null. Always clears. A note from another page load (the plan in memory is gone) is dropped.
export function takePendingAction() {
  const s = store();
  if (!s) return null;
  let raw = null;
  try { raw = s.getItem(KEY); s.removeItem(KEY); } catch { return null; }
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return v && ACTIONS.includes(v.action) && v.planId === pageId ? v.action : null;
  } catch { return null; }
}

// After sign-in: save the plan on the verified path (the server reads the Clerk session; any email in the body is ignored), then run the
// action that was pressed. A failed save never blocks an action that needs no server (print); the save box shows the real result.
// `direct` is the signed-in case: the named action runs now and only a 'save' action saves.
export async function afterSignInRun({ email, save, handlers = {}, hasPlan = () => true, direct = null, onDone = () => {} }) {
  const pending = takePendingAction();
  const action = direct || pending;
  if (!hasPlan()) return { action, saved: false };
  const saves = direct ? direct === 'save' : true;
  if (saves) await save(email);
  if (action && action !== 'save' && typeof handlers[action] === 'function') handlers[action]();
  onDone(action);
  return { action, saved: saves };
}
