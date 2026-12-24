import { paints, type Model, type Build } from "./manifest";
export function Illustration({
  model: m,
  build: b,
}: {
  model: Model;
  build: Build;
}) {
  const paint = paints[b.paint],
    wheel =
      b.rim === "Bronze"
        ? "#ca945f"
        : b.rim === "Black"
          ? "#41454c"
          : "#abb4bf";
  return (
    <svg
      role="img"
      aria-label={m.name + " concept side illustration, " + b.paint}
      viewBox="0 0 900 440"
    >
      <ellipse cx="448" cy="352" rx="375" ry="14" fill="#000" opacity=".34" />
      {m.bike ? (
        <>
          <path
            fill="#454851"
            stroke="#1c1d21"
            strokeWidth="9"
            d="M197 245 L435 173 518 239 503 299 351 302 342 245 201 274Z"
          />
          <path
            fill={paint}
            d="M125 78L262 93 396 147 441 200 242 147Z M310 133Q408 19 523 118L500 168 397 187Z M346 311L503 313 573 247 619 176 738 146 628 95 438 171 517 198 470 257Z"
          />
          <path
            fill="#202633"
            d="M506 160L607 127 568 156 462 209Z M524 128L574 53 682 117Z"
          />
          <path
            stroke={b.seat === "Cognac" ? "#a56d48" : "#11141a"}
            strokeWidth="16"
            d="M202 86L276 93 351 136 385 140"
          />
          <path stroke="#d6a34e" strokeWidth="15" d="M552 96L679 258" />
          <path
            stroke={b.exhaust === "Brushed" ? "#a6b0b9" : "#11141a"}
            strokeWidth="31"
            d={
              b.exhaust === "Brushed" ? "M377 303L174 242" : "M377 303L264 276"
            }
          />
          <path stroke="#fefefe" strokeWidth="6" d="M646 133L721 147" />
        </>
      ) : (
        <>
          <path
            fill={paint}
            d="M39 273L55 186 195 164Q355 29 598 162L762 186 860 244 855 307 47 307Z"
          />
          <path
            fill={b.glass === "Smoke" ? "#151926" : "#708599"}
            d="M236 161Q383 59 568 161Z"
          />
          <path
            fill="#1a1e2a"
            d="M306 280L362 201 432 194 363 255 599 285Z M836 242L782 246 817 286 859 283Z"
          />
          <path
            stroke={b.roof === "Black" ? "#151821" : paint}
            strokeWidth="12"
            d="M242 143Q364 63 538 131"
          />
          {b.wing === "Track" && (
            <path
              stroke="#888e94"
              strokeWidth="11"
              fill="none"
              d="M75 193V124H22L159 122"
            />
          )}
          <path
            stroke={b.lights === "On" ? "white" : "#555"}
            strokeWidth="11"
            d="M736 197L818 228"
          />
        </>
      )}
      {(m.bike ? [204, 678] : [201, 686]).map((x) => (
        <g
          key={x}
          transform={
            "translate(" +
            x +
            " " +
            (m.bike ? 256 : 273) +
            ") scale(" +
            (m.bike ? 1 : 0.84) +
            ")"
          }
        >
          <circle r="98" fill="#121419" />
          <circle r="70" stroke={wheel} strokeWidth="6" fill="#292e37" />
          <circle r="49" fill="#686e76" />
          <rect x="-57" y="-28" width="17" height="42" rx="6" fill={b.brakes} />
          {Array.from({ length: b.wheels === "Turbine" ? 11 : 5 }, (_, i) => (
            <path
              key={i}
              d="M-9 0L8 0 21 -69 10 -69Z"
              fill={wheel}
              transform={
                "rotate(" + i * (b.wheels === "Turbine" ? 360 / 11 : 72) + ")"
              }
            />
          ))}
          <circle r="15" fill="#191b20" />
        </g>
      ))}
    </svg>
  );
}
