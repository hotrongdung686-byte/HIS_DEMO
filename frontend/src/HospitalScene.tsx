export default function HospitalScene() {
  return (
    <svg
      viewBox="0 0 500 280"
      fill="none"
      aria-hidden="true"
      className="hospital-scene"
    >
      <ellipse
        cx="272"
        cy="242"
        rx="189"
        ry="27"
        fill="#071c41"
        opacity=".14"
      />
      <path d="M82 218L235 139L432 216L282 266Z" fill="#b8e9e3" />
      <path d="M139 193V91L243 44L355 88V196L249 245Z" fill="#f0f8ff" />
      <path d="M243 44L355 88V196L243 245Z" fill="#b5d5ea" />
      <path d="M130 91L241 37L363 85L251 139Z" fill="#fff" />
      <path d="M130 91V104L251 153L363 98V85L251 139Z" fill="#cee4f2" />
      <path d="M251 139V153L363 98V85Z" fill="#93bdd8" />
      {[0, 1, 2].map((row) => (
        <g key={row}>
          {[0, 1, 2, 3].map((col) => (
            <path
              key={col}
              d={`M${150 + col * 22} ${114 + col * 9 + row * 23}v14l13 5v-14Z`}
              fill={row === 1 && col === 2 ? "#62d8c4" : "#81b8d6"}
            />
          ))}
          {[0, 1, 2].map((col) => (
            <path
              key={col}
              d={`M${268 + col * 27} ${151 - col * 13 + row * 23}v14l17-8v-14Z`}
              fill="#5b96bf"
            />
          ))}
        </g>
      ))}
      <path d="M210 201V224L241 237V214Z" fill="#235a81" />
      <path d="M249 214V237L278 223V200Z" fill="#5485a5" />
      <path d="M205 199L239 183L283 200L249 216Z" fill="#40cbb6" />
      <path
        d="M230 70V56L244 61V75L258 81V95L244 89V103L230 97V83L216 77V63Z"
        fill="#1dbda8"
      />
      <path d="M91 193V153L122 139L153 151V207L122 223Z" fill="#eef8ff" />
      <path d="M122 168L153 153V207L122 223Z" fill="#a9ccdf" />
      <path d="M84 153L118 135L160 152L125 171Z" fill="#5fd5c5" />
      <path d="M336 204V155L370 139L408 154V216L371 234Z" fill="#edf7fc" />
      <path d="M371 172L408 154V216L371 234Z" fill="#8ebfd7" />
      <path d="M330 154L367 134L415 153L376 174Z" fill="#56ccbd" />
      {[
        { x: 91, y: 221 },
        { x: 421, y: 212 },
        { x: 387, y: 245 },
      ].map(({ x, y }) => (
        <g key={x}>
          <path d={`M${x} ${y}v-29`} stroke="#54897f" strokeWidth="5" />
          <ellipse cx={x} cy={y - 34} rx="16" ry="23" fill="#46bda6" />
          <ellipse cx={x - 5} cy={y - 38} rx="10" ry="18" fill="#77ddc0" />
        </g>
      ))}
      <circle cx="390" cy="62" r="24" fill="#fff" opacity=".12" />
      <path
        d="M390 50V74M378 62H402"
        stroke="#9af4dc"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M66 104h18l7-14 10 28 8-14h17"
        stroke="#8ae9d6"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="108" cy="52" r="5" fill="#8ae9d6" />
      <circle cx="440" cy="131" r="5" fill="#8ae9d6" />
    </svg>
  );
}
