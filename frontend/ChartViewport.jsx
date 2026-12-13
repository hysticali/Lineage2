import React from 'react';

export const DialContext = React.createContext(null);
export const ChartHudContext = React.createContext(null);

// Keep keyboard previews while tabbing, without pinning a preview after a
// mouse click or synthesizing hover on touchscreens.
export function previewEvents(key, setHover, setFocus) {
  const clearHover = () => setHover(current => current === key ? null : current);
  const clearFocus = () => setFocus(current => current === key ? null : current);
  return {
    onPointerEnter: event => { if (event.pointerType !== 'touch') setHover(key); },
    onPointerLeave: clearHover,
    onPointerCancel: clearHover,
    onPointerDown: clearFocus,
    onFocus: event => { if (event.currentTarget.matches(':focus-visible')) setFocus(key); },
    onBlur: clearFocus,
  };
}

// A first click can expand a branch and move the chart under the pointer.
// Keep the original target for the browser's double-click gesture.
export function usePersonDoubleClick(recenter) {
  const firstPerson = React.useRef(null);
  return {
    onClickCapture(event) {
      if (event.detail === 1) {
        firstPerson.current = event.target.closest('[data-person-id]')?.dataset.personId;
      } else if (event.detail === 2 && firstPerson.current) {
        event.stopPropagation();
      }
    },
    onDoubleClick() {
      const id = firstPerson.current;
      firstPerson.current = null;
      if (id) recenter(id);
    },
  };
}

function clampPan(next, zoom) {
  if (zoom <= 1) return { x: 0, y: 0 };
  const limit = Math.max(0, 500 * (1 - 1 / zoom) + 180);
  return {
    x: Math.max(-limit, Math.min(limit, next.x)),
    y: Math.max(-limit, Math.min(limit, next.y)),
  };
}

export default function ChartViewport({ zoom, onZoom, centerKey, children, onBack, canGoBack, onReset }) {
  const viewport = React.useRef(null);
  const [hudHost, setHudHost] = React.useState(null);
  const [dial, setDial] = React.useState(null);
  const [bounds, measureBounds] = React.useState({width:0,height:0});
  const {width,height} = bounds;
  // Allow room below for the hub, spouses and any rotated branch.
  const anchor = dial ? Math.min(.68, (dial.radius+40)/(dial.radius+40+dial.below)) : .78;
  const size = dial ? 1000 * Math.min(
    width / (2 * (dial.radius + (width < 660 ? 24 : 84))),
    height * anchor / (dial.radius + 40),
    height * (1-anchor) / dial.below,
    2.45
  ) : Math.min(width/.96,height/.68,1000);
  // Offsets are SVG units, so zoom and resizing retain the viewed world point.
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [dragging, setDragging] = React.useState(false);
  const drag = React.useRef(null), suppressClick = React.useRef(false);
  const pointers = React.useRef(new Map());
  const pinch = React.useRef(null);
  const zoomRef = React.useRef(zoom);
  zoomRef.current = zoom;
  const onZoomRef = React.useRef(onZoom);
  onZoomRef.current = onZoom;

  React.useEffect(() => {
    document.body.classList.toggle('chart-dragging', dragging);
    return () => document.body.classList.remove('chart-dragging');
  }, [dragging]);

  React.useLayoutEffect(() => {
    const element = viewport.current;
    const measure = () => measureBounds({width:element.clientWidth,height:element.clientHeight});
    measure();
    const observer = new ResizeObserver(measure); observer.observe(element);
    return () => observer.disconnect();
  }, []);

  React.useLayoutEffect(() => { setPan({ x: 0, y: 0 }); }, [centerKey]);

  React.useEffect(() => {
    setPan((current) => {
      const clamped = clampPan(current, zoom);
      return clamped.x === current.x && clamped.y === current.y ? current : clamped;
    });
  }, [zoom]);

  React.useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    function handleWheel(event) {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const step = event.deltaY < 0 ? 0.25 : -0.25;
      const next = Math.max(1, Math.min(3, Math.round((zoomRef.current + step) * 4) / 4));
      if (next !== zoomRef.current) onZoomRef.current(next);
    }
    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => element.removeEventListener('wheel', handleWheel);
  }, []);

  const scale = size * zoom / 1000;
  function center() { setPan({ x: 0, y: 0 }); }
  function fit() { center(); onZoom(1); }
  function start(event) {
    if (event.pointerType === 'touch') {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.current.size === 2) {
        if (drag.current && viewport.current?.hasPointerCapture(drag.current.id)) {
          viewport.current.releasePointerCapture(drag.current.id);
        }
        drag.current = null;
        setDragging(false);
        suppressClick.current = true;
        const [a, b] = [...pointers.current.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        pinch.current = dist > 0 ? { startDist: dist, startZoom: zoomRef.current } : null;
        return;
      }
      if (pointers.current.size > 2) return;
    }
    suppressClick.current = false;
    if (zoom <= 1 || event.button !== 0 || !event.isPrimary) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, pan, moved: false };
  }
  function move(event) {
    if (event.pointerType === 'touch' && pointers.current.has(event.pointerId)) {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.current.size === 2 && pinch.current) {
        event.preventDefault();
        const [a, b] = [...pointers.current.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const next = Math.max(
          1,
          Math.min(3, Math.round((pinch.current.startZoom * (dist / pinch.current.startDist)) * 4) / 4),
        );
        if (next !== zoomRef.current) onZoomRef.current(next);
        return;
      }
    }
    const current = drag.current;
    if (!current || current.id !== event.pointerId || !scale) return;
    const x = event.clientX - current.x, y = event.clientY - current.y;
    if (!current.moved && Math.hypot(x, y) < 5) return;
    current.moved = true; suppressClick.current = true; setDragging(true);
    try { viewport.current.setPointerCapture(event.pointerId); } catch {}
    event.preventDefault();
    setPan(clampPan({ x: current.pan.x + x / scale, y: current.pan.y + y / scale }, zoom));
  }
  function end(event) {
    if (event.pointerType === 'touch') {
      pointers.current.delete(event.pointerId);
      if (pointers.current.size < 2) pinch.current = null;
    }
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null; setDragging(false);
    if (viewport.current?.hasPointerCapture(event.pointerId)) viewport.current.releasePointerCapture(event.pointerId);
  }
  function keyboard(event) {
    if (event.target !== event.currentTarget) return;
    const directions = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (zoom > 1 && directions[event.key]) {
      event.preventDefault(); const [x, y] = directions[event.key];
      setPan(current => clampPan({ x: current.x + x * 40 / scale, y: current.y + y * 40 / scale }, zoom));
    } else if (event.key === 'Home') {
      event.preventDefault(); center();
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault(); onZoom(Math.min(3, zoom + 0.25));
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault(); onZoom(Math.max(1, zoom - 0.25));
    } else if (event.key === '0') {
      event.preventDefault(); fit();
    }
  }
  return <div className="chart-shell">
    <div className="chart-hud" ref={setHudHost} aria-hidden="true" />
    <div className={`chart-viewport${zoom > 1 ? ' is-zoomed' : ''}${dragging ? ' is-dragging' : ''}`} ref={viewport}
      role="region" aria-label="Family wheel" tabIndex={0} onKeyDown={keyboard}
      onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onClickCapture={event => { if (suppressClick.current && event.detail) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; } }}>
      <ChartHudContext.Provider value={hudHost}>
        <div className="chart-stage" style={{ top: anchor*100+"%", width: size * zoom, height: size * zoom, marginLeft: pan.x * scale, marginTop: pan.y * scale }}>
          <DialContext.Provider value={setDial}>{children}</DialContext.Provider>
        </div>
      </ChartHudContext.Provider>
    </div>
    <div className="chart-toolbar" role="toolbar" aria-label="Chart navigation and zoom">
      <button onClick={onBack} disabled={!canGoBack} aria-label="Return to previous center person" title="Return to previous center person"><span aria-hidden="true">←</span><span className="control-label"> Back</span></button>
      <button onClick={center} aria-label="Center wheel" title="Center wheel (Home)"><span aria-hidden="true">◎</span><span className="control-label"> Center wheel</span></button>
      <div className="zoom-controls">
        <button onClick={() => onZoom(Math.max(1, zoom - .25))} disabled={zoom <= 1} aria-label="Zoom out" title="Zoom out (-)">−</button>
        <output aria-label="Zoom level">{Math.round(zoom * 100)}%</output>
        <button onClick={() => onZoom(Math.min(3, zoom + .25))} disabled={zoom >= 3} aria-label="Zoom in" title="Zoom in (+)">+</button>
      </div>
      <button onClick={fit} aria-label="Fit chart" title="Fit the entire wheel (0)">Fit<span className="control-label"> chart</span></button>
      <button onClick={() => { center(); onReset(); }} aria-label="Reset view" title="Reset navigation; keep family edits"><span aria-hidden="true">↺</span><span className="control-label"> Reset view</span></button>
    </div>
  </div>;
}
