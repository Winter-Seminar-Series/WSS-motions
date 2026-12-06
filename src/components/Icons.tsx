import React from "react";

type IconName =
  | "calendar"
  | "clock"
  | "pin"
  | "screen"
  | "mic"
  | "arrow"
  | "check"
  | "file"
  | "search"
  | "people"
  | "star"
  | "globe"
  | "cap"
  | "building"
  | "spark"
  | "person"
  | "quill"
  | "bulb"
  | "chat"
  | "trophy"
  | "easel"
  | "flask"
  | "code"
  | "link";

const PATHS: Record<IconName, React.ReactNode> = {
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  screen: (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="2.5" />
      <path d="M8.5 20h7M12 16.5V20" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </>
  ),
  arrow: <path d="M4 12h15M13.5 6.5 19 12l-5.5 5.5" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  file: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <circle cx="17" cy="9.5" r="2.7" />
      <path d="M17.5 14.5a5 5 0 0 1 4.5 5" />
    </>
  ),
  star: <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8Z" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5Z" />
    </>
  ),
  cap: (
    <>
      <path d="M2.5 9.5 12 5l9.5 4.5L12 14Z" />
      <path d="M6.5 11.5v4.5c3 2.3 8 2.3 11 0v-4.5M21.5 9.5v5" />
    </>
  ),
  building: <path d="M3 21V6h9v15M12 11h9v10H3M6.5 9h2M6.5 13h2M6.5 17h2M15.5 14h2M15.5 17.5h2" />,
  spark: <path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3" />,
  // The round-table cards' name and role marks: a bust, and a quill (the feather pen of the artwork).
  person: (
    <>
      <circle cx="12" cy="7.5" r="4" fill="currentColor" />
      <path d="M4 21c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5Z" fill="currentColor" />
    </>
  ),
  quill: (
    <>
      <path d="M20 3.5C12.5 4 7 9.5 6 17.5c4.5-.5 8.5-3 10.5-6.5l-3.5.5 4.5-3C18.5 6.5 19.5 5 20 3.5Z" fill="currentColor" fillOpacity={0.35} />
      <path d="M4 20.5 13 11.5" />
    </>
  ),
  // The registration story's points (PosterReveal): new ideas, discussion, the prize, a poster, a lab, projects, joining.
  bulb: <path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.1v.1h5v-.1c0-.8.4-1.6 1.1-2.1A6 6 0 0 0 12 3Z" />,
  chat: (
    <>
      <path d="M4 4.5h10.5A1.5 1.5 0 0 1 16 6v6.5a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3H4a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 4 4.5Z" />
      <path d="M16 9h3.5A1.5 1.5 0 0 1 21 10.5V17a1.5 1.5 0 0 1-1.5 1.5H18.5V21L15 18.5h-4A1.5 1.5 0 0 1 9.5 17v-3" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 3.5h8v5.5a4 4 0 0 1-8 0Z" />
      <path d="M8 5.5H4.5a3.5 3.5 0 0 0 3.7 4.3M16 5.5h3.5a3.5 3.5 0 0 1-3.7 4.3M12 13v4M8 20.5h8M9.5 17h5v3.5h-5Z" />
    </>
  ),
  easel: (
    <>
      <rect x="3.5" y="3" width="17" height="11.5" rx="1.5" />
      <path d="M7.5 7h9M7.5 10.5h5.5M12 14.5v2.5M7.5 21l4.5-4 4.5 4" />
    </>
  ),
  flask: <path d="M9 3h6M10.3 3v6.2L4.9 18.6A1.6 1.6 0 0 0 6.3 21h11.4a1.6 1.6 0 0 0 1.4-2.4l-5.4-9.4V3M7.3 14.5h9.4" />,
  code: <path d="m8 7.5-4.5 4.5L8 16.5M16 7.5l4.5 4.5-4.5 4.5M13.5 5l-3 14" />,
  link: (
    <>
      <path d="M10 13.5a4 4 0 0 0 5.7.4l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2" />
      <path d="M14 10.5a4 4 0 0 0-5.7-.4l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" />
    </>
  ),
};

export const Icon: React.FC<{ name: IconName; size?: number; color?: string; stroke?: number; style?: React.CSSProperties }> = ({
  name,
  size = 32,
  color = "currentColor",
  stroke = 1.8,
  style,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={stroke}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ flexShrink: 0, ...style }}
  >
    {PATHS[name]}
  </svg>
);

export type { IconName };
