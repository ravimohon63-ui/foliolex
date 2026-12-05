export type SceneVisualKind = 'reading' | 'provenance' | 'thread';

export interface HomeSceneSpec {
  id: string;
  headline: string;
  visualKind: SceneVisualKind;
  ariaLabel: string;
}

export const HOME_HERO_COPY = {
  brandName: 'Folio',
  promptLine: 'Ask anything.',
  searchPlaceholder: 'Ask a question or search a topic...',
  scrollHint: 'Scroll for more',
} as const;

export const HOME_SCENES: readonly HomeSceneSpec[] = [
  {
    id: 'scene-read',
    headline: 'Read it your way',
    visualKind: 'reading',
    ariaLabel: 'Placeholder line art illustration for Read it your way',
  },
  {
    id: 'scene-source',
    headline: 'See where it came from',
    visualKind: 'provenance',
    ariaLabel: 'Placeholder line art illustration for See where it came from',
  },
  {
    id: 'scene-thread',
    headline: 'Follow the thread',
    visualKind: 'thread',
    ariaLabel: 'Placeholder line art illustration for Follow the thread',
  },
] as const;
