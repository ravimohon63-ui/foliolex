import { useId } from 'react';
import { m, useReducedMotion } from 'motion/react';

export function LineArtHero({ className }: { className?: string } = {}) {
  const rawId = useId();
  const prefersReduced = useReducedMotion();
  const filterId = `riso-hero-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <m.div
      animate={prefersReduced ? undefined : { y: [0, -7, 0] }}
      transition={
        prefersReduced
          ? undefined
          : {
              duration: 4.4,
              repeat: Infinity,
              ease: 'easeInOut',
            }
      }
      className="mx-auto w-full"
    >
      <svg
        role="img"
        aria-label="Hand-inked illustration of a vintage desk lamp leaning over an open book with a warm orange glow spilling onto the pages"
        viewBox="24 26 312 232"
        fill="none"
        className={
          className
            ? `mx-auto select-none overflow-visible ${className}`
            : 'h-[38svh] sm:h-[48svh] max-h-[435px] min-h-[220px] w-auto max-w-full mx-auto select-none overflow-visible'
        }
      >
      <defs>
        <filter
          id={filterId}
          x="-8%"
          y="-8%"
          width="116%"
          height="116%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.68"
            numOctaves="3"
            seed="17"
            result="noise"
          />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.067  0 0 0 0 0.067  0 0 0 0 0.067  0 0 0 0.22 0"
            in="noise"
            result="grain"
          />
          <feComposite operator="atop" in="grain" in2="SourceGraphic" />
        </filter>
      </defs>

      {/* Misregistered risograph fills (offset 3-4px from outlines) with feTurbulence grain */}
      <g filter={`url(#${filterId})`}>
        {/* Tan fill for heavy vintage lamp base, offset -3.5px x, +3.5px y */}
        <path
          d="M42 225 C43 207, 63 197, 89 197 C115 198, 134 208, 133 226 C132 235, 114 241, 88 240 C60 240, 41 234, 42 225 Z"
          fill="var(--tan)"
          transform="translate(-3.5, 3.5)"
        />

        {/* Tan fill for exterior dome of the lamp shade, offset -3px x, +3.5px y */}
        <path
          d="M150 61 C159 41, 180 35, 198 44 C216 53, 224 72, 225 94 C205 104, 178 107, 151 96 C145 84, 146 71, 150 61 Z"
          fill="var(--tan)"
          transform="translate(-3, 3.5)"
        />

        {/* Tan fill for the right/underside curled book pages, offset -3px x, +3.5px y */}
        <path
          d="M214 176 C239 167, 267 167, 297 175 C304 190, 310 207, 314 225 C284 217, 255 219, 226 229 C221 212, 217 194, 214 176 Z"
          fill="var(--tan)"
          transform="translate(-3, 3.5)"
        />

        {/* Orange glow cone spilling from lamp shade onto the open pages, offset +3.5px x, +4px y */}
        <path
          d="M154 98 C178 105, 202 104, 224 95 C255 130, 282 166, 304 203 C268 216, 224 222, 168 220 C152 197, 142 175, 138 156 C142 135, 148 115, 154 98 Z"
          fill="var(--orange)"
          fillOpacity="0.88"
          transform="translate(3.5, 4)"
        />

        {/* Warm orange highlight on lamp cap & bulb rim, offset +3px x, +3.5px y */}
        <path
          d="M167 45 C172 36, 183 34, 191 40 C186 46, 174 47, 167 45 Z"
          fill="var(--orange)"
          transform="translate(3, 3.5)"
        />
      </g>

      {/* Fine hand-inked hatching shadows beneath the lamp base and open book */}
      <g stroke="var(--ink)" strokeLinecap="round">
        {/* Shadow hatching under lamp base */}
        <path
          d="M34 238 L52 232 M38 243 L62 235 M45 247 L75 237 M56 249 L89 239 M70 250 L105 240 M86 249 L118 240 M103 247 L130 239 M118 244 L138 237"
          strokeWidth="0.62"
        />
        <path
          d="M41 241 L64 245 M55 244 L83 248 M73 246 L101 248"
          strokeWidth="0.5"
        />

        {/* Shadow hatching under open book */}
        <path
          d="M142 233 L161 227 M152 237 L176 229 M165 240 L194 230 M179 242 L211 231 M196 242 L227 232 M214 242 L244 231 M234 240 L264 229 M254 239 L285 227 M274 237 L304 225 M293 235 L319 224 M308 232 L326 225"
          strokeWidth="0.62"
        />
        <path
          d="M158 239 L185 242 M182 241 L215 242 M242 239 L276 237 M278 236 L309 233"
          strokeWidth="0.5"
        />
      </g>

      {/* Hand-inked outlines: Vintage desk lamp */}
      {/* Heavy weighted base (asymmetric tiered profile) */}
      <path
        d="M42 224 C42 208, 63 197, 88 197 C114 197, 134 207, 134 223 C133 234, 114 240, 88 240 C60 240, 41 234, 42 224 Z"
        stroke="var(--ink)"
        strokeWidth="0.96"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Lower base rim edge */}
      <path
        d="M43 228 C58 236, 114 237, 133 227"
        stroke="var(--ink)"
        strokeWidth="0.78"
        strokeLinecap="round"
      />
      {/* Upper tiered collar on lamp base */}
      <path
        d="M62 204 C68 191, 102 190, 111 203"
        stroke="var(--ink)"
        strokeWidth="0.86"
        strokeLinecap="round"
      />
      {/* Small toggle switch pin sticking out of base */}
      <path
        d="M107 212 C111 210, 115 208, 118 205"
        stroke="var(--ink)"
        strokeWidth="0.82"
        strokeLinecap="round"
      />
      <path
        d="M117 204 C119 203, 121 205, 119 207 C117 207, 116 205, 117 204 Z"
        stroke="var(--ink)"
        strokeWidth="0.76"
      />

      {/* Articulated lower stem rising up-left */}
      <path
        d="M84 194 C78 164, 71 134, 67 104"
        stroke="var(--ink)"
        strokeWidth="1.0"
        strokeLinecap="round"
      />
      <path
        d="M90 194 C84 164, 77 134, 73 105"
        stroke="var(--ink)"
        strokeWidth="0.85"
        strokeLinecap="round"
      />

      {/* Mid-arm brass thumb-screw joint (irregular hand-drawn nut) */}
      <path
        d="M64 98 C66 92, 74 91, 77 96 C79 102, 74 107, 68 106 C63 105, 62 101, 64 98 Z"
        stroke="var(--ink)"
        strokeWidth="0.92"
        strokeLinejoin="round"
      />
      <path
        d="M57 96 L63 98 M58 100 L64 101"
        stroke="var(--ink)"
        strokeWidth="0.78"
        strokeLinecap="round"
      />

      {/* Upper curved gooseneck leaning forward over the book */}
      <path
        d="M73 93 C89 61, 116 39, 146 37 C160 36, 171 41, 178 48"
        stroke="var(--ink)"
        strokeWidth="1.0"
        strokeLinecap="round"
      />
      <path
        d="M77 97 C93 67, 118 46, 145 43 C156 42, 166 46, 172 51"
        stroke="var(--ink)"
        strokeWidth="0.82"
        strokeLinecap="round"
      />

      {/* Small vintage socket cap at top of shade */}
      <path
        d="M167 45 C172 36, 183 34, 191 40 C193 43, 192 47, 190 49 C182 46, 173 46, 167 49 C166 47, 166 46, 167 45 Z"
        stroke="var(--ink)"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Flared vintage metal bell shade tilted toward the open book */}
      <path
        d="M167 49 C155 55, 148 69, 148 87 C148 93, 150 97, 155 99 C177 106, 203 104, 223 94 C227 91, 227 84, 225 77 C221 60, 209 47, 190 46"
        stroke="var(--ink)"
        strokeWidth="1.0"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Rolled rim & warm inner shade edge */}
      <path
        d="M153 96 C175 90, 201 89, 223 94"
        stroke="var(--ink)"
        strokeWidth="0.8"
        strokeLinecap="round"
      />
      {/* Subtle bulb tip peeking beneath rim */}
      <path
        d="M180 98 C181 104, 188 106, 193 102 C195 100, 195 98, 195 96"
        stroke="var(--ink)"
        strokeWidth="0.8"
        strokeLinecap="round"
      />

      {/* Delicate broken ink rays suggesting soft light spill */}
      <path
        d="M153 109 L147 125 M164 114 L158 136 M221 106 L236 124 M230 100 L248 117"
        stroke="var(--ink)"
        strokeWidth="0.68"
        strokeLinecap="round"
        strokeDasharray="4 4"
      />

      {/* Hand-inked outlines: Open book in 3/4 angled perspective */}
      {/* Hardcover base peeking beneath pages */}
      <path
        d="M158 223 C184 228, 208 228, 227 232 C257 222, 288 221, 319 227"
        stroke="var(--ink)"
        strokeWidth="0.96"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M159 218 L158 223 M315 222 L319 227"
        stroke="var(--ink)"
        strokeWidth="0.86"
        strokeLinecap="round"
      />

      {/* Left open page */}
      <path
        d="M137 174 C162 168, 188 170, 214 176 C218 194, 222 212, 226 229 C199 222, 177 221, 159 223 C150 206, 143 190, 137 174 Z"
        stroke="var(--ink)"
        strokeWidth="0.96"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Right open page with softly curled corner */}
      <path
        d="M214 176 C240 166, 268 166, 297 174 C304 190, 310 207, 315 224 C284 217, 255 219, 226 229"
        stroke="var(--ink)"
        strokeWidth="0.96"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Center book spine gutter & layered page thickness */}
      <path
        d="M214 176 C219 194, 223 211, 226 229"
        stroke="var(--ink)"
        strokeWidth="1.08"
        strokeLinecap="round"
      />
      <path
        d="M155 217 C177 215, 198 217, 219 223 M232 223 C257 215, 282 214, 309 219"
        stroke="var(--ink)"
        strokeWidth="0.72"
        strokeLinecap="round"
      />

      {/* Hand-drawn text lines across both illuminated pages */}
      <path
        d="M152 184 C170 181, 188 182, 205 185 M155 192 C173 190, 190 190, 207 193 M158 200 C176 198, 192 199, 209 201 M162 208 C177 206, 190 207, 202 209"
        stroke="var(--ink)"
        strokeWidth="0.74"
        strokeLinecap="round"
      />
      <path
        d="M227 183 C246 178, 266 178, 286 182 M230 191 C250 186, 269 186, 290 190 M232 199 C252 195, 272 195, 293 199 M235 207 C250 204, 266 204, 281 206"
        stroke="var(--ink)"
        strokeWidth="0.74"
        strokeLinecap="round"
      />
    </svg>
    </m.div>
  );
}
