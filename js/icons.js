// One consistent inline SVG sprite for the whole app.
export const ICON_SPRITE = `
<svg xmlns="http://www.w3.org/2000/svg" class="svg-sprite" aria-hidden="true" focusable="false">
  <symbol id="i-check" viewBox="0 0 24 24"><path d="M5 12.6l4.3 4.3L19 7.2"/></symbol>
  <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
  <symbol id="i-minus" viewBox="0 0 24 24"><path d="M5 12h14"/></symbol>
  <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
  <symbol id="i-book" viewBox="0 0 24 24"><path d="M4 5.8c2.8-.7 5.4-.2 8 1.5 2.6-1.7 5.2-2.2 8-1.5v12.4c-2.8-.7-5.4-.2-8 1.5-2.6-1.7-5.2-2.2-8-1.5V5.8z"/><path d="M12 7.3v12.4"/></symbol>
  <symbol id="i-drop" viewBox="0 0 24 24"><path d="M12 3.5c3.2 4 5.2 6.8 5.2 10a5.2 5.2 0 0 1-10.4 0c0-3.2 2-6 5.2-10z"/></symbol>
  <symbol id="i-walk" viewBox="0 0 24 24"><path d="M8.6 4.2c1.8 0 3 1.8 3 4.3 0 2.1-.9 3.4-2.8 3.4S5.8 10.6 5.8 8.4c0-2.5 1-4.2 2.8-4.2zM7.2 13.8c1.7 0 2.7 1 2.7 2.4 0 1.2-.8 2-2.4 2s-2.7-.8-2.7-2c0-1.5.8-2.4 2.4-2.4zM15.4 8.2c1.8 0 3 1.8 3 4.3 0 2.1-.9 3.4-2.8 3.4s-3-1.3-3-3.5c0-2.5 1-4.2 2.8-4.2zM14 17.8c1.7 0 2.7 1 2.7 2.4 0 1.2-.8 2-2.4 2s-2.7-.8-2.7-2c0-1.5.8-2.4 2.4-2.4z"/></symbol>
  <symbol id="i-stretch" viewBox="0 0 24 24"><circle cx="12" cy="4.6" r="2.1"/><path d="M12 8.2v6.1M12 10.2L7 5.8M12 10.2l5-4.4M12 14.3l-3.6 6M12 14.3l3.6 6"/></symbol>
  <symbol id="i-meditate" viewBox="0 0 24 24"><circle cx="12" cy="5" r="2.1"/><path d="M12 8.4v4.4M12 10.4L7 12.8M12 10.4l5 2.4M7.2 14.2c1.4 2.2 3 3.3 4.8 3.3s3.4-1.1 4.8-3.3M5 19.8c2-1.5 4.3-2.2 7-2.2s5 .7 7 2.2"/></symbol>
  <symbol id="i-leaf" viewBox="0 0 24 24"><path d="M19.5 4.5C11 4.5 5.2 8.1 5.2 14.3c0 2.2.8 3.9 2.2 5.2 4.7-.2 9.2-2.4 11.4-6.7.8-1.7.7-5.1.7-8.3z"/><path d="M4.5 20c2.5-4.4 6.1-7.6 10.8-9.6"/></symbol>
  <symbol id="i-dumbbell" viewBox="0 0 24 24"><path d="M7 9v6M4 10v4M17 9v6M20 10v4M7 12h10"/></symbol>
  <symbol id="i-moon" viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 7 7 0 1 0 20 14.5z"/></symbol>
  <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.6"/><path d="M12 3.2v2M12 18.8v2M3.2 12h2M18.8 12h2M5.7 5.7l1.4 1.4M16.9 16.9l1.4 1.4M18.3 5.7l-1.4 1.4M7.1 16.9l-1.4 1.4"/></symbol>
  <symbol id="i-sunrise" viewBox="0 0 24 24"><path d="M3 19h18M7.5 15a4.5 4.5 0 0 1 9 0M12 3.5v4M5.5 7.5l2 2M18.5 7.5l-2 2M2.5 22h19"/></symbol>
  <symbol id="i-coffee" viewBox="0 0 24 24"><path d="M5 8.5h11v4.8a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V8.5zM16 9.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2M12 3.5v2M5 21h12"/></symbol>
  <symbol id="i-pen" viewBox="0 0 24 24"><path d="M4.5 19.5l1-4.4L16.2 4.4a2.1 2.1 0 0 1 3 0l.4.4a2.1 2.1 0 0 1 0 3L8.9 18.5l-4.4 1zM14.3 6.3l3.4 3.4"/></symbol>
  <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 20s-7-4.3-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.7-7 10-7 10z"/></symbol>
  <symbol id="i-apple" viewBox="0 0 24 24"><path d="M12 8c-3-2-7 0-7 4.5 0 3.5 2.5 7.5 5 7.5 1 0 1.4-.5 2-.5s1 .5 2 .5c2.5 0 5-4 5-7.5C19 8 15 6 12 8zM12 8c0-2 1-3.5 3-4.5"/></symbol>
  <symbol id="i-music" viewBox="0 0 24 24"><path d="M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"/></symbol>
  <symbol id="i-code" viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16"/></symbol>
  <symbol id="i-calendar" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/></symbol>
  <symbol id="i-chart" viewBox="0 0 24 24"><path d="M4 19.5V12M10 19.5V5M16 19.5v-8.5M21 19.5H3"/></symbol>
  <symbol id="i-journal" viewBox="0 0 24 24"><rect x="5" y="3.5" width="14" height="17" rx="3"/><path d="M9 8.5h6M9 12.5h6M9 16.5h3.5"/></symbol>
  <symbol id="i-settings" viewBox="0 0 24 24"><path d="M4 7h8M17 7h3M4 17h3M12 17h8"/><circle cx="14.5" cy="7" r="2.4"/><circle cx="9.5" cy="17" r="2.4"/></symbol>
  <symbol id="i-search" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="M16 16l4.8 4.8"/></symbol>
  <symbol id="i-bell" viewBox="0 0 24 24"><path d="M6 17v-6a6 6 0 0 1 12 0v6l1.8 2H4.2L6 17zM10 21h4"/></symbol>
  <symbol id="i-flame" viewBox="0 0 24 24"><path d="M12 3c1.2 3 4.5 4.8 4.5 8.8A4.5 4.5 0 0 1 12 16.3a4.5 4.5 0 0 1-4.5-4.5c0-1.2.4-2.2 1.2-3.2.3 1.2 1 1.8 1.7 2 0-2.8.6-5 1.6-7.6z"/><path d="M12 21c1.7 0 3-1 3-2.5 0-1.4-1.3-2.2-3-3.5-1.7 1.3-3 2.1-3 3.5 0 1.5 1.3 2.5 3 2.5z"/></symbol>
  <symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></symbol>
  <symbol id="i-cloud" viewBox="0 0 24 24"><path d="M7.5 18.5h9.2a4 4 0 0 0 .7-7.9 5.6 5.6 0 0 0-10.8 1.2 3.4 3.4 0 0 0 .9 6.7z"/><path d="M9.5 13.2l2 2 3.2-3.4"/></symbol>
  <symbol id="i-cloudOff" viewBox="0 0 24 24"><path d="M7.5 18.5h9.2a4 4 0 0 0 2.7-6.9M14.5 8.4A5.6 5.6 0 0 0 6.6 11.8 3.4 3.4 0 0 0 7.5 18.5M4 4l16 16"/></symbol>
  <symbol id="i-arrowRight" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
  <symbol id="i-arrowLeft" viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></symbol>
  <symbol id="i-chevronRight" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></symbol>
  <symbol id="i-chevronLeft" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></symbol>
  <symbol id="i-chevronDown" viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></symbol>
  <symbol id="i-trash" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/></symbol>
  <symbol id="i-edit" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></symbol>
  <symbol id="i-pause" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></symbol>
  <symbol id="i-play" viewBox="0 0 24 24"><path d="M7 4l13 8-13 8V4z"/></symbol>
  <symbol id="i-archive" viewBox="0 0 24 24"><path d="M4 8h16v12H4zM3 4h18v4H3zM9 12h6"/></symbol>
  <symbol id="i-restore" viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 5v4h4M12 8v4l3 2"/></symbol>
  <symbol id="i-more" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-undo" viewBox="0 0 24 24"><path d="M9 7L4 12l5 5M4 12h9a6 6 0 0 1 6 6v1"/></symbol>
  <symbol id="i-download" viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></symbol>
  <symbol id="i-upload" viewBox="0 0 24 24"><path d="M12 16V5M7 9l5-5 5 5M5 20h14"/></symbol>
  <symbol id="i-share" viewBox="0 0 24 24"><path d="M12 15V4M8 8l4-4 4 4M5 12v7h14v-7"/></symbol>
  <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></symbol>
  <symbol id="i-target" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-repeat" viewBox="0 0 24 24"><path d="M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3"/></symbol>
  <symbol id="i-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/></symbol>
  <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4"/></symbol>
  <symbol id="i-grip" viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.4" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-note" viewBox="0 0 24 24"><path d="M6 4h12v16H6zM9 9h6M9 13h4"/></symbol>
  <symbol id="i-list" viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></symbol>
  <symbol id="i-command" viewBox="0 0 24 24"><path d="M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6z"/></symbol>
  <symbol id="i-database" viewBox="0 0 24 24"><ellipse cx="12" cy="5.5" rx="7.5" ry="3"/><path d="M4.5 5.5v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6M4.5 11.5v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6"/></symbol>
  <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c1.2-3.4 4-5.2 7.5-5.2s6.3 1.8 7.5 5.2"/></symbol>
  <symbol id="i-filter" viewBox="0 0 24 24"><path d="M4 5h16l-6 8v6l-4-2v-4L4 5z"/></symbol>
  <symbol id="i-external" viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/></symbol>
  <symbol id="i-checkCircle" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.5 2.5 4.9-5.2"/></symbol>
  <symbol id="i-circle" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/></symbol>
  <symbol id="i-xCircle" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/></symbol>
  <symbol id="i-flag" viewBox="0 0 24 24"><path d="M6 21V4M6 5h11l-2 4 2 4H6"/></symbol>
  <symbol id="i-sprout" viewBox="0 0 24 24"><path d="M12 21v-8M12 13c0-4 2.8-6.8 7-7 0 4.2-2.8 7-7 7zM12 15c0-3.2-2.2-5.5-5.8-5.8 0 3.4 2.3 5.8 5.8 5.8z"/></symbol>
  <defs>
    <linearGradient id="mascotFlame" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="#FFF09A"/><stop offset="38%" stop-color="#FFC64D"/>
      <stop offset="76%" stop-color="#FF8B25"/><stop offset="100%" stop-color="#F46A12"/>
    </linearGradient>
    <linearGradient id="mascotBody" x1="15%" y1="0%" x2="85%" y2="100%">
      <stop offset="0%" stop-color="#FFFCF4"/><stop offset="62%" stop-color="#FFF6E6"/><stop offset="100%" stop-color="#F3D8B7"/>
    </linearGradient>
    <g id="mascot">
      <path d="M102 102c0-9 3-15 7-21" fill="none" stroke="#2A211B" stroke-width="6" stroke-linecap="round"/>
      <path d="M105 15c15 21 33 35 29 63-3 21-18 33-34 33-19 0-33-13-33-33 0-17 10-27 17-45 3 12 8 18 12 22-1-15 2-28 9-40z" fill="url(#mascotFlame)" stroke="#2A211B" stroke-width="6.5" stroke-linejoin="round"/>
      <path d="M101 62c8 12 15 19 12 31-2 9-12 11-19 5-7-6-2-17 2-23 2 5 4 6 6 1-1-6-1-10-1-14z" fill="#FFEE9C"/>
      <path d="M51 106c0-7 6-11 15-10 10 2 20-1 31-2 13-1 25 2 36 1 9-1 17 3 17 11l1 73c0 21-21 31-51 31s-49-10-49-31z" fill="url(#mascotBody)" stroke="#2A211B" stroke-width="6.5" stroke-linejoin="round"/>
      <path d="M51 108c15 9 31 6 45 2 15 4 33 10 53 0" fill="none" stroke="#2A211B" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M74 112c1 14 9 15 11 3" fill="#FFF8EA" stroke="#2A211B" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round"/>
      <ellipse cx="84" cy="156" rx="6.4" ry="8.4" fill="#2A211B"/><ellipse cx="117" cy="156" rx="6.4" ry="8.4" fill="#2A211B"/>
      <circle cx="86.3" cy="152.8" r="2.1" fill="#fff"/><circle cx="119.3" cy="152.8" r="2.1" fill="#fff"/>
    </g>
    <g id="mascotMono" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
      <path d="M105 15c15 21 33 35 29 63-3 21-18 33-34 33-19 0-33-13-33-33 0-17 10-27 17-45 3 12 8 18 12 22-1-15 2-28 9-40z" stroke-width="7"/>
      <path d="M101 62c8 12 15 19 12 31-2 9-12 11-19 5-7-6-2-17 2-23 2 5 4 6 6 1-1-6-1-10-1-14z" stroke-width="4.5"/>
      <path d="M51 106c0-7 6-11 15-10 10 2 20-1 31-2 13-1 25 2 36 1 9-1 17 3 17 11l1 73c0 21-21 31-51 31s-49-10-49-31z" stroke-width="7"/>
      <path d="M51 108c15 9 31 6 45 2 15 4 33 10 53 0" stroke-width="6"/>
      <path d="M74 112c1 14 9 15 11 3" stroke-width="6"/>
      <ellipse cx="84" cy="156" rx="6.4" ry="8.4" fill="currentColor" stroke="none"/><ellipse cx="117" cy="156" rx="6.4" ry="8.4" fill="currentColor" stroke="none"/>
    </g>
  </defs>
</svg>`;

const FALLBACK = 'target';
const iconNames = new Set([...ICON_SPRITE.matchAll(/<symbol id="i-([^"]+)"/g)].map((m) => m[1]));

export function iconSvg(name, className = '') {
  const safe = iconNames.has(name) ? name : FALLBACK;
  return `<svg class="ic ${className}" aria-hidden="true" focusable="false"><use href="#i-${safe}"></use></svg>`;
}

export function hasIcon(name) {
  return iconNames.has(name);
}
