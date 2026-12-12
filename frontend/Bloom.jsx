import React from "react";
import discovery from "../src/domain/discovery";
const colors = [
  ["#ffefe2", "#ef937b", "#902b4d"],
  ["#fffedf", "#ffd278", "#ab4a25"],
  ["#ffefff", "#caabe8", "#65419d"],
  ["#fcffef", "#8dd9d0", "#227785"],
  ["#fff9f5", "#ffa1c2", "#a53163"],
];
const repeat = (n, fn) =>
  Array.from({ length: n }, (_, i) => fn(i, (360 * i) / n));
export function Bloom({ person, photo, main, memory }) {
  const s = discovery.seed(person.id);
  const [a, b, c] = colors[main ? 1 : s % colors.length];
  const id = React.useId().replace(/:/g, "");
  const petals = 6 + (s % 5);
  return (
    <svg className="bloom" viewBox="-60 -60 120 120" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={a} />
          <stop offset=".45" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </linearGradient>
        <radialGradient id={id + "p"}>
          <stop stopColor="#ffe889" />
          <stop offset=".6" stopColor="#d78823" />
          <stop offset="1" stopColor="#812d1c" />
        </radialGradient>
        <clipPath id={id + "mask"}>
          <circle r="25" />
        </clipPath>
      </defs>
      <g className="sway">
        {repeat(7, (i, r) => (
          <path
            key={i}
            transform={"rotate(" + r + ")"}
            d="M0 0 Q-22 -37 2 -58 Q18 -30 0 0"
            fill="#367259"
            stroke="#bace86"
            strokeWidth=".65"
          />
        ))}
        {[1, 0.76, 0.51].map((size, k) => (
          <g
            key={size}
            transform={
              "scale(" +
              size +
              ") rotate(" +
              ((k * 180) / petals + (s % 23)) +
              ")"
            }
          >
            {repeat(petals, (i, r) => (
              <g key={i} transform={"rotate(" + r + ")"}>
                <path
                  d={
                    s % 2
                      ? "M0 0C-4 -9 -29 -47 -7 -52Q0 -54 0 -50Q4 -55 10 -50C25 -38 5 -10 0 0"
                      : "M0 0C-7 -8 -29 -39 0 -55C30 -39 6 -8 0 0"
                  }
                  fill={"url(#" + id + ")"}
                  stroke={a}
                  strokeWidth=".75"
                />
                <path
                  d="M0 -4Q-8 -24 -6 -39M0 -7Q2 -30 0 -48M0 -4Q9 -31 8 -39"
                  fill="none"
                  stroke={a}
                  opacity=".42"
                  strokeWidth=".65"
                />
              </g>
            ))}
          </g>
        ))}
        <circle r="14" fill={"url(#" + id + "p)"} />
        {repeat(34, (i, r) => (
          <circle
            key={i}
            transform={"rotate(" + r + ")"}
            cy={-10 - (i % 6)}
            r="1.3"
            fill="#ffe483"
          />
        ))}
      </g>
      {photo && (
        <>
          <image
            href={photo}
            x="-25"
            y="-25"
            width="50"
            height="50"
            preserveAspectRatio="xMidYMid slice"
            clipPath={"url(#" + id + "mask)"}
          />
          <circle r="25" fill="none" stroke="#ffe8aa" strokeWidth="2" />
        </>
      )}
      {memory && (
        <g transform="translate(39 -34)">
          <circle r="11" fill="#11342d" stroke="#ffe484" />
          {repeat(5, (i, r) => (
            <ellipse
              key={i}
              transform={"rotate(" + r + ")"}
              cy="-4"
              rx="2"
              ry="4"
              fill="#ffda82"
            />
          ))}
        </g>
      )}
    </svg>
  );
}
export function Butterfly() {
  return (
    <svg className="butterfly" viewBox="-30 -25 60 50" aria-hidden="true">
      {[-1, 1].map((n) => (
        <g key={n} transform={"scale(" + n + " 1)"}>
          <g className="wing">
            <path
              d="M0 5Q2 -14 26 -20Q29 -4 13 4Q25 15 10 19Q3 18 0 5"
              fill="#ffc763"
              stroke="#65351c"
              strokeWidth="2"
            />
            <path
              d="M0 5L21 -14M0 5L24 -7M0 5L15 3M0 5L11 16"
              stroke="#964621"
              fill="none"
            />
            <circle cx="21" cy="-11" r="3" fill="ivory" />
          </g>
        </g>
      ))}
      <ellipse rx="2" ry="10" fill="#452417" />
    </svg>
  );
}
export function Vines({ spots, active }) {
  return (
    <svg
      className="vines"
      viewBox="0 0 1000 600"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {spots.map(([x, y], i) => {
        const dx = x * 10 - 500,
          dy = y * 6 - 300;
        const d =
          "M500 300 c" +
          dx * 0.36 +
          " " +
          -dy * 0.12 +
          " " +
          dx * 0.68 +
          " " +
          dy * 1.28 +
          " " +
          dx +
          " " +
          dy;
        return (
          <g key={i}>
            <path d={d} stroke="#1b4838" strokeWidth="7" />
            <path
              d={d}
              stroke={active === i ? "#ffdc7f" : "#bcd397"}
              strokeWidth="3"
              pathLength="1"
              className="growing"
            />
            {repeat(4, (j) => (
              <path
                key={j}
                d="M0 0 Q10 -24 35 -18 Q26 2 0 0"
                transform={
                  "translate(" +
                  (500 + dx * (0.32 + j * 0.1)) +
                  " " +
                  (300 + dy * [0.2, 0.38, 0.58, 0.73][j]) +
                  ") rotate(" +
                  ((dx < 0 ? 180 : 0) + (j % 2 ? 75 : -25)) +
                  ")"
                }
                fill="#568564"
                stroke="#b9cc87"
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}
