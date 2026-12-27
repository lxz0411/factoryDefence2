const paths = {
  map:'<path d="m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6 3V5"/>',
  play:'<path fill="currentColor" stroke="none" d="m6 3 15 9-15 9Z"/>',
  next:'<path fill="currentColor" stroke="none" d="M2 4v16l10-8zm10 0v16l10-8z"/>',
  pause:'<path stroke-width="4.5" stroke-linecap="butt" d="M7.5 4v16m9-16v16"/>',
  audio:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 4q8 8 0 16"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zm13 0 6 6m0-6-6 6"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M8.7 9.3a3.3 3.3 0 1 1 5.2 2.5Q12 13 12 14.2m0 3.4v.1" stroke-width="2.15"/>',
  gear:'<path d="m9.4 2-.6 2.4-2 1.2L4.3 5 1.8 9.2l1.9 1.7v2.2l-1.9 1.7L4.3 19l2.5-.6 2 1.2.6 2.4h5.2l.6-2.4 2-1.2 2.5.6 2.5-4.2-1.9-1.7v-2.2l1.9-1.7L19.7 5l-2.5.6-2-1.2-.6-2.4Z"/><circle cx="12" cy="12" r="3.5"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  shrink:'<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6m-18 0h6v6"/>',
  chevron:'<path d="m8 5 7 7-7 7"/>',
  check:'<path d="m3 12 6 6L21 6" stroke-width="2.6"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  down:'<path d="m5 9 7 7 7-7"/>',
  up:'<path d="m5 15 7-7 7 7"/>',
  upgrade:'<path d="m4 13 8-8 8 8m-16 6 8-8 8 8"/>',
  focus:'<path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="1"/>',
  watch:'<path d="M1.4 12c6.4-9.6 14.8-9.6 21.2 0-6.4 9.6-14.8 9.6-21.2 0Z"/><circle cx="12" cy="12" r="3.3"/>',
  shield:'<path fill="currentColor" fill-opacity=".14" d="m12 2 9 3.5V12c0 4-4.3 7.4-9 10-4.7-2.6-9-6-9-10V5.5Z"/><path d="m12 6 5 2v4c0 2-2.4 4-5 5.5-2.6-1.5-5-3.5-5-5.5V8z" fill="currentColor" stroke="none"/>',
  task:'<path d="M6 3h13l3 3v13H5V3m3 0v4h10V3M2 6v16h16"/><path d="m9 13 2 2 5-5"/>',
  target:'<path d="m12 1 11 11-11 11L1 12z"/><path d="m12 7 5 5-5 5-5-5z" fill="currentColor" stroke="none"/>',
  signal:'<path d="m12 2 9 5v10l-9 5-9-5V7zM7 15v-2m5 2V9m5 6V7"/>',
  bug:'<path d="m5 4 4 3-1 4-5-1-2-5 1 9 5 3 2 4 1-6h4l1 6 2-4 5-3 1-9-2 5-5 1-1-4 4-3-7 2Z" fill="currentColor" stroke-width="1.15"/><path d="m9 10 3-1 3 1-3 3z" fill="#161c26" stroke="none"/>',
  warning:'<path d="M12 2 1 21h22zm0 7v5m0 3v.2"/>',
  radar:'<circle cx="12" cy="12" r="9.5"/><path d="M17 11a5 5 0 1 1-5-4m0 5 8-9"/><circle cx="12" cy="12" r="1"/>',
  compass:'<path d="m18 4-3 11-11 4 5-11zm-9 4 6 7"/><circle cx="12" cy="12" r="10"/>',
  factory:'<path d="M2 21V10l7 4V9l7 4 1-10h4l1 18H2Zm4-4h2m3 0h2m3 0h2"/>',
  defense:'<path d="M3 18h18v3H3zm2 0 2-6h9l3 6M8 12V9h6v3m0-2 6-6 2 2-6 6M3 6l1.5 1.5M8 3v2"/>',
  tool:'<path d="M14 6a6 6 0 0 0-8-4l4 4-4 4-4-4a6 6 0 0 0 7 8l8 8 5-5-8-8z"/>',
  route:'<path d="M5 17a2.5 2.5 0 1 0 0 .1m0-2.6V9m0-3V4h5m3 0h3q5 0 5 4t-5 4h-5m-2 0q-2 6 2 6h10m-4-4 4 4-4 4"/>',
  pipe:'<path d="m2 15 10 5 10-5M2 19l10 5 10-5M3 10l9 4.5L21 10M3 7h5a4 4 0 0 1 4 4v1M12 11V9a4 4 0 0 1 4-4h5M3 5v4m18-6v4"/>',
  bend:'<path d="M4 20v-9a5 5 0 0 1 5-5h11m-5-4 5 4-5 4"/><circle cx="4" cy="20" r="2"/>',
  surface:'<path d="m2 9 10-5 10 5-10 5zm0 5 10 5 10-5M12 14v5"/>',
  overhead:'<path d="M7 3H3v4m14-4h4v4M3 17v4h4m10 0h4v-4M12 3v11m-4-4 4 4 4-4M7 17h10"/>',
  sell:'<path d="m3 19 9-9m-1-4 2-2 8 8-2 2zM9 4l3-2 11 11-2 3M4 16l3 3-3 3-3-3zm9 3h9"/>',
  repair:'<path d="M8 2h8v6h6v8h-6v6H8v-6H2V8h6z"/>',
  repeat:'<path d="m16 2 4 4-4 4M4 11V9q0-3 3-3h13M8 22l-4-4 4-4m12-1v2q0 3-3 3H4"/>',
  enter:'<path d="M21 5v10H4m5-5-5 5 5 5"/>',
  bolt:'<path fill="currentColor" stroke-width="1" d="M13 1 3 14h7L8 23l13-15h-8l3-7z"/>',
  locator:'<path d="M20 10q0 5-8 12-8-7-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  lock:'<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/>',
  grid:'<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',
  minus:'<path d="M4 12h16"/>',
  mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  save:'<path d="M3 2h15l3 4v16H3ZM7 2v7h9V2M7 22v-8h10v8"/>',
  pulse:'<path d="M1 13h5l3-8 4 14 4-11 2 5h4"/>',
  info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-5m0-4v.1" stroke-width="2.4"/>'
}
export const icon=(name,cls='')=>`<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${paths[name]||''}</svg>`

export const brand=scope=>`<svg class="brandmark" viewBox="0 0 66 56" aria-hidden="true">
 <defs><linearGradient id="planet-${scope}" x1=".2" y1="0" x2=".7" y2="1"><stop stop-color="#ebffff"/><stop offset=".6" stop-color="#68e7ff"/><stop offset="1" stop-color="#1d9ad5"/></linearGradient></defs>
 <path d="M13 34A21 21 0 0 1 48 12L44 14A19 19 0 0 0 15 30Z" fill="#8ceaff"/>
 <path d="M51 20A21 21 0 0 1 19 46L23 43Q42 51 51 20Z" fill="#37b5eb"/>
 <path d="M13 38 36 7 43 20 35 24 34 19 25 33Zm24-10 8-4 7 17-10-2z" fill="url(#planet-${scope})"/>
 <path d="M9 34Q-2 47 24 34T60 10Q60 18 33 34 4 52 3 43 2 40 9 34Z" fill="#effeff"/>
 <path d="M54 1 56 8 63 10 56 12 54 19 52 12 45 10 52 8Z" fill="#ffb354"/>
</svg>`

export const orbital=`<svg viewBox="0 0 64 64" class="orbital-logo" fill="none" aria-hidden="true">
 <circle cx="32" cy="32" r="29" stroke="currentColor" opacity=".35"/>
 <circle cx="32" cy="32" r="25" stroke="currentColor" stroke-dasharray="12 3 2 3" stroke-width="2"/>
 <g transform="rotate(26 32 32)"><path d="m29 14 2 26 5-26m-13 6 6 20-3-20m15 0-6 19 9-19" fill="currentColor"/>
 <path d="m19 41 9-2-2-4 6 3 6-3-2 5 11 4-12-1-3 6-2-6-12 2Z" fill="currentColor"/></g>
 <ellipse cx="29" cy="42" rx="15" ry="5" stroke="currentColor" stroke-width="1.6" stroke-dasharray="25 5"/>
</svg>`

// Layered vector cutaways stay crisp at all display densities.
const stockArt={
  matrix:`<path d="m24 2 19 10v19L24 42 5 31V12Z" fill="#211e45" stroke="#141533" stroke-width="2"/>
    <path d="M5 12 24 2l19 10-19 11Z" fill="#d3baff"/>
    <path d="M5 12 24 23v19L5 31Z" fill="#7151bf"/><path d="M43 12 24 23v19l19-11Z" fill="#442789"/>
    <path d="m9 13 15-8 15 8-15 8Zm0 5 13 7v12L9 29Zm30 0-13 7v12l13-8Z" fill="#36296d"/>
    <path d="m13 13 11-6 11 6-11 6Z" fill="#f5eaff"/><path d="m13 13 11-1 11 1-11 6Z" fill="#87ffff"/>
    <path d="M8 22 24 31l16-9M8 27 24 36l16-9" fill="none" stroke="#c2a0ff" stroke-width="1.6"/>
    <path d="m5 12 19 11 19-11M24 23v18" stroke="#efe2ff" stroke-width="1.7" fill="none"/>`,
  titanium:`<path d="M5 29 9 11 23 3l11 8 3 7 6 5 1 12-17 6-19-3Z" fill="#93511b"/><path d="M9 11 23 3l11 8-14 7ZM18 25l18-8 7 6-12 9Z" fill="#ffed9d"/><path d="m5 29 4-18 11 7-6 15Zm13-4 13 7-4 9-11-5Z" fill="#ffc935"/><path d="m20 18 14-7-16 14Zm11 14 12-9 1 12-17 6Z" fill="#e08f1c"/>`,
  metal:`<g stroke="#152631" stroke-width="1" stroke-linejoin="round">
    <path d="m4 28 4-10 19-8 12 4 3 12-23 11Z" fill="#4f6a84"/>
    <path d="m4 28 15 5 23-11-3-8-23 11-8-7Z" fill="#859cae"/>
    <path d="m8 18 20-9 11 5-22 10z" fill="#e5f4ff"/>
    <path d="m4 28 4-10 9 6 2 9Z" fill="#b9d1e0"/>
    <path d="m11 16 4-10 18-4 10 5 1 8-22 9z" fill="#678098"/>
    <path d="m11 16 4-10 8 5-1 13Z" fill="#adc5d7"/>
    <path d="m15 6 17-5 11 5-20 6Z" fill="#f2fbff"/>
    <path d="m12 32 4-8 18-8 10 4 2 9-22 10Z" fill="#577188"/>
    <path d="m12 32 4-8 8 4v11Z" fill="#adbeca"/><path d="m16 24 19-9 9 5-20 9Z" fill="#edfaff"/>
    <path d="m26 31 17-8" stroke="#adc8dc" stroke-width="1.5"/><path d="m28 35 5-2" stroke="#8aa7bd"/>
  </g>`,
  iron:`<path d="M2 29 7 14l11-9 11 3 4 8 8-1 6 15-11 9-25 1Z" fill="#5c281c"/>
  <path d="m5 29 3-14 12-9 8 6-7 18-11 5Z" fill="#d9521f"/><path d="m8 15 11-11 10 6-10 7Z" fill="#ffb463"/>
  <path d="m8 15 11 2-8 14-6-2Z" fill="#ff8736"/><path d="m20 17 9-7 3 9-9 10-11 2Z" fill="#a93919"/>
  <path d="m19 33 7-14 14-4 6 13-11 10-10 1Z" fill="#ce521d"/>
  <path d="m26 19 13-5 4 4-13 7Z" fill="#ffad48"/><path d="m20 33 6-14 5 6 4 13-10 1Z" fill="#f77b25"/>
  <path d="m43 18 3 11-11 9-4-13Z" fill="#9f3814"/><path d="m14 24 3-7 3 1Zm17 1-4-5 4 2 7-1Z" fill="#ffe097"/>
  <path d="m9 36 6-8 7 1 2 9-10 3Z" fill="#a93f18"/><path d="m9 36 6-8 3 6-4 6Z" fill="#ff9641"/>`,
  crystal:`<path d="m6 36-3-17 5-9 11 7L26 0l8 8-1 16 11-9 2 12-16 14Z" fill="#07649b"/>
    <path d="M4 18 8 10l8 5 4 19Z" fill="#41dcff"/><path d="m8 10 3 10-7-2Z" fill="#c8fcff"/>
    <path d="m4 18 7 2 9 16-14-3Z" fill="#098dbb"/><path d="M26 0 16 13l5 26 7-26Z" fill="#40caff"/>
    <path d="m26 0 9 8-6 30-8 1 7-26Z" fill="#0b84df"/><path d="m16 13 10-13 2 13Z" fill="#ceffff"/>
    <path d="m28 13 7-5-9-8Z" fill="#7deaff"/><path d="m16 13 5 26 2-26Z" fill="#87f7ff"/>
    <path d="m23 41 12-20 10-6-4 13Z" fill="#70edff"/><path d="m45 15 2 12-17 14h-7l18-14Z" fill="#1baeff"/>
    <path d="M5 34 8 25l11 8 3 8Z" fill="#36c4ff"/><path d="M8 25v8l14 8Z" fill="#c1ffff"/>`,
  ammo:`<g transform="rotate(24 24 22)" stroke-linejoin="round">
    ${[0,1,2].map((v)=>`<g transform="translate(${8+v*12} ${v===1?-2:1})">
      <path d="M0 12 2 6 5 1 8 6 10 12v26H0Z" fill="#734026" stroke="#241d15" stroke-width="1.3"/>
      <path d="M1 12 3 5l2-4 3 6 1 5Z" fill="#e18b34"/>
      <path d="m3 11 2-9 1 9Z" fill="#ffd79b"/>
      <path d="M0 14h10v19H0Z" fill="#c47a25"/><path d="M1 14h5v19H1Z" fill="#ffca54"/>
      <path d="M2 15h2v16H2Zm-2 20h10v2H0Z" fill="#fff4b5"/>
    </g>`).join('')}</g>`,
  power:`<path d="M24 2h18L28 17h11L10 42l7-18H7Z" fill="#0b736e" stroke="#153b3e"/>
    <path d="M23 1h17L25 17h12L9 41l9-20H7Z" fill="#4aefc0"/>
    <path d="M23 1h17L21 19 7 21Z" fill="#abffea"/><path d="M21 19 9 41l28-24Z" fill="#14c2ae"/>
    <path d="m10 40 12-19 13-3Z" fill="#6affe2"/>`
}
export const stockIcon=(id,size='')=>`<svg class="stockArt ${size}" viewBox="0 0 48 44" aria-hidden="true">${stockArt[id]}</svg>`
