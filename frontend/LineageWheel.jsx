import React from "react";
import { createPortal } from "react-dom";
import wheel from "../src/domain/wheel";
import format from "./format";
import { LifeTree } from "./Woodland";
import { ChartHudContext, DialContext } from "./ChartViewport";

const {
  SIZE,
  CX,
  CY,
  CENTER_R,
  MAX_GEN,
  RW,
  polar,
  wedgePath,
  arcPath,
  genColor,
  getSiblings,
  getChildren,
  getSpouses,
  fanGeometry,
  buildWheel,
  buildDescendantWheel,
} = wheel;
const { getInitials, splitDisplayName, truncateLabel, formatLifespan, generationLabel } = format;

export default function LineageWheel({
  centerId,
  portrait,
  family,
  expanded,
  selectedPid,
  sibAnchorPid,
  viewDirection,
  canEdit = false,
  onWedgeClick,
  onWedgeDoubleClick,
  onEmptySlotClick,
  onCenterClick,
  onSpouseClick,
}) {
  const [hoverKey, setHoverKey] = React.useState(null);
  const [hoverSpouseId, setHoverSpouseId] = React.useState(null);
  const [focusKey, setFocusKey] = React.useState(null);
  const [focusSpouseId, setFocusSpouseId] = React.useState(null);
  const hudHost = React.useContext(ChartHudContext);
  const center = family[centerId];
  const spouses = getSpouses(centerId, family);
  const isAncestorView = viewDirection === "ancestors";

  React.useEffect(() => {
    setHoverKey(null);
    setHoverSpouseId(null);
    setFocusKey(null);
    setFocusSpouseId(null);
  }, [centerId, viewDirection]);

  // When a sibling is individually selected it becomes dominant; otherwise no dominant
  const dominantSibId =
    isAncestorView && selectedPid && sibAnchorPid && selectedPid !== sibAnchorPid
      ? selectedPid
      : null;

  const { wedges } = React.useMemo(() => {
    if (isAncestorView) {
      return buildWheel(centerId, family, expanded, sibAnchorPid, dominantSibId);
    }
    return buildDescendantWheel(centerId, family, expanded);
  }, [centerId, family, expanded, sibAnchorPid, dominantSibId, isAncestorView]);

  // Rotation: spin the dominant sibling (if selected) or the anchor to 12 o'clock
  const rotationTargetKey = isAncestorView ? dominantSibId || sibAnchorPid : selectedPid;
  const anchorWedge = rotationTargetKey
    ? wedges.find((w) => w.person?.id === rotationTargetKey)
    : null;
  const wheelRotDeg = React.useMemo(() => {
    if (!anchorWedge) return 0;
    const mid = (anchorWedge.startAngle + anchorWedge.endAngle) / 2;
    return 270 - (mid * 180) / Math.PI;
  }, [anchorWedge]);
  const wheelRotRad = (wheelRotDeg * Math.PI) / 180;

  const occupiedSpouseAngles = React.useMemo(
    () =>
      wedges
        .filter((w) => w.person && w.generation <= 3)
        .map((w) => {
          const start = w.startAngle + wheelRotRad;
          const end = w.endAngle + wheelRotRad;
          return {
            mid: (start + end) / 2,
            half: Math.abs(end - start) / 2 + 0.18,
          };
        }),
    [wedges, wheelRotRad],
  );

  const hoveredWedge = React.useMemo(
    () => (hoverKey ? wedges.find((w) => w.key === hoverKey) || null : null),
    [wedges, hoverKey],
  );
  const focusedWedge = React.useMemo(
    () => (focusKey ? wedges.find((w) => w.key === focusKey) || null : null),
    [wedges, focusKey],
  );
  const previewWedge = hoveredWedge || focusedWedge;
  const selectedWedge = React.useMemo(
    () => (selectedPid ? wedges.find((w) => w.person?.id === selectedPid) || null : null),
    [wedges, selectedPid],
  );
  const activeTrail = React.useMemo(() => {
    const source = hoveredWedge?.person ? hoveredWedge : selectedWedge;
    return new Set(source?.trail || []);
  }, [hoveredWedge, selectedWedge]);

  const renderedWedges = React.useMemo(
    () =>
      [...wedges].sort((a, b) => {
        const ap =
          (activeTrail.has(a.key) ? 1 : 0) +
          (selectedPid === a.person?.id ? 2 : 0) +
          (hoverKey === a.key ? 4 : 0);
        const bp =
          (activeTrail.has(b.key) ? 1 : 0) +
          (selectedPid === b.person?.id ? 2 : 0) +
          (hoverKey === b.key ? 4 : 0);
        return ap - bp;
      }),
    [wedges, activeTrail, selectedPid, hoverKey],
  );

  const initials = getInitials(center?.name);
  const centerLifespan = formatLifespan(center?.birth, center?.death);
  const { startAngle, sweep } = fanGeometry();
  const setDial = React.useContext(DialContext);
  const maxGen = wedges.reduce((g,w)=>Math.max(g,w.generation),2);
  const radius = CENTER_R + maxGen * RW;
  const sideR = radius + 23;
  const maternalLabelPos = polar(CX, CY, sideR, startAngle + 0.14);
  const paternalLabelPos = polar(CX, CY, sideR, startAngle + sweep - 0.14);
  const below = Math.max(94, (radius+24)*Math.sin(Math.min(Math.abs(wheelRotRad),Math.PI/2))+22);
  React.useLayoutEffect(()=>{
    setDial?.({radius,below});
    return ()=>setDial?.(null);
  },[setDial,radius,below]);
  const [broken, setBroken] = React.useState(null);
  const showPortrait = portrait && portrait !== broken;

  const hasVisibleSiblings = React.useMemo(
    () => wedges.some((w) => w.isSibling),
    [wedges],
  );

  function labelRotation(w, wheelRot) {
    const mid = (w.startAngle + w.endAngle) / 2;
    const midDeg = (mid * 180) / Math.PI + wheelRot;
    let deg = midDeg + 90;
    const n = ((deg % 360) + 360) % 360;
    if (n > 90 && n < 270) deg -= 180;
    return deg - wheelRot;
  }

  function angleDistance(a, b) {
    return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  }

  function spouseAngleIsOpen(angle) {
    return !occupiedSpouseAngles.some(
      (range) => angleDistance(angle, range.mid) <= range.half,
    );
  }

  function openSpouseAngle(preferredAngle) {
    if (spouseAngleIsOpen(preferredAngle)) return preferredAngle;
    const step = 0.035;
    for (let delta = step; delta <= Math.PI; delta += step) {
      const below = preferredAngle - delta;
      if (spouseAngleIsOpen(below)) return below;
      const above = preferredAngle + delta;
      if (spouseAngleIsOpen(above)) return above;
    }
    return preferredAngle;
  }

  const hoveredSpouse = hoverSpouseId ? spouses.find((s) => s.id === hoverSpouseId) || null : null;
  const focusedSpouse = focusSpouseId ? spouses.find((s) => s.id === focusSpouseId) || null : null;
  const previewSpouse = hoveredSpouse || focusedSpouse;
  const selectedSpouse = selectedPid ? spouses.find((s) => s.id === selectedPid) || null : null;
  const hasTooltip = Boolean(
    previewWedge?.person ||
    (previewWedge && canEdit && previewWedge.parentChildId) ||
    previewSpouse,
  );
  const showEmptyTreePrompt = Boolean(
    isAncestorView &&
    center &&
    !center.motherId &&
    !center.fatherId &&
    canEdit &&
    !hasTooltip,
  );

  const selectionAnnouncement = React.useMemo(() => {
    if (!selectedPid) return "";
    if (selectedWedge?.person) {
      const life = formatLifespan(selectedWedge.person.birth, selectedWedge.person.death);
      const rel = generationLabel(
        selectedWedge.generation,
        viewDirection,
        selectedWedge.lineageSide,
        selectedWedge.isSibling,
      );
      return `${selectedWedge.person.name}${life ? `, ${life}` : ""}, ${rel} selected.`;
    }
    if (selectedSpouse) {
      const life = formatLifespan(selectedSpouse.birth, selectedSpouse.death);
      return `${selectedSpouse.name}${life ? `, ${life}` : ""}, Spouse selected.`;
    }
    if (selectedPid === centerId && center) {
      return `${center.name}${centerLifespan ? `, ${centerLifespan}` : ""}, Center person selected.`;
    }
    const person = family[selectedPid];
    if (!person) return "";
    const life = formatLifespan(person.birth, person.death);
    return `${person.name}${life ? `, ${life}` : ""} selected.`;
  }, [selectedPid, selectedWedge, selectedSpouse, centerId, center, centerLifespan, family, viewDirection]);

  return (
    <div className="lineage-wheel">
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {selectionAnnouncement}
      </div>
      <div className="wheel-ambient-glow" aria-hidden="true" />
      <svg
        className="wheel-svg"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={`${isAncestorView ? "Ancestor" : "Descendant"} family wheel centered on ${center?.name || "person"}`}
      >
        <defs>
          <linearGradient id="cg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff4c5" />
            <stop offset="55%" stopColor="#efc47a" />
            <stop offset="100%" stopColor="#bc863f" />
          </linearGradient>
          <radialGradient id="hub-sheen" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="hsl(0, 0%, 100%)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#c6ae77" stopOpacity="0.16" />
          </radialGradient>
          <clipPath id="atlas-portrait"><circle cx={CX} cy={CY-19} r="37"/></clipPath>
          {Array.from({length:MAX_GEN},(_,i)=><radialGradient key={i} id={'ring'+(i+1)} gradientUnits="userSpaceOnUse" cx={CX} cy={CY} r={CENTER_R+(i+1)*RW}>
            <stop offset={(CENTER_R+i*RW)/(CENTER_R+(i+1)*RW)} stopColor="#092d29"/>
            <stop offset={1-42/(CENTER_R+(i+1)*RW)} stopColor={genColor(i+1)}/>
            <stop offset=".99" stopColor={genColor(i+1)}/>
            <stop offset="1" stopColor="#a69760"/>
          </radialGradient>)}
        </defs>

        {/* Guide rings */}
        {Array.from({ length: MAX_GEN + 1 }).map((_, i) => (
          <circle
            key={i}
            cx={CX}
            cy={CY}
            r={CENTER_R + i * RW}
            fill="none"
            stroke="hsl(230, 28%, 26%)"
            strokeWidth={i === MAX_GEN ? 0.9 : 0.6}
            strokeDasharray={i === 0 ? undefined : "2 6"}
            opacity={i > maxGen ? 0 : 0.25}
          />
        ))}

        {/* Wedges */}
        <g
          className="wheel-rotor"
          style={{
            transformOrigin: `${CX}px ${CY}px`,
            transform: `rotate(${wheelRotDeg}deg)`,
          }}
        >
          <g className="dial-rim" aria-hidden="true" pointerEvents="none" fill="none" stroke="#f8d68e">
            <path d={arcPath(CX,CY,radius+12,Math.PI,2*Math.PI)} strokeWidth=".9"/>
            <path d={arcPath(CX,CY,radius+4,Math.PI,2*Math.PI)} strokeWidth=".5"/>
            {Array.from({length:91},(_,i)=><g key={i} transform={`translate(500 500) rotate(${i*2-90}) translate(0 ${-radius-12})`}>
              <path d={i%5?'M0 1v3':'M0 -3v10'} strokeWidth={i % 5 ? 0.5 : 1}/>
              {i%15===0&&<path d="M0 -8L3 -3L0 2L-3 -3Z" fill="#efca85"/>}
            </g>)}
            <path transform={`translate(500 ${500-radius-17})`} d="M0 -15Q1 -1 10 0Q1 1 0 12Q-1 1 -10 0Q-1 -1 0 -15Z" fill="#ffe7a8"/>
          </g>
          {renderedWedges.map((w) => {
            const isHover = hoverKey === w.key;
            const isSelected = Boolean(w.person && selectedPid === w.person.id);
            const inTrail = activeTrail.has(w.key);
            const hasPerson = Boolean(w.person);
            const canAddHere = Boolean(!hasPerson && canEdit && w.parentChildId && w.slot && onEmptySlotClick);
            const color = genColor(w.generation);
            const labelRot = labelRotation(w, wheelRotDeg);
            const midRadius = (w.innerRadius + w.outerRadius) / 2;
            const angleSpan = w.endAngle - w.startAngle;
            const labelWidth = angleSpan * midRadius;
            const chordSpan = 2 * Math.max(0, midRadius - 6) * Math.sin(Math.min(angleSpan, Math.PI) / 2);
            const outerSpan = 2 * Math.sqrt(Math.max(0, w.outerRadius * w.outerRadius - (midRadius + 10) * (midRadius + 10)));
            const safeLabelWidth = Math.min(labelWidth, chordSpan, outerSpan);
            const nameFontSize = w.generation <= 1 ? (w.isSibling ? 13.5 : 15.5) : w.generation <= 2 ? 12.5 : w.generation === 3 ? 11 : 10;
            const surnameFontSize = w.generation <= 2 ? 10 : 8.5;
            const firstMaxChars = Math.max(3, Math.min(16, Math.floor((safeLabelWidth * 0.94) / (nameFontSize * 0.52))));
            const surnameMaxChars = Math.max(
              3,
              Math.min(w.generation <= 1 ? 16 : 18, Math.floor((safeLabelWidth * 0.94) / (surnameFontSize * 0.56))),
            );
            const { first, rest } = hasPerson ? splitDisplayName(w.person.name) : { first: "", rest: "" };
            const parentName = w.parentChildId ? family[w.parentChildId]?.name : "";
            const lifespan = hasPerson ? formatLifespan(w.person.birth, w.person.death) : "";
            const relationText = hasPerson
              ? generationLabel(w.generation, viewDirection, w.lineageSide, w.isSibling)
              : "";
            const hasSiblings = Boolean(
              isAncestorView && hasPerson && !w.isSibling && getSiblings(w.person.id, family).length > 0,
            );
            const hasOuterRelatives = Boolean(
              hasPerson &&
                (isAncestorView
                  ? w.person.motherId || w.person.fatherId
                  : getChildren(w.person.id, family).length > 0),
            );
            const canExpandMore = Boolean(
              hasPerson && !w.isSibling && w.generation >= 2 && w.generation < MAX_GEN && hasOuterRelatives,
            );
            const ariaExpanded =
              hasSiblings || canExpandMore
                ? Boolean((hasSiblings && sibAnchorPid === w.person.id) || (canExpandMore && expanded.has(w.person.id)))
                : undefined;

            const fillOpacity = hasPerson
              ? isHover || isSelected
                ? 0.98
                : activeTrail.size > 0
                  ? inTrail
                    ? 0.9
                    : w.isSibling
                      ? 0.73
                      : 0.81
                  : w.isSibling
                    ? 0.68
                    : 0.97
              : canAddHere && isHover
                ? 0.42
                : 0.64;

            const arcPad = Math.min(0.03, angleSpan * 0.22);
            const showSlotLabel = Boolean(
              (isHover && labelWidth >= 56) || (w.generation === 1 && labelWidth >= 70),
            );

            return (
              <g
                key={w.key}
                className={`wheel-wedge${hasPerson || canAddHere ? " is-interactive" : ""}${isHover ? " is-hovered" : ""}`}
                role={hasPerson || canAddHere ? "button" : undefined}
                tabIndex={hasPerson || canAddHere ? 0 : undefined}
                aria-pressed={hasPerson ? isSelected : undefined}
                aria-expanded={ariaExpanded}
                aria-label={
                  hasPerson
                    ? `${w.person.name}${w.isSibling ? ", sibling" : ""}. Enter to select; R to center.`
                    : canAddHere
                      ? `Add ${w.slot} of ${parentName || "person"}`
                      : undefined
                }
                style={{ transformOrigin: `${CX}px ${CY}px` }}
                onMouseEnter={() => (hasPerson || canAddHere) && setHoverKey(w.key)}
                onMouseLeave={() => setHoverKey((current) => (current === w.key ? null : current))}
                onFocus={() => (hasPerson || canAddHere) && setFocusKey(w.key)}
                onBlur={() => setFocusKey((current) => (current === w.key ? null : current))}
                onClick={(e) => {
                  e.stopPropagation();
                  if (hasPerson) onWedgeClick(w.person.id, w.isSibling);
                  else if (canAddHere) onEmptySlotClick(w.parentChildId, w.slot);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (hasPerson) onWedgeDoubleClick(w.person.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (hasPerson) onWedgeClick(w.person.id, w.isSibling);
                    else if (canAddHere) onEmptySlotClick(w.parentChildId, w.slot);
                  } else if (hasPerson && e.key.toLowerCase() === "r") {
                    e.preventDefault();
                    onWedgeDoubleClick(w.person.id);
                  }
                }}
              >
                {hasPerson && (
                  <title>
                    {w.person.name}
                    {lifespan ? ` (${lifespan})` : ""}
                    {relationText ? ` · ${relationText}` : ""}
                  </title>
                )}
                {canAddHere && (
                  <title>{`Add ${w.slot} of ${parentName || "person"}`}</title>
                )}
                <path
                  data-person-id={w.person?.id ?? ""}
                  data-generation={w.generation}
                  data-sibling={w.isSibling ? "true" : "false"}
                  data-slot={w.slot ?? ""}
                  data-start-angle={w.startAngle}
                  data-end-angle={w.endAngle}
                  d={w.path}
                  fill={hasPerson ? `url(#ring${w.generation})` : "#103a33"}
                  fillOpacity={fillOpacity}
                  stroke={
                    isSelected
                      ? "#ffe084"
                      : isHover && hasPerson
                        ? "hsl(40, 30%, 96%)"
                        : canAddHere && isHover
                          ? "#f5c577"
                          : inTrail && activeTrail.size > 1
                            ? "#ffdd83"
                            : "#c6ae77"
                  }
                  strokeWidth={isSelected ? 3 : isHover ? 2.2 : w.isSibling ? 1.5 : 1}
                  strokeDasharray={w.isSibling ? "6 3" : canAddHere ? "4 4" : undefined}
                  style={{
                    filter:
                      isHover || isSelected
                        ? `drop-shadow(0 0 12px ${isSelected ? "#ffcb61" : color})`
                        : "none",
                    transition: "fill-opacity 0.2s ease, stroke 0.2s ease, filter 0.2s ease",
                  }}
                />
                {hasPerson && w.hasMore && angleSpan > 0.05 && (
                  <path
                    d={arcPath(CX, CY, w.outerRadius - 3, w.startAngle + arcPad, w.endAngle - arcPad)}
                    fill="none"
                    stroke="hsl(40, 40%, 96%)"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    opacity={isHover || isSelected ? 0.95 : 0.55}
                    style={{ pointerEvents: "none" }}
                  />
                )}
                {hasPerson && labelWidth >= 20 && (
                  <text
                    x={w.labelPos.x}
                    y={w.labelPos.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={nameFontSize}
                    fontWeight={w.isSibling ? 500 : 600}
                    fill={w.isSibling ? "hsl(40, 25%, 86%)" : "hsl(40, 30%, 97%)"}
                    transform={`rotate(${labelRot} ${w.labelPos.x} ${w.labelPos.y})`}
                    className="wheel-label"
                  >
                    <tspan x={w.labelPos.x} dy={rest ? "-0.32em" : "0.05em"}>
                      {truncateLabel(first, firstMaxChars)}
                    </tspan>
                    {rest && (
                      <tspan
                        x={w.labelPos.x}
                        dy="1.15em"
                        fontSize={surnameFontSize}
                        fontWeight={400}
                        opacity={0.96}
                      >
                        {truncateLabel(rest, surnameMaxChars)}
                      </tspan>
                    )}
                  </text>
                )}
                {canAddHere && labelWidth >= 26 && (isHover || w.generation <= 2) && (
                  <text
                    x={w.labelPos.x}
                    y={w.labelPos.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={isHover ? 14 : showSlotLabel ? 12.5 : 13}
                    fontWeight={600}
                    fill={isHover ? "#ffe19f" : "#e6eacb"}
                    transform={`rotate(${-wheelRotDeg} ${w.labelPos.x} ${w.labelPos.y})`}
                    style={{ pointerEvents: "none" }}
                  >
                    {showSlotLabel ? `+ ${w.slot === "mother" ? "Mother" : "Father"}` : "+"}
                  </text>
                )}
              </g>
            );
          })}

          {/* Dynamic orientation labels anchored to the fan sides */}
          {isAncestorView && (
            <>
              <g
                transform={`translate(${maternalLabelPos.x}, ${maternalLabelPos.y}) rotate(${-wheelRotDeg})`}
                className="wheel-side-tag"
                aria-hidden="true"
              >
                <circle cx={-53} cy={0} r={3.5} fill="var(--maternal)" />
                <text x={-45} y={0} dominantBaseline="middle" fontSize={11} fontWeight={500} fill="var(--muted-fg)">
                  Maternal
                </text>
              </g>
              <g
                transform={`translate(${paternalLabelPos.x}, ${paternalLabelPos.y}) rotate(${-wheelRotDeg})`}
                className="wheel-side-tag"
                aria-hidden="true"
              >
                <text x={45} y={0} textAnchor="end" dominantBaseline="middle" fontSize={11} fontWeight={500} fill="var(--muted-fg)">
                  Paternal
                </text>
                <circle cx={53} cy={0} r={3.5} fill="var(--paternal)" />
              </g>
            </>
          )}
        </g>

        {/* Spouse wedges */}
        {spouses.slice(0, 6).map((spouse, i) => {
          const rightSide = i < 3;
          const shownCount = Math.min(spouses.length, 6);
          const rightCount = Math.min(shownCount, 3);
          const leftCount = Math.max(0, shownCount - 3);
          const sideIndex = rightSide ? i : i - 3;
          const sideCount = rightSide ? rightCount : leftCount;
          const offsets =
            sideCount === 1
              ? [0]
              : sideCount === 2
                ? [-0.18, 0.18]
                : [-0.32, 0, 0.32];
          const baseMid = (rightSide ? 0 : Math.PI) + offsets[sideIndex];
          const visualMid = openSpouseAngle(baseMid + wheelRotRad);
          const spouseRotDeg = ((visualMid - baseMid) * 180) / Math.PI;
          const a0 = baseMid - 0.12;
          const a1 = baseMid + 0.12;
          const label = polar(CX, CY, CENTER_R + 61, baseMid);
          const spouseInitials = getInitials(spouse.name);
          const spouseLifespan = formatLifespan(spouse.birth, spouse.death);
          const isSelected = selectedPid === spouse.id;
          const isHover = hoverSpouseId === spouse.id;

          return (
            <g
              key={spouse.id}
              className="scaleIn wheel-spouse"
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${spouse.name}, spouse. Enter to select; R to center.`}
              style={{
                transformOrigin: `${CX}px ${CY}px`,
                transform: `rotate(${spouseRotDeg}deg)`,
              }}
              onMouseEnter={() => setHoverSpouseId(spouse.id)}
              onMouseLeave={() => setHoverSpouseId((current) => (current === spouse.id ? null : current))}
              onFocus={() => setFocusSpouseId(spouse.id)}
              onBlur={() => setFocusSpouseId((current) => (current === spouse.id ? null : current))}
              onClick={(e) => {
                e.stopPropagation();
                onSpouseClick(spouse.id);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onWedgeDoubleClick(spouse.id);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSpouseClick(spouse.id);
                } else if (e.key.toLowerCase() === "r") {
                  e.preventDefault();
                  onWedgeDoubleClick(spouse.id);
                }
              }}
            >
              <title>
                {spouse.name} (Spouse{spouseLifespan ? ` · ${spouseLifespan}` : ""})
              </title>
              <path
                d={wedgePath(CX, CY, CENTER_R + 4, CENTER_R + 84, a0, a1)}
                fill="#904b5e"
                fillOpacity={isSelected || isHover ? 0.96 : 0.78}
                stroke={
                  isSelected
                    ? "#ffe084"
                    : isHover
                      ? "hsl(40, 30%, 96%)"
                      : "#c6ae77"
                }
                strokeWidth={isSelected ? 3 : 2}
                style={{
                  filter:
                    isSelected || isHover
                      ? "drop-shadow(0 0 12px #f5b099)"
                      : "none",
                  transition: "fill-opacity 0.2s ease, stroke 0.2s ease, filter 0.2s ease",
                }}
              />
              <g
                className="wheel-spouse-label"
                style={{
                  transformOrigin: `${label.x}px ${label.y}px`,
                  transform: `rotate(${-spouseRotDeg}deg)`,
                }}
              >
                <text
                  x={label.x}
                  y={label.y - 5}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill="hsl(40, 30%, 97%)"
                  className="wheel-label"
                >
                  {spouseInitials}
                </text>
                <text
                  x={label.x}
                  y={label.y + 10}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={7.5}
                  fontWeight={600}
                  fill="hsl(40, 30%, 96%)"
                  opacity={0.96}
                  className="wheel-label"
                >
                  Spouse
                </text>
              </g>
            </g>
          );
        })}

        {/* Center hub */}
        <g
          role="button"
          tabIndex={0}
          data-center-person-id={centerId}
          aria-pressed={selectedPid === centerId}
          aria-label={`Select ${center?.name ?? "center person"}`}
          className="wheel-hub"
          onClick={(e) => {
            e.stopPropagation();
            onCenterClick();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onCenterClick();
            }
          }}
        >
          <title>
            {center?.name ?? ""}
            {centerLifespan ? ` (${centerLifespan})` : ""}
          </title>
          <circle cx={CX} cy={CY} r={CENTER_R} fill="url(#cg)" className="pulse hub-outer" />
          <circle cx={CX} cy={CY} r={CENTER_R} fill="url(#hub-sheen)" stroke="#ffe7aa" strokeWidth="2" />
          <circle cx={CX} cy={CY} r={CENTER_R-4} fill="none" stroke="#815e28" strokeWidth="1" />
          <circle cx={CX} cy={CY} r={CENTER_R-8} fill="none" stroke="#704817" strokeDasharray="1 4" />
          {!showPortrait && <LifeTree size={31} x={CX-15.5} y={CY-57} color="#6c5026" />}
          {showPortrait && <image href={portrait} x={CX-37} y={CY-56} width="74" height="74" preserveAspectRatio="xMidYMid slice" clipPath="url(#atlas-portrait)" onError={()=>setBroken(portrait)}/>}
          <circle
            cx={CX}
            cy={CY}
            r={CENTER_R - 5}
            fill="none"
            stroke="hsl(40, 30%, 96%)"
            strokeOpacity={0.28}
            strokeWidth={1.2}
          />
          <text
            x={CX}
            y={CY - 5}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={28}
            fontWeight={700}
            fill="#322814"
            className="fd"
          >
            {!showPortrait && initials}
          </text>
          <text
            x={CX}
            y={CY + (showPortrait ? 34 : 20)}
            textAnchor="middle"
            fontSize={11.5}
            fontWeight={600}
            fill="#322814"
            opacity={1}
          >
            {truncateLabel(center?.name ?? "", 16)}
          </text>
          {centerLifespan && (
            <text
              x={CX}
              y={CY + (showPortrait ? 48 : 36)}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={500}
              fill="#322814"
              opacity={0.95}
            >
              {truncateLabel(centerLifespan, 16)}
            </text>
          )}
        </g>
      </svg>

      {hudHost ? createPortal(
        <>
          {!isAncestorView && !hasTooltip && (
            <div className="wheel-direction-badge">
              Descendant line
            </div>
          )}

          {/* Floating hover preview HUD, sibling hint, or empty-tree prompt */}
          {previewWedge?.person ? (
            <div className="wheel-tooltip glass">
              <strong>{previewWedge.person.name}</strong>
              {formatLifespan(previewWedge.person.birth, previewWedge.person.death) && (
                <span className="wheel-tooltip-dates">
                  {formatLifespan(previewWedge.person.birth, previewWedge.person.death)}
                </span>
              )}
              <span className="wheel-tooltip-meta">
                {generationLabel(previewWedge.generation, viewDirection, previewWedge.lineageSide, previewWedge.isSibling)}
                {previewWedge.hasMore ? " · Has more generations" : ""}
              </span>
            </div>
          ) : previewWedge && canEdit && previewWedge.parentChildId ? (
            <div className="wheel-tooltip glass">
              <strong>Add {previewWedge.slot}</strong>
              <span className="wheel-tooltip-meta">
                of {family[previewWedge.parentChildId]?.name || "person"} · Click to open form
              </span>
            </div>
          ) : previewSpouse ? (
            <div className="wheel-tooltip glass">
              <strong>{previewSpouse.name}</strong>
              {formatLifespan(previewSpouse.birth, previewSpouse.death) && (
                <span className="wheel-tooltip-dates">
                  {formatLifespan(previewSpouse.birth, previewSpouse.death)}
                </span>
              )}
              <span className="wheel-tooltip-meta">Spouse · Click to inspect · Double-click to center</span>
            </div>
          ) : isAncestorView && sibAnchorPid && sibAnchorPid !== centerId && hasVisibleSiblings ? (
            <div className="wheel-sibling-hint scaleIn">
              <span className="wheel-sibling-dash" />
              Siblings shown with dashed border · click again to hide
              <span className="wheel-sibling-dash" />
            </div>
          ) : showEmptyTreePrompt ? (
            <div className="wheel-tooltip glass">
              <span className="wheel-tooltip-meta">
                Click + Mother or + Father on the wheel to grow your tree
              </span>
            </div>
          ) : null}
        </>,
        hudHost,
      ) : null}
    </div>
  );
}
