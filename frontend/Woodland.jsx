import React from 'react';
import { Ic } from './icons';
import { readJson } from './http';

const key = 'rootline:pause-motion';
function paused() {
  try {
    return localStorage.getItem(key) === 'yes';
  } catch {
    return false;
  }
}
const preference = matchMedia('(prefers-reduced-motion: reduce)');
export function motionOff() {
  return (
    preference.matches ||
    document.documentElement.hasAttribute('data-motion-paused')
  );
}
export function MotionButton() {
  const [off, setOff] = React.useState(paused);
  const [reduced, reduce] = React.useState(preference.matches);
  React.useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-motion-paused', off);
  }, [off]);
  React.useEffect(() => {
    const change = () => reduce(preference.matches);
    preference.addEventListener('change', change);
    return () => preference.removeEventListener('change', change);
  }, []);
  const label = reduced
    ? 'Motion paused by device settings'
    : off
      ? 'Resume motion'
      : 'Pause motion';
  return (
    <button
      className="motion-toggle"
      disabled={reduced}
      aria-label={label}
      title={label}
      onClick={() => {
        setOff(!off);
        try {
          localStorage.setItem(key, off ? 'no' : 'yes');
        } catch {}
      }}
    >
      <Ic
        size={17}
        d={off || reduced ? 'M6 4L19 12L6 20Z' : 'M8 5V19M16 5V19'}
      />
    </button>
  );
}

export const Woodland = React.memo(function Woodland() {
  return (
    <div className="woodland" aria-hidden="true">
      {Array.from({ length: 38 }, (_, i) => (
        <i
          key={i}
          className={i < 30 ? 'spark' : 'petal'}
          style={{
            left: ((i * 43) % 101) + '%',
            top: ((i * 29) % 97) + '%',
            animationDelay: -i * 2.3 + 's',
            animationDuration: (i < 30 ? 4 + (i % 6) : 13 + (i % 7)) + 's',
          }}
        />
      ))}
    </div>
  );
});

// The same flowering tree appears on the brand and on each Atlas medallion.
export function LifeTree({ size = 42, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-32 -32 64 64"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      {...props}
    >
      <circle r="29" strokeWidth="1.15" />
      <circle r="26" strokeDasharray="1 4" opacity=".6" />
      <path
        d="M-15 20Q0 16 0 4Q1 16 15 20M-9 23L0 16L9 23M0 24V-16"
        strokeWidth="2"
      />
      {[-1, 1].map((d) => (
        <g key={d} transform={'scale(' + d + ' 1)'}>
          <path
            d="M0 13Q0 3 11 0T20 -6M0 6Q1 -4 8 -8L13 -14M10 0Q15 -5 14 -9M0 -4L5 -14M4 6Q11 2 16 8"
            strokeWidth="1.55"
          />
          {[
            [17, -8, 34],
            [12, -14, 14],
            [6, -15, -5],
            [19, 1, 82],
            [10, 6, 126],
            [6, -5, -33],
            [17, 9, 132],
            [6, 11, 125],
          ].map(([x, y, r], i) => (
            <path
              key={i}
              d="M0 0Q-5 -3 0 -8Q5 -3 0 0"
              transform={'translate(' + x + ' ' + y + ') rotate(' + r + ')'}
              fill="currentColor"
              stroke="none"
            />
          ))}
          <circle cx="20" cy="-3" r="1.6" fill="currentColor" />
        </g>
      ))}
      <path d="M0 -26L2 -21L0 -16L-2 -21Z" fill="currentColor" />
    </svg>
  );
}

export function Sprig() {
  return (
    <svg className="sprig" viewBox="-116 -35 232 70" aria-hidden="true">
      {[-1, 1].map((n) => (
        <g key={n} transform={'scale(' + n + ' 1)'}>
          <path
            d="M0 4Q46 24 107 -13M22 11Q40 5 46 -14M53 9L81 -19"
            stroke="#e6c685"
            strokeWidth="1.3"
            fill="none"
          />
          {[
            [24, 10, 60],
            [36, 4, -18],
            [39, 10, 115],
            [48, 10, 64],
            [56, 6, 12],
            [65, -3, -6],
            [70, 3, 104],
            [80, 0, 48],
            [88, -4, 93],
            [95, -7, 56],
            [15, 10, 139],
          ].map(([x, y, r], i) => (
            <g
              key={i}
              transform={'translate(' + x + ' ' + y + ') rotate(' + r + ')'}
            >
              <path
                d="M0 0Q-11 -8 1 -20Q9 -9 0 0"
                fill={['#82b08c', '#367667', '#94ad72'][i % 3]}
                stroke="#dfc480"
                strokeWidth=".6"
              />
              <path d="M0 0L1 -15" stroke="#e8daae" strokeWidth=".6" />
            </g>
          ))}
          {[
            [47, -14, 1],
            [81, -17, 0.65],
            [61, 13, 0.6],
          ].map(([x, y, k], i) => (
            <g
              key={i}
              transform={'translate(' + x + ' ' + y + ') scale(' + k + ')'}
            >
              {[0, 72, 144, 216, 288].map((r) => (
                <ellipse
                  key={r}
                  cy="-5"
                  rx="4"
                  ry="6"
                  fill={i === 0 ? '#f3bcab' : '#ffde9d'}
                  transform={'rotate(' + r + ')'}
                />
              ))}
              <circle r="3" fill="#ad633d" />
            </g>
          ))}
        </g>
      ))}
      <g transform="translate(0 1)">
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            d="M0 0Q-13 -11 0 -27Q13 -11 0 0"
            transform={'rotate(' + 36 * i + ')'}
            fill={i % 2 ? '#edb28e' : '#ffdec1'}
            stroke="#ffc487"
            strokeWidth=".8"
          />
        ))}
        <circle r="10" fill="#bc782d" stroke="#ffd883" strokeWidth="4" />
        <circle r="6" fill="#ffca6d" />
      </g>
    </svg>
  );
}

// Portrait metadata comes from the same filtered feed as the garden.
export function usePortraits(source, draft, inGarden) {
  const [portraits, set] = React.useState(new Map());
  const enabled =
    source.mode === 'database' &&
    !source.shared &&
    source.permissions?.role !== 'VIEWER' &&
    !draft;
  React.useEffect(() => {
    if (!enabled || inGarden) return;
    const url = '/api/trees/' + source.treeId + '/garden';
    const controller = new AbortController();
    const load = async () => {
      const next = new Map();
      try {
        const { memories } = await readJson(
          await fetch(url, { signal: controller.signal }),
        );
        for (const m of memories)
          if (
            m.status === 'approved' &&
            m.photo &&
            m.portrait &&
            !next.has(m.person_id)
          )
            next.set(m.person_id, url + '/photo/' + m.id + '?small=1');
      } catch {
        /* Initials remain available offline. */
      }
      if (!controller.signal.aborted) set(next);
    };
    load();
    const timer = setInterval(load, 30000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [enabled, source.treeId, inGarden]);
  return enabled ? portraits : new Map();
}
