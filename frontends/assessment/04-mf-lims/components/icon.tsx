const paths = {
  home: "M3 11l9-7 9 7v9H3z M9 20v-6h6v6",
  book: "M12 6c-3-2-6-3-9-2v15c3-1 6 0 9 2 3-2 6-3 9-2V4c-3-1-6 0-9 2z M12 6v15",
  form: "M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h6",
  inbox: "M3 12l3-7h12l3 7v8H3z M3 12h5l2 3h4l2-3h5",
  search: "M15 15l5 5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z",
  bell: "M5 10a7 7 0 0 1 14 0c0 4 1 5 2 6H3c1-1 2-2 2-6z M10 20h4",
  comment: "M3 4h18v12H9l-6 4z M7 8h10 M7 12h7",
  folder: "M3 6h7l2 3h9v11H3z",
  chart: "M3 3v17h18 M7 15v-4 M12 15V7 M17 15V5",
  send: "M3 10l18-7-7 18-3-8z M11 13l10-10",
  users: "M16 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M17 4a4 4 0 0 1 0 8 M21 21v-2a5 5 0 0 0-3-5",
  settings: "M4 6h16 M4 12h16 M4 18h16 M8 4v4 M15 10v4 M10 16v4",
  shield: "M12 3l8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6z M8 12l3 3 5-5",
  pulse: "M3 12h5l2-6 4 12 2-6h5",
  check: "M4 12l5 5L20 6",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  exit: "M12 4h8v16h-8 M15 12H3 M7 8l-4 4 4 4",
  close: "M6 6l12 12M18 6L6 18",
  person: "M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z",
  student: "M2 9l10-5 10 5-10 5z M6 11v6c3 3 9 3 12 0v-6 M22 9v7",
  arrow: "M20 12H4 M10 6l-6 6 6 6",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
