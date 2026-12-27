/** Display preferences kept in this browser. */
const displayPrefs = ['large-text', 'colorblind', 'reduce-motion'] as const;
export type Pref = typeof displayPrefs[number];

const systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotionOverride = false;
const motionListeners = new Set<() => void>();

export function prefersReducedMotion(): boolean {
  return reducedMotionOverride || systemMotion.matches;
}

export function subscribeToReducedMotion(listener: () => void): () => void {
  motionListeners.add(listener);
  return () => { motionListeners.delete(listener); };
}

function applyReducedMotion() {
  document.documentElement.classList.toggle('reduce-motion', prefersReducedMotion());
  motionListeners.forEach((listener) => listener());
}

systemMotion.addEventListener('change', applyReducedMotion);

export function getPref(p: Pref): boolean {
  try {
    return localStorage.getItem(`palasyo-${p}`) === 'on';
  } catch {
    return false;
  }
}

export function setPref(p: Pref, on: boolean) {
  try {
    localStorage.setItem(`palasyo-${p}`, on ? 'on' : 'off');
  } catch {
    /* storage unavailable */
  }
  if (p === 'reduce-motion') {
    reducedMotionOverride = on;
    applyReducedMotion();
  } else {
    document.documentElement.classList.toggle(p, on);
  }
}

export function applyPrefs() {
  for (const p of displayPrefs) {
    if (p === 'reduce-motion') {
      reducedMotionOverride = getPref(p);
      applyReducedMotion();
    } else {
      document.documentElement.classList.toggle(p, getPref(p));
    }
  }
}
