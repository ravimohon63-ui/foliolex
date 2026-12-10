import { fetchWikipediaOutcome, fetchWikipediaSummaryOutcome } from '../services/wikipedia';
import { isMotionOkSnapshot } from './hooks';

export type PressTransitionKind = 'press' | 'fade' | 'none';
export type SharedElementKind = 'title' | 'hero' | 'card' | 'mark';

type CurtainListener = (phase: 'idle' | 'in' | 'out') => void;
const curtainListeners = new Set<CurtainListener>();

export function subscribePressCurtain(listener: CurtainListener): () => void {
  curtainListeners.add(listener);
  return () => {
    curtainListeners.delete(listener);
  };
}

function emitCurtainPhase(phase: 'idle' | 'in' | 'out') {
  for (const listener of curtainListeners) {
    listener(phase);
  }
}

interface ViewTransitionObject {
  finished: Promise<void>;
  ready: Promise<void>;
  updateCallbackDone: Promise<void>;
  skipTransition?: () => void;
}

type DocumentWithVT = Omit<Document, 'startViewTransition'> & {
  startViewTransition?: (
    arg: (() => void) | { update: () => void; types?: string[] },
  ) => ViewTransitionObject;
};

let activeTransition: ViewTransitionObject | null = null;
const armedElements = new Set<HTMLElement>();

export function viewTransitionNameFor(kind: SharedElementKind, _id?: string): string {
  switch (kind) {
    case 'title':
      return 'folio-title';
    case 'hero':
      return 'folio-hero';
    case 'mark':
      return 'folio-mark';
    case 'card':
    default:
      return 'folio-title';
  }
}

export function clearArmedTransitionNames(): void {
  for (const el of armedElements) {
    el.style.viewTransitionName = '';
  }
  armedElements.clear();
}

/**
 * Sets inline viewTransitionName on a clicked source element right before
 * navigation and guarantees cleanup even on skip/abort/error.
 */
export function armSharedTransitionSource(
  element: HTMLElement | null | undefined,
  kind: SharedElementKind,
  id?: string,
): void {
  clearArmedTransitionNames();
  if (!element || !isMotionOkSnapshot()) return;
  element.style.viewTransitionName = viewTransitionNameFor(kind, id);
  armedElements.add(element);
}

/**
 * Performs route DOM swap immediately (never waits > 350ms or blocks data fetch)
 * using native View Transitions with types when available, or PressCurtain fallback.
 */
export function navigateWithTransition(
  kind: PressTransitionKind,
  updateDom: () => void,
): void {
  if (typeof document === 'undefined') {
    updateDom();
    return;
  }

  const effectiveKind: PressTransitionKind =
    !isMotionOkSnapshot() || document.visibilityState === 'hidden' ? 'none' : kind;

  if (activeTransition?.skipTransition) {
    try {
      activeTransition.skipTransition();
    } catch {
      // Ignore already-finished transitions
    }
    activeTransition = null;
  }

  if (effectiveKind === 'none') {
    clearArmedTransitionNames();
    emitCurtainPhase('idle');
    updateDom();
    return;
  }

  const doc = document as DocumentWithVT;

  if (typeof doc.startViewTransition === 'function') {
    if (effectiveKind === 'press') {
      emitCurtainPhase('in');
    }

    let vt: ViewTransitionObject;
    try {
      vt = doc.startViewTransition({
        update: updateDom,
        types: [effectiveKind],
      });
    } catch {
      vt = doc.startViewTransition(updateDom);
    }

    activeTransition = vt;
    const cleanupTimer = window.setTimeout(() => {
      clearArmedTransitionNames();
      emitCurtainPhase('idle');
    }, 650);

    Promise.resolve(vt.ready)
      .then(() => {
        if (effectiveKind === 'press') emitCurtainPhase('out');
      })
      .catch(() => {
        emitCurtainPhase('idle');
      });

    Promise.resolve(vt.finished)
      .catch(() => undefined)
      .finally(() => {
        window.clearTimeout(cleanupTimer);
        if (activeTransition === vt) {
          activeTransition = null;
        }
        clearArmedTransitionNames();
        emitCurtainPhase('idle');
      });
    return;
  }

  // Fallback for browsers without startViewTransition: two-pass PressCurtain
  if (effectiveKind === 'press') {
    emitCurtainPhase('in');
    window.setTimeout(() => {
      updateDom();
      clearArmedTransitionNames();
      emitCurtainPhase('out');
      window.setTimeout(() => emitCurtainPhase('idle'), 320);
    }, 180);
  } else {
    updateDom();
    clearArmedTransitionNames();
  }
}

// Prefetch tracking on pointerenter / focus (>= 120ms) or touchstart
const prefetchedTitles = new Set<string>();
const pendingPrefetchTimers = new WeakMap<EventTarget, number>();

export function prefetchArticle(title: string): void {
  const cleaned = title.trim();
  if (!cleaned) return;
  const key = cleaned.toLowerCase();
  if (prefetchedTitles.has(key)) return;
  prefetchedTitles.add(key);

  // Dynamic import ArticlePage chunk + warm Wikipedia caches via existing services
  void import('../components/ArticlePage').catch(() => undefined);
  void fetchWikipediaSummaryOutcome(cleaned).catch(() => undefined);
  void fetchWikipediaOutcome(cleaned).catch(() => undefined);
}

export function scheduleArticlePrefetch(target: EventTarget, title: string): void {
  cancelScheduledArticlePrefetch(target);
  const timer = window.setTimeout(() => {
    prefetchArticle(title);
  }, 120);
  pendingPrefetchTimers.set(target, timer);
}

export function cancelScheduledArticlePrefetch(target: EventTarget): void {
  const existing = pendingPrefetchTimers.get(target);
  if (existing !== undefined) {
    window.clearTimeout(existing);
    pendingPrefetchTimers.delete(target);
  }
}

export function bindArticlePrefetch(title: string) {
  return {
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) =>
      scheduleArticlePrefetch(e.currentTarget, title),
    onFocus: (e: React.FocusEvent<HTMLElement>) =>
      scheduleArticlePrefetch(e.currentTarget, title),
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) =>
      cancelScheduledArticlePrefetch(e.currentTarget),
    onBlur: (e: React.FocusEvent<HTMLElement>) =>
      cancelScheduledArticlePrefetch(e.currentTarget),
    onTouchStart: () => prefetchArticle(title),
  };
}
