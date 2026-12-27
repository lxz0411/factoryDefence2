// Draw the four characters on the same 100-unit grid. Diagonal terminals
// carry the cut on the armour panels through to the lettering.
export const wordmark=`<svg viewBox="-3 -4 441 112" aria-hidden="true" class="wordmark">
  <defs>
    <linearGradient id="titleIce" x1="0" y1="0" x2=".06" y2="1">
      <stop stop-color="#fff"/><stop offset=".56" stop-color="#f3fbff"/><stop offset="1" stop-color="#9ac1dc"/>
    </linearGradient>
    <linearGradient id="titleBlue" x1="0" y1="0" x2=".06" y2="1">
      <stop stop-color="#d4ffff"/><stop offset=".52" stop-color="#84eefe"/><stop offset="1" stop-color="#31aee2"/>
    </linearGradient>
    <g id="orbitType" transform="translate(20 1) skewX(-10)">
      <g fill="url(#titleIce)">
        <path d="M3 20h9l2 30H5zm12-15h13v22l10-10v14L28 42v4c0 12 4 20 10 26l-5 15-11-14C18 85 10 94 0 100V82c12-10 15-23 15-39z"/>
        <path fill-rule="evenodd" d="M41 6h58v38H81c3 9 10 15 20 18v14C84 72 73 62 68 44H55c-1 22-6 39-20 56l-8-10c10-14 14-27 14-53zM55 18v14h30V18Z"/>
        <path d="M59 54l19 8v12l-19-8zm-9 20 41 13v13L50 87z"/>
        <g transform="translate(106)">
          <path fill-rule="evenodd" d="M9 5h85v40H9zM24 15v5h55v-5zm0 14v6h55v-6z"/>
          <path d="M12 49h15l-2 5h20v-6h15v6h34v11H60v6h30v10H60v6h40v12H1V87h44v-6H15V71h30v-6H20l-3 4H1z"/>
        </g>
      </g>
      <g fill="url(#titleBlue)" transform="translate(213)">
        <path d="M4 6h37v12L31 42c7 7 10 14 10 23 0 13-5 19-17 19h-4V71h3c4 0 5-2 5-7 0-7-4-14-10-19l10-27H17v74l-13 9z"/>
        <path d="M58 2h16l6 11H65zM44 16h57v13H65v11h33l-2 42q-1 17-17 17H64l-4-13h16q6 0 6-7l1-26H64c-2 21-11 36-30 48V85c13-10 17-23 17-45V29h-7z"/>
        <g transform="translate(106)">
          <path d="M20 3h15L17 33l7-1 6-10h14L20 61l18-4-2 13L2 78V66l14-22L3 46V34zM2 84l34-8v12L2 97z"/>
          <path d="M42 23l16-2-1-18h14l1 16 26-4v12l-25 4 2 12 25-4v12l-23 4 3 11c4-3 7-7 9-11h13c-4 8-9 15-16 21 4 6 10 8 16 5v14c-11 4-20 0-27-10-10 7-21 12-35 15V87c10-3 20-7 29-13l-5-17-25 4V49l23-4-2-12-18 3zM76 3h14l6 9-13 2z"/>
        </g>
      </g>
    </g>
  </defs>
  <use href="#orbitType" opacity=".27" transform="translate(-1 3)"/>
  <use href="#orbitType"/>
  <path fill="#ffb450" d="M215 1l2 10 10 2-11 3-5 11-1-10-12-2 13-3z"/>
</svg>`
