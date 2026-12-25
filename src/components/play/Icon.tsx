const PATHS = {
  play: <path d="M7 4.5v15l13-7.5z" />,
  pause: <path d="M6 5h4.5v14H6zM13.5 5H18v14h-4.5z" />,
  replay: <path d="M12 4a8 8 0 1 1-7.7 10.2l2.9-.8A5 5 0 1 0 12 7h-1v3.5L5 5.8 11 1v3z" />,
  back: <path d="M15.5 3.5 18 6l-6 6 6 6-2.5 2.5L7 12z" />,
  forward: <path d="M8.500 3.5 6 6l6 6-6 6 2.5 2.5L17 12z" />,
  timer: <path d="M9 1h6v2.500H9zM12 5a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm-1.200 4v6h2.400V9z" />,
  overview: <path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z" />,
  fullscreen: <path d="M3 3h7v3H6v4H3zm11 0h7v7h-3V6h-4zM3 14h3v4h4v3H3zm15 0h3v7h-7v-3h4z" />,
  help: <path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1.300 14v3h2.600v-3zM8 9.500h2.700c.1-2 2.700-1.800 2.600-.1 0 1.300-2.600 1.800-2.600 4.600h2.500c0-2 2.800-2.400 2.800-4.800C16 4.800 8.200 4.600 8 9.500z" />,
  music: <path d="M9 3 21 1v15.500a3.500 3.500 0 1 1-2.500-3.400V6L11.500 7.200v11.300a3.500 3.500 0 1 1-2.500-3.400z" />,
  film: <path d="M3 10h18v11H3zM2.500 5.800 19.800 1.500l1 4L3.500 9.800zm4.300-1.100 1.700 3.800 2.500-.6-1.700-3.800zm6.300-1.600 1.700 3.800 2.500-.6-1.700-3.800z" />,
  swap: <path d="M15 2l7 5.500-7 5.500V9.500H4v-4h11zM9 11v3.500h11v4H9V22l-7-5.500z" />,
  crown: <path d="M1.500 6 7 10.500 12 3l5 7.500L22.500 6 20 17H4zM4 18.500h16V21H4z" />,
  scores: <path d="M3 12h5v9H3zM9.500 4h5v17h-5zM16 9h5v12h-5z" />,
  close: <path d="M5.500 3 12 9.500 18.500 3 21 5.500 14.500 12l6.500 6.500-2.500 2.500-6.500-6.500L5.500 21 3 18.500 9.500 12 3 5.500z" />,
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}
