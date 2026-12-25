import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

const base = (size = 24, props: P) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  ...props,
})

export const IconHome = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-8.5Z" />
  </svg>
)
export const IconRepeat = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M19.9 13A8 8 0 1 1 17.7 6.3L20 8.5" />
    <path d="M20 4v4.5h-4.5" />
  </svg>
)
export const IconNews = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M17 5H5a1 1 0 0 0-1 1v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9h-3V5Z" />
    <path d="M17 9v9a2 2 0 0 0 2 2M7.5 8.5h6v3.5h-6zM7.5 15h6M7.5 17.5h6" />
  </svg>
)
export const IconTrophy = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M7.5 4h9v6a4.5 4.5 0 0 1-9 0V4ZM7.5 6H4.5a3 3 0 0 0 3 4M16.5 6h3a3 3 0 0 1-3 4M12 14.5V18M8.5 20.5h7l-1-2.5h-5l-1 2.5Z" />
  </svg>
)
export const IconUser = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="10" r="3" />
    <path d="M6.2 18.4a6.5 6.5 0 0 1 11.6 0" />
  </svg>
)
export const IconClose = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M5 5l14 14M19 5 5 19" />
  </svg>
)
export const IconEye = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)
export const IconEyeOff = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-2.6 3.3M6.5 7.4A16.4 16.4 0 0 0 2.5 12S6 18 12 18a9 9 0 0 0 4-.9M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </svg>
)
export const IconChevron = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="m6 9 6 6 6-6" />
  </svg>
)
export const IconUserField = ({ size, ...p }: P) => (
  <svg {...base(size, p)} fill="#9a9a9a" stroke="none">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20a8 8 0 0 1 16 0H4Z" />
  </svg>
)
export const IconSchool = ({ size, ...p }: P) => (
  <svg {...base(size, p)} stroke="#9a9a9a">
    <path d="M2.5 9 12 4.5 21.5 9 12 13.5 2.5 9ZM6.5 11v5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-5M21.5 9v5" />
  </svg>
)
export const IconSend = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M21 3 3 10.5l7.5 3L21 3Zm0 0-7.5 18-3-7.5" />
  </svg>
)
export const IconArrowIn = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M17 7 7 17M15 17H7V9" />
  </svg>
)
export const IconArrowOut = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M7 17 17 7M9 7h8v8" />
  </svg>
)
export const IconReload = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M19.9 13A8 8 0 1 1 17.7 6.3L20 8.5M20 4v4.5h-4.5" />
  </svg>
)
export const IconPlay = ({ size, ...p }: P) => (
  <svg {...base(size, p)} stroke="none" fill="currentColor">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.2-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5Z" />
  </svg>
)
export const IconCheck = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
)
export const IconLogout = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 16l-4-4 4-4M5 12h10" />
  </svg>
)
export const IconClock = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
)
export const IconTask = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M8 4.5H6a1.5 1.5 0 0 0-1.5 1.5v13A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5V6A1.5 1.5 0 0 0 18 4.5h-2M8.5 3h7v3.5h-7zM8.5 13.5l2.5 2.5 4.5-5" />
  </svg>
)
export const IconCards = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M4 9.5A1.5 1.5 0 0 1 5.5 8h10A1.5 1.5 0 0 1 17 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 4 18.5v-9ZM7.5 8V5.5A1.5 1.5 0 0 1 9 4h9.500A1.5 1.5 0 0 1 20 5.500V14a1.5 1.5 0 0 1-1.500 1.500H17M7.500 14h6" />
  </svg>
)
export const IconBack = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="m15 5-7 7 7 7" />
  </svg>
)
export const IconChevronRight = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="m9 5 7 7-7 7" />
  </svg>
)
export const IconPause = ({ size, ...p }: P) => (
  <svg {...base(size, p)} stroke="none" fill="currentColor">
    <rect x="6.5" y="5" width="4" height="14" rx="1.2" />
    <rect x="13.5" y="5" width="4" height="14" rx="1.2" />
  </svg>
)
// назад / вперёд на 5 секунд (стрелки по кругу, как в макете)
export const IconRewind = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M4.1 13A8 8 0 1 0 6.3 6.3L4 8.5" />
    <path d="M4 4v4.5h4.5" />
  </svg>
)
export const IconForward = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M19.9 13A8 8 0 1 1 17.7 6.3L20 8.5" />
    <path d="M20 4v4.5h-4.5" />
  </svg>
)
export const IconLock = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    <path d="M12 14.5v2" />
  </svg>
)
export const IconCrown = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M4 8.5 8 12l4-6 4 6 4-3.5-1.5 9.5h-13L4 8.5Z" />
    <path d="M6 20.5h12" />
  </svg>
)
