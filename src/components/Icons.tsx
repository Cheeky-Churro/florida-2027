/** Icone disegnate a mano, tratto 2px, griglia 24. */
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 22): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
});

export const IconCar = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M5 17h14v-4.5l-2-5H7l-2 5z" />
    <path d="M5 12.5h14" />
    <circle cx="8" cy="17.5" r="1.6" />
    <circle cx="16" cy="17.5" r="1.6" />
  </svg>
);
export const IconWalk = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <circle cx="13" cy="4.5" r="1.8" />
    <path d="M10 21l2.2-6.5L15 17v4M9 11.5l3-3.5 3 3 2.5 1M12.2 14.5L11 9" />
  </svg>
);
export const IconNavigate = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M12 2.8l7.5 18.4L12 17l-7.5 4.2z" fill="currentColor" stroke="none" />
  </svg>
);
export const IconPin = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </svg>
);
export const IconCheck = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M4.5 12.5l4.5 4.5L19.5 6.5" />
  </svg>
);
export const IconBed = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 00-3-3h-7v6" />
    <circle cx="7" cy="11" r="1.8" />
  </svg>
);
export const IconPlane = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M10.5 3.5c0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5v6l7 4v2l-7-2v4.5l2.2 1.7V21L12 20l-3.7 1v-1.8l2.2-1.7V13l-7 2v-2l7-4z" />
  </svg>
);
export const IconChevron = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M6 9l6 6 6-6" />
  </svg>
);
export const IconArrowLeft = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);
export const IconArrowRight = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);
export const IconAlert = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M12 3.5l9.5 16.5h-19z" />
    <path d="M12 10v4.5M12 17.4v.1" />
  </svg>
);
export const IconExternal = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" />
  </svg>
);
export const IconInfo = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5.5M12 7.6v.1" />
  </svg>
);
export const IconMap = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6z" />
    <path d="M9 4v14M15 6v14" />
  </svg>
);
export const IconList = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1" fill="currentColor" />
    <circle cx="4.5" cy="12" r="1" fill="currentColor" />
    <circle cx="4.5" cy="18" r="1" fill="currentColor" />
  </svg>
);

/** SVG come stringa, per i marker Leaflet (divIcon). */
export const PLANE_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10.5 3.5c0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5v6l7 4v2l-7-2v4.5l2.2 1.7V21L12 20l-3.7 1v-1.8l2.2-1.7V13l-7 2v-2l7-4z"/></svg>';
