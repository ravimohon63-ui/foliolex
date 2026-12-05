import { useId } from 'react';
import type { SceneVisualKind } from '../../design-system/scenes';

interface SceneVisualProps {
  kind: SceneVisualKind;
  ariaLabel: string;
  className?: string;
}

export function SceneVisual({
  kind,
  ariaLabel,
  className = '',
}: SceneVisualProps) {
  const rawId = useId();
  const filterId = `riso-grain-${kind}-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const seed = kind === 'reading' ? 11 : kind === 'provenance' ? 27 : 43;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox="0 0 220 160"
      fill="none"
      className={`w-52 h-38 sm:w-64 sm:h-46 mx-auto select-none overflow-visible ${className}`.trim()}
    >
      <defs>
        <filter
          id={filterId}
          x="-10%"
          y="-10%"
          width="120%"
          height="120%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.78"
            numOctaves="3"
            seed={seed}
            result="noise"
          />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.067  0 0 0 0 0.067  0 0 0 0 0.067  0 0 0 0.24 0"
            in="noise"
            result="grain"
          />
          <feComposite operator="atop" in="grain" in2="SourceGraphic" />
        </filter>
      </defs>

      {kind === 'reading' && (
        <>
          {/* Misregistered risograph fills (offset 3-4px from inked outlines) */}
          <g filter={`url(#${filterId})`}>
            {/* Tan right curled page & soft underside, offset +3.5px x, +3.5px y */}
            <path
              d="M111 45 C132 39, 156 36, 179 44 C180 68, 177 92, 174 114 C153 107, 131 109, 111 116 C110 92, 110 68, 111 45 Z"
              fill="var(--tan)"
              transform="translate(3.5, 3.5)"
            />
            {/* Tan left page inner shadow margin, offset +3px x, +4px y */}
            <path
              d="M42 46 C62 39, 86 41, 108 46 C109 70, 109 93, 108 115 C84 109, 60 108, 37 114 C39 91, 41 68, 42 46 Z"
              fill="var(--cream)"
              transform="translate(3, 4)"
            />
            {/* Orange ribbon bookmark & dog-ear corner accent, offset +4px x, +3px y */}
            <path
              d="M95 108 C94 122, 91 134, 93 145 L101 138 L109 144 C109 131, 107 119, 107 108 Z"
              fill="var(--orange)"
              transform="translate(4, 3)"
            />
            <path
              d="M158 39 C165 44, 171 49, 176 56 C168 57, 161 55, 156 53 C156 47, 157 42, 158 39 Z"
              fill="var(--orange)"
              transform="translate(3.5, 3.5)"
            />
          </g>

          {/* Hand-inked outlines: open paperback book with curled pages, dog-ear & ribbon */}
          {/* Outer back cover cradle */}
          <path
            d="M32 117 C58 111, 86 113, 109 119 C133 113, 160 111, 184 116"
            stroke="var(--ink)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M35 113 L32 117 M181 112 L184 116"
            stroke="var(--ink)"
            strokeWidth="1.35"
            strokeLinecap="round"
          />

          {/* Left page contour */}
          <path
            d="M42 46 C64 38, 88 40, 109 47 C110 71, 110 94, 109 116 C85 109, 61 108, 37 114 C38 91, 41 69, 42 46 Z"
            stroke="var(--ink)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Right page contour with folded dog-ear at top right */}
          <path
            d="M109 47 C130 40, 145 38, 160 40 L176 56 C176 77, 174 96, 173 114 C152 107, 130 109, 109 116"
            stroke="var(--ink)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Dog-ear fold flap */}
          <path
            d="M160 40 C158 46, 158 51, 157 55 C164 56, 170 55, 176 56"
            stroke="var(--ink)"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Spine crease and wispy page-edge thickness lines */}
          <path
            d="M109 47 C107 69, 108 93, 109 116"
            stroke="var(--ink)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M39 109 C61 104, 83 105, 103 110 M115 110 C134 105, 153 104, 170 109"
            stroke="var(--ink)"
            strokeWidth="1.05"
            strokeLinecap="round"
          />

          {/* Loose hand-drawn lines of prose on both pages */}
          <path
            d="M52 58 C68 55, 84 56, 97 59 M51 67 C69 65, 83 66, 96 68 M50 76 C65 74, 82 75, 95 77 M49 85 C63 83, 76 84, 88 86"
            stroke="var(--ink)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path
            d="M121 59 C133 57, 143 57, 152 59 M121 68 C136 66, 148 67, 161 69 M121 77 C135 75, 149 76, 162 78 M121 86 C133 85, 142 85, 150 87"
            stroke="var(--ink)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* Dangling cloth bookmark ribbon */}
          <path
            d="M97 114 C95 125, 93 135, 95 145 C98 142, 100 139, 102 137 C104 140, 107 142, 109 144 C109 133, 108 124, 107 115"
            stroke="var(--ink)"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M101 118 C100 125, 100 131, 101 135"
            stroke="var(--ink)"
            strokeWidth="1.0"
            strokeLinecap="round"
          />
        </>
      )}

      {kind === 'provenance' && (
        <>
          {/* Misregistered risograph fills (offset 3-4px from inked outlines) */}
          <g filter={`url(#${filterId})`}>
            {/* Tan curled parchment sheet, offset -3px x, +3.5px y */}
            <path
              d="M54 34 C86 30, 121 31, 154 35 C158 55, 159 77, 153 102 C121 97, 89 98, 56 103 C52 80, 51 56, 54 34 Z"
              fill="var(--tan)"
              transform="translate(-3.5, 3.5)"
            />
            {/* Orange scalloped wax seal & ribbon tails, offset +3.5px x, +3.5px y */}
            <path
              d="M137 83 C144 80, 152 84, 155 91 C159 98, 155 107, 147 110 C139 113, 130 109, 128 101 C125 93, 130 85, 137 83 Z"
              fill="var(--orange)"
              transform="translate(3.5, 3.5)"
            />
            <path
              d="M136 109 L131 130 L139 124 L145 131 L147 110"
              fill="var(--orange)"
              transform="translate(3.5, 3.5)"
            />
          </g>

          {/* Hand-inked outlines: curled archival scroll with scalloped wax seal & feather quill */}
          {/* Curled scroll body with ragged deckle edges */}
          <path
            d="M54 35 C87 30, 122 31, 154 35 C159 56, 158 76, 154 96 M127 101 C104 99, 80 100, 56 104 C51 82, 51 58, 54 35"
            stroke="var(--ink)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Top & bottom parchment curls */}
          <path
            d="M54 35 C47 36, 44 43, 49 47 C53 49, 57 46, 58 42"
            stroke="var(--ink)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M56 104 C50 107, 50 114, 57 115 C78 112, 102 110, 124 111"
            stroke="var(--ink)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Archival marginalia lines */}
          <path
            d="M67 51 C85 49, 104 49, 121 51 M67 61 C91 59, 114 60, 136 62 M68 71 C88 70, 107 70, 124 72 M69 81 C84 80, 99 81, 112 82"
            stroke="var(--ink)"
            strokeWidth="1.15"
            strokeLinecap="round"
          />

          {/* Irregular scalloped wax seal */}
          <path
            d="M137 83 C142 80, 148 82, 152 85 C156 89, 158 95, 155 101 C153 107, 148 110, 141 110 C134 110, 129 106, 128 100 C126 93, 131 86, 137 83 Z"
            stroke="var(--ink)"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Inner uneven stamp impression */}
          <path
            d="M139 90 C144 89, 148 92, 149 97 C148 102, 144 104, 139 103 C135 102, 134 97, 136 93 C137 91, 138 91, 139 90 Z"
            stroke="var(--ink)"
            strokeWidth="1.1"
            strokeLinecap="round"
          />

          {/* Two ribbon tails trailing beneath seal */}
          <path
            d="M136 109 C134 117, 132 124, 131 131 L139 124 L145 132 C146 124, 147 117, 147 110"
            stroke="var(--ink)"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Resting feather quill nib overlapping upper right */}
          <path
            d="M134 74 C146 56, 161 38, 181 24 C174 42, 166 57, 148 69 C143 72, 139 74, 134 74 Z"
            stroke="var(--ink)"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M126 83 L134 74 M134 74 C148 58, 162 43, 177 28"
            stroke="var(--ink)"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          {/* Tiny feather notch */}
          <path
            d="M159 41 L164 43 M168 33 L172 35"
            stroke="var(--ink)"
            strokeWidth="1.0"
            strokeLinecap="round"
          />
        </>
      )}

      {kind === 'thread' && (
        <>
          {/* Misregistered risograph fills (offset 3-4px from inked outlines) */}
          <g filter={`url(#${filterId})`}>
            {/* Tan wooden spool flanges (top & bottom), offset -3.5px x, +3px y */}
            <path
              d="M42 48 C56 41, 79 42, 92 48 C93 53, 91 57, 86 59 C71 54, 57 54, 44 59 C40 57, 40 52, 42 48 Z"
              fill="var(--tan)"
              transform="translate(-3.5, 3)"
            />
            <path
              d="M41 103 C57 98, 76 98, 91 103 C93 108, 91 113, 86 115 C71 110, 55 110, 43 115 C39 112, 39 107, 41 103 Z"
              fill="var(--tan)"
              transform="translate(-3.5, 3)"
            />
            {/* Orange wound thread body around the wooden spool, offset +3.5px x, +3.5px y */}
            <path
              d="M49 58 C61 55, 73 55, 84 58 C86 73, 86 87, 84 102 C72 99, 60 99, 49 102 C47 87, 47 73, 49 58 Z"
              fill="var(--orange)"
              transform="translate(3.5, 3.5)"
            />
            {/* Orange folded paper airplane / dart at thread end, offset +4px x, +3px y */}
            <path
              d="M148 50 L185 37 L168 72 L159 59 Z"
              fill="var(--orange)"
              transform="translate(4, 3)"
            />
          </g>

          {/* Hand-inked outlines: wooden sewing spool unwinding a looping thread to a paper dart */}
          {/* Top wooden flange */}
          <path
            d="M42 48 C57 42, 77 42, 92 48 C93 52, 91 57, 86 58 C72 54, 57 54, 44 58 C40 56, 40 52, 42 48 Z"
            stroke="var(--ink)"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Small spool spindle hole at top */}
          <path
            d="M62 49 C65 47, 70 47, 72 49 C71 51, 65 51, 62 49 Z"
            stroke="var(--ink)"
            strokeWidth="1.15"
            strokeLinecap="round"
          />

          {/* Wound thread core */}
          <path
            d="M49 58 C47 72, 47 88, 49 102 M84 58 C86 72, 86 88, 84 102"
            stroke="var(--ink)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Fine uneven wound thread texture lines */}
          <path
            d="M49 67 C60 65, 73 65, 84 67 M48 76 C61 74, 73 74, 85 76 M49 85 C60 83, 73 84, 84 85 M49 94 C60 92, 72 93, 84 94"
            stroke="var(--ink)"
            strokeWidth="1.05"
            strokeLinecap="round"
          />

          {/* Bottom wooden flange */}
          <path
            d="M44 102 C57 99, 73 99, 86 102 C92 104, 93 111, 88 114 C72 110, 56 110, 42 114 C38 111, 40 104, 44 102 Z"
            stroke="var(--ink)"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Unspooling looping ink thread */}
          <path
            d="M85 92 C101 94, 101 118, 117 119 C132 120, 134 98, 121 93 C110 89, 108 104, 120 107 C137 111, 151 87, 159 64"
            stroke="var(--ink)"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Characterful hand-inked paper dart / airplane */}
          <path
            d="M145 49 L185 37 L168 72 L159 59 L145 49 Z"
            stroke="var(--ink)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M185 37 L159 59 L160 68 L165 65"
            stroke="var(--ink)"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}
