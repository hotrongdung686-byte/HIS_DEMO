type Kind =
  | "booking"
  | "appointments"
  | "results"
  | "prescriptions"
  | "bills"
  | "profile";

function Person({
  x,
  y,
  coat = false,
  color = "#6c73c8",
}: {
  x: number;
  y: number;
  coat?: boolean;
  color?: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-21 58Q-25 20 0 21Q25 20 21 58Z" fill={coat ? "#fff" : color} />
      <path d="M-6 19V28Q0 35 6 28V19" fill="#e7a886" />
      <ellipse cy="7" rx="13" ry="16" fill="#f4c4a4" />
      <path d="M-13 6Q-19-15 0-15Q18-16 14 7L8-3Q-7 2-9-3Z" fill="#343b67" />
      <path
        d="M-11 59L-13 83M11 59L14 83"
        stroke="#3c4779"
        strokeWidth="10"
        strokeLinecap="round"
      />
      {coat && (
        <>
          <path
            d="M-7 29L0 44L7 29M0 44V58"
            fill="none"
            stroke="#c9dce7"
            strokeWidth="2"
          />
          <path
            d="M-12 29V39Q-12 50-4 50Q3 50 3 43"
            fill="none"
            stroke="#4c6a8a"
            strokeWidth="2"
          />
          <circle cx="3" cy="43" r="3" fill="#4c6a8a" />
          <path d="M11 38V48M6 43H16" stroke="#ed7b89" strokeWidth="3" />
        </>
      )}
    </g>
  );
}

export default function PortalIllustration({ kind }: { kind: Kind }) {
  return (
    <svg viewBox="0 0 360 170" fill="none" aria-hidden="true" focusable="false">
      <circle cx="305" cy="25" r="71" fill="#fff" opacity=".2" />
      <circle cx="45" cy="146" r="88" fill="#fff" opacity=".18" />
      <path
        d="M38 145H324"
        stroke="#6298af"
        strokeWidth="3"
        strokeLinecap="round"
        opacity=".35"
      />
      <path
        d="M39 35V49M32 42H46M319 87V99M313 93H325"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
        opacity=".8"
      />
      {kind === "booking" && (
        <>
          <rect x="127" y="30" width="112" height="103" rx="12" fill="#fff" />
          <path
            d="M127 43Q127 30 140 30H226Q239 30 239 43V58H127Z"
            fill="#7881d8"
          />
          <path
            d="M151 23V39M215 23V39"
            stroke="#414b8a"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3].map((col) => (
              <rect
                key={`${row}-${col}`}
                x={145 + col * 22}
                y={72 + row * 17}
                width="10"
                height="8"
                rx="2"
                fill={row === 1 && col === 2 ? "#f39b9e" : "#e2e7f3"}
              />
            )),
          )}
          <Person x={85} y={60} coat />
          <Person x={280} y={60} color="#e88b9b" />
          <circle cx="225" cy="121" r="23" fill="#f4a7ad" />
          <path
            d="M215 121H235M225 111V131"
            stroke="#fff"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </>
      )}
      {kind === "appointments" && (
        <>
          <rect x="92" y="94" width="188" height="43" rx="8" fill="#8491d4" />
          <path d="M105 137V146M269 137V146" stroke="#535d92" strokeWidth="5" />
          <Person x={129} y={47} color="#e6a250" />
          <Person x={235} y={47} coat />
          <circle cx="184" cy="37" r="24" fill="#fff" />
          <path
            d="M184 22V38L195 44"
            stroke="#7379be"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path d="M173 98H192L201 119H167Z" fill="#d9edf5" />
        </>
      )}
      {kind === "results" && (
        <>
          <rect x="122" y="28" width="133" height="98" rx="9" fill="#fff" />
          <path
            d="M146 48H224M146 58H200"
            stroke="#d6e2ed"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="M143 103H231M143 78V104" stroke="#d6e2ed" strokeWidth="2" />
          <path
            d="M149 96L166 88L180 94L196 74L212 81L230 68"
            stroke="#65b8af"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Person x={80} y={60} coat />
          <circle cx="266" cy="111" r="23" fill="#7584ce" />
          <path
            d="M256 111L263 118L277 103"
            stroke="#fff"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {kind === "prescriptions" && (
        <>
          <rect x="123" y="34" width="101" height="105" rx="9" fill="#fff" />
          <rect x="147" y="24" width="53" height="18" rx="6" fill="#818bc9" />
          <path
            d="M143 64H203M143 80H203M143 96H178M143 111H169"
            stroke="#d5e1ed"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <g transform="translate(230 104) rotate(-35)">
            <rect
              x="-31"
              y="-13"
              width="64"
              height="27"
              rx="13"
              fill="#f09baf"
            />
            <path d="M0-13H19A13 13 0 0 1 19 14H0Z" fill="#fff" />
          </g>
          <Person x={80} y={59} coat />
          <rect x="283" y="92" width="30" height="45" rx="6" fill="#fff" />
          <rect x="286" y="84" width="24" height="13" rx="3" fill="#7d88ce" />
          <path d="M292 113H304M298 107V119" stroke="#f09baf" strokeWidth="3" />
        </>
      )}
      {kind === "bills" && (
        <>
          <path
            d="M139 28H237V138L225 131L213 138L201 131L189 138L177 131L165 138L153 131L139 138Z"
            fill="#fff"
          />
          <path
            d="M157 50H217M157 68H198M157 85H217M157 102H183"
            stroke="#d2dfe9"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <rect x="200" y="91" width="88" height="52" rx="8" fill="#7d86cf" />
          <path d="M200 105H288" stroke="#535b9d" strokeWidth="9" />
          <path
            d="M214 128H234"
            stroke="#d2d8ff"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <Person x={86} y={58} color="#db8eaa" />
          <circle cx="265" cy="56" r="23" fill="#f3d184" />
          <path
            d="M258 51H272M258 58H272M265 44V65"
            stroke="#b78e43"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      )}
      {kind === "profile" && (
        <>
          <rect x="123" y="29" width="154" height="112" rx="11" fill="#fff" />
          <circle cx="164" cy="70" r="24" fill="#e0e6fa" />
          <circle cx="164" cy="63" r="9" fill="#9ca9df" />
          <path d="M149 87Q149 71 164 73Q179 71 179 87" fill="#9ca9df" />
          <path
            d="M202 59H256M202 74H243M143 109H254M143 122H215"
            stroke="#d3dfed"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <Person x={83} y={60} color="#7a88cf" />
          <path
            d="M278 94L299 102V118Q299 135 278 145Q257 135 257 118V102Z"
            fill="#71bab0"
          />
          <path
            d="M267 118L275 126L289 110"
            stroke="#fff"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}
