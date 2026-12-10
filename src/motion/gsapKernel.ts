export interface GsapBundle {
  gsap: typeof import('gsap').default;
  ScrollTrigger: typeof import('gsap/ScrollTrigger').ScrollTrigger;
  Flip: typeof import('gsap/Flip').Flip;
  SplitText: typeof import('gsap/SplitText').SplitText;
}

let bundlePromise: Promise<GsapBundle> | null = null;
let cachedBundle: GsapBundle | null = null;

/**
 * Lazy-loads GSAP core + ScrollTrigger + Flip + SplitText into an async chunk
 * so the initial Home JS bundle stays within the 150 KB gzip budget.
 */
export async function getGsap(): Promise<GsapBundle> {
  if (cachedBundle) return cachedBundle;
  if (!bundlePromise) {
    bundlePromise = Promise.all([
      import('gsap'),
      import('gsap/ScrollTrigger'),
      import('gsap/Flip'),
      import('gsap/SplitText'),
    ]).then(([gsapMod, stMod, flipMod, splitMod]) => {
      const gsap = gsapMod.default;
      const { ScrollTrigger } = stMod;
      const { Flip } = flipMod;
      const { SplitText } = splitMod;
      gsap.registerPlugin(ScrollTrigger, Flip, SplitText);
      cachedBundle = { gsap, ScrollTrigger, Flip, SplitText };
      return cachedBundle;
    });
  }
  return bundlePromise;
}

export function getCachedGsap(): GsapBundle | null {
  return cachedBundle;
}

export function refreshScrollTrigger(): void {
  if (cachedBundle) {
    cachedBundle.ScrollTrigger.refresh();
  }
}
