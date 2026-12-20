// Original vector radio portrait, rendered at the HUD's native scale.
export const officer=`<svg class="officer" viewBox="0 0 170 188" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="hair" x1=".1" x2=".85" y2=".9">
      <stop stop-color="#6593af"/><stop offset=".3" stop-color="#324863"/><stop offset=".68" stop-color="#18223c"/><stop offset="1" stop-color="#090f21"/>
    </linearGradient>
    <linearGradient id="skin" x1=".04" x2=".93" y1=".1" y2=".37">
      <stop stop-color="#ae5d64"/><stop offset=".37" stop-color="#ec987f"/><stop offset=".76" stop-color="#ffceac"/><stop offset="1" stop-color="#ffe7c7"/>
    </linearGradient>
    <linearGradient id="coat" x1=".2" x2=".96" y2=".82">
      <stop stop-color="#ffda87"/><stop offset=".35" stop-color="#ff963a"/><stop offset="1" stop-color="#923620"/>
    </linearGradient>
    <linearGradient id="steel" x1=".2" x2=".76" y1=".04" y2=".9">
      <stop stop-color="#f3ffff"/><stop offset=".35" stop-color="#a9c6da"/><stop offset=".68" stop-color="#607995"/><stop offset="1" stop-color="#213858"/>
    </linearGradient>
    <linearGradient id="lock" x2=".68" y2="1"><stop stop-color="#99feff"/><stop offset=".5" stop-color="#32d9e8"/><stop offset="1" stop-color="#1769a1"/></linearGradient>
    <linearGradient id="iris" x2="0" y2="1"><stop stop-color="#1a222e"/><stop offset=".53" stop-color="#19677c"/><stop offset="1" stop-color="#65f6ec"/></linearGradient>
  </defs>
  <circle cx="88" cy="97" r="74" fill="#1c4863" fill-opacity=".28" stroke="currentColor" stroke-width=".8" stroke-opacity=".45"/>
  <circle cx="88" cy="97" r="69" stroke="currentColor" stroke-width="3" stroke-dasharray="1 8" opacity=".54"/>
  <path d="M135 126Q151 116 143 71L128 34 65 30 34 64Q15 112 39 124L30 134 55 132 43 144 114 146 139 138 130 135 147 134Z" fill="#0d182a" stroke="#51859e"/>
  <path d="M25 43Q13 50 14 72L8 63Q2 88 21 107L15 101Q16 129 5 138L26 129 21 140Q49 126 46 85ZM135 65Q151 53 150 78L148 100 135 103Z" fill="url(#hair)"/>
  <path d="M28 84Q6 63 22 48L17 44 48 34 68 55 56 94Z" fill="#10243b"/>
  <path d="M46 131L32 111 59 103 108 107 130 119 125 139 153 149 168 191 9 191 16 147Z" fill="#142236" stroke="#75cbd3" stroke-width="2"/>
  <path d="M68 96 108 101 109 136 121 144 101 164 65 137Z" fill="url(#skin)"/>
  <path d="M65 102 108 114 109 136 93 144 72 130Z" fill="#873f51"/>
  <path d="M84 147 103 157 127 135 136 152 110 192 74 190Z" fill="#0a1726"/>
  <path d="M44 110 24 126 43 151 7 165 0 194 101 194 97 161Z" fill="url(#steel)" stroke="#0a1a31" stroke-width="3"/>
  <path d="M28 133 18 137 32 152 9 163 2 190 61 192Z" fill="url(#coat)" stroke="#142139" stroke-width="3"/>
  <path d="M22 156 42 145 59 171 39 185Z" fill="#243950"/>
  <path d="M22 162 39 155 43 161 27 169Z" fill="#59eeff"/>
  <path d="M43 112 63 111 91 145 100 180 60 148Z" fill="#1c2a40" stroke="#0d1b30" stroke-width="2"/>
  <path d="M42 118 72 139 94 158 95 169 56 137Z" fill="url(#coat)"/>
  <path d="M48 138 82 165 96 190H69Z" fill="#0b1729"/>
  <path d="M61 153 78 167 82 176 67 166Z" fill="#60839e"/>
  <path d="M104 178 125 131 133 123 139 128 135 138 163 156 170 190H104Z" fill="url(#steel)" stroke="#142238" stroke-width="3"/>
  <path d="M137 144 160 157 170 187 144 191 126 170Z" fill="url(#coat)"/>
  <path d="M117 177 141 149 148 155 130 185 125 189 109 191Z" fill="#192e46"/>
  <path d="M123 170 136 155 139 158 127 173Z" fill="#6affff"/>
  <path d="M63 39Q100 19 131 51L133 72 130 92Q132 105 124 115L108 133Q103 139 94 135L71 121Q64 116 60 105 44 104 44 88L50 77Z" fill="url(#skin)" stroke="#411d31" stroke-width="1.8"/>
  <path d="M65 54 128 50 132 66 118 58 122 68 102 57 96 65 100 71 80 61 65 88 71 116 60 105 50 84Z" fill="#9a414c" opacity=".49"/>
  <path d="M69 99Q77 92 96 95L90 102 75 105Z" fill="#dc6d70" opacity=".46"/>
  <path d="M114 95 129 90 127 98 117 100Z" fill="#ed7c73" opacity=".38"/>
  <path d="M103 83 102.5 96 107 102 103 104" fill="#d17c69"/>
  <path d="M100 103 103 104 107 103" stroke="#903e46" stroke-width="1" stroke-linecap="round"/>
  <path d="M110 92 106 85 107 97Z" fill="#fff4d8"/>
  <g class="brows" fill="#422a3a">
    <path d="M66 72Q74 64 93 73L94 76Q77 70 66 72Z"/>
    <path d="M111 74 112 71Q127 63 132 70L125 69Z"/>
  </g>
  <g class="eyes">
    <path d="M69 82Q80 75 94 84 91 92 79 91 72 88 69 82ZM111 83Q119 74 129 80 126 91 113 88Z" fill="#fff7e5"/>
    <ellipse cx="83.5" cy="84.9" rx="6.15" ry="6.6" fill="url(#iris)"/>
    <ellipse cx="120.6" cy="83.3" rx="5.25" ry="6.1" fill="url(#iris)"/>
    <g fill="#112539"><ellipse cx="84.5" cy="83.7" rx="3" ry="4.15"/><ellipse cx="121.2" cy="82.1" rx="2.8" ry="3.65"/></g>
    <g fill="white"><circle cx="81.3" cy="82" r="2"/><circle cx="118.7" cy="80.6" r="1.8"/><circle cx="86.2" cy="88" r="1"/><circle cx="123" cy="85.7" r=".88"/></g>
    <path d="M63 78 70 80Q83 73 95 85 80 78 72 84L77 89 70 86ZM110 84Q118 73 128 78L133 75 127 84 127 81Q119 78 110 84" fill="#271c32"/>
    <path d="M78 91Q84 93 90 90M116 89Q121 90 124 88" stroke="#8a484e" stroke-width=".95"/>
  </g>
  <path d="M90 113Q96 112 102 113L110 111 105 117 98 118Z" fill="#d7746a"/>
  <path class="smile" d="M90 112Q99 116 110 111" stroke="#883846" stroke-width="1.7" stroke-linecap="round"/>
  <path class="calling" d="M91 116Q99 106 111 113L107 119Q99 122 91 116" fill="#8d3241"/>
  <path d="M99 118 101 118" stroke="#ffd9bd" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M49 94 37 68Q27 36 56 18 81 0 115 18 143 23 143 64L135 59 137 90 130 65Q117 61 110 39L112 56 100 45Q90 63 65 70L72 65Q60 77 64 101L55 94 56 111 47 105Z" fill="url(#hair)" stroke="#0d192e" stroke-width="2.1"/>
  <path d="M33 60Q25 38 54 18L45 20Q70 1 101 14 120 11 136 32 113 15 95 20 66 16 45 44Z" fill="#7db0c8"/>
  <path d="M38 38Q61 8 98 19 115 21 126 31L97 24 84 29 91 24Q57 33 40 53Z" fill="#55718c"/>
  <path d="M45 51Q62 28 95 26 66 32 52 55L39 69Z" fill="url(#lock)"/>
  <path d="M94 21Q90 54 57 71 85 63 103 29L96 35Z" fill="#25334b"/>
  <path d="M106 22Q107 52 75 65L91 48 88 47Z" fill="#46607c"/>
  <path d="M111 22Q123 54 144 54L134 47 142 46Q129 31 111 22Z" fill="#536d89"/>
  <path d="M112 24Q129 43 144 47L138 39 149 46Q140 31 113 21Z" fill="#91acc4"/>
  <path d="M39 45 34 65 43 87 51 125 54 112 62 129Q54 104 62 76L58 85 64 58Z" fill="url(#hair)"/>
  <path d="M70 49 61 55 65 54 57 61 53 85 52 54Z" fill="#34bad0"/>
  <path d="M21 54 27 52 28 25 32 22 34 53 45 60 52 94 45 112 24 106 16 76Z" fill="#0c1931" stroke="#5b91aa" stroke-width="1.6"/>
  <path d="M28 40 27 28 29 27 30 40ZM22 59 32 55 38 58 31 62 24 73Z" fill="#56fff4"/>
  <path d="M22 73 33 63 44 65 51 83 46 99 36 106 24 101 20 92Z" fill="url(#steel)"/>
  <path d="M25 76 34 69 42 71 46 84 42 97 33 100 25 92Z" fill="#112438"/>
  <ellipse cx="35.5" cy="84" rx="6.6" ry="10.6" stroke="#43e1fc" stroke-width="3"/>
  <path d="M30 84 35 78 38 85 34 90Z" fill="#85ffff"/>
  <path d="M39 100 52 114 75 118 83 116" stroke="#101d34" stroke-width="5" stroke-linejoin="round"/>
  <path d="M39 100 52 114 75 118 83 116" stroke="#829aac" stroke-width="1.7"/>
  <rect x="72" y="113" width="15" height="8" rx="4" fill="#111f31"/>
  <rect x="80" y="114" width="5" height="3" rx="1.5" fill="#8affee"/>
  <path d="M43 60 55 43 59 47 47 63Z" fill="#ffac41" stroke="#19263c" stroke-width="1.5"/>
  <path d="M131 68 130 80 128 86" stroke="#fff5d7" stroke-width="1.15"/>
</svg>`
