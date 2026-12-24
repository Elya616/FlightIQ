const paths = {
  plane: 'm22 2-7 20-4-9-9-4Z M22 2 11 13',
  home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z M9 21v-8h6v8',
  search: 'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  map: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z M9 3v15 M15 6v15',
  bag: 'M5 7h14v14H5Z M9 7V3h6v4 M8 11v6 M16 11v6',
  chart: 'M4 3v18h17 M8 16v-4 M13 16V7 M18 16v-7',
  help: 'M9 8a3 3 0 0 1 6 0c0 2-3 2-3 5 M12 17h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  arrow: 'M4 12h16 m-6-6 6 6-6 6',
  swap: 'M3 7h16 m-4-4 4 4-4 4 M21 17H5 m4-4-4 4 4 4',
  bookmark: 'M6 3h12v18l-6-4-6 4Z',
  clock: 'M12 7v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  refresh: 'M20 7V3l-3 3 M4 17v4l3-3 M20 7a9 9 0 0 0-16 2 M4 17a9 9 0 0 0 16-2',
  close: 'm6 6 12 12 M6 18 18 6',
  plus: 'M12 4v16 M4 12h16',
  check: 'm5 12 4 4L19 6',
  chevron: 'm9 5 7 7-7 7',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  info: 'M12 11v6 M12 7h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  globe: 'M2 12h20 M12 2c6 5 6 15 0 20-6-5-6-15 0-20 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  trash: 'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
  shield: 'm12 2 9 4v6c0 6-9 10-9 10S3 18 3 12V6Z m-4 10 3 3 5-6'
}
export default function Icon({ name, size = 20, className = '', ...props }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`icon ${className}`} {...props}><path d={paths[name] || paths.plane} /></svg>
}
