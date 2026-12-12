import React, { useState, useMemo, useEffect, useRef } from "react";
import Modal from "./Modal";
import { Bloom, Butterfly, Vines } from "./Bloom";
import { readJson } from "./http";
import discovery from "../src/domain/discovery";
import "./garden.css";
const { year, seed, relatives, atYear } = discovery;
const now = new Date().getFullYear();
const empty = { members: [], memories: [], visited: [] };
const desktop = [
  [25, 18],
  [75, 18],
  [13, 52],
  [87, 52],
  [30, 82],
  [70, 82],
];
const portrait = [
  [23, 15],
  [77, 15],
  [22, 80],
  [78, 80],
];
const api = async (url, body) =>
  readJson(
    await fetch(
      url,
      body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : {},
    ),
  );
function useCamera() {
  const [view, set] = useState({ x: 0, y: 0, k: 1 });
  const points = useRef(new Map()).current,
    moved = useRef(false);
  const reset = () => set({ x: 0, y: 0, k: 1 });
  const zoom = (f) =>
    set((v) => ({ ...v, k: Math.min(3, Math.max(0.7, v.k * f)) }));
  const distance = () => {
    const [a, b] = points.values();
    return b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 1;
  };
  const end = (e) => points.delete(e.pointerId);
  return {
    reset,
    zoom,
    style: {
      transform:
        "translate(" + view.x + "px," + view.y + "px) scale(" + view.k + ")",
    },
    handlers: {
      onPointerDown(e) {
        if (!points.size) moved.current = false;
        points.set(e.pointerId, { x: e.clientX, y: e.clientY });
        e.target.setPointerCapture(e.pointerId);
      },
      onPointerMove(e) {
        const p = points.get(e.pointerId);
        if (!p) return;
        const dx = e.clientX - p.x,
          dy = e.clientY - p.y;
        if (!moved.current && Math.hypot(dx, dy) < 6) return;
        moved.current = true;
        const d = distance();
        p.x = e.clientX;
        p.y = e.clientY;
        if (points.size > 1) zoom(distance() / d);
        else set((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
      },
      onPointerUp: end,
      onPointerCancel: end,
      onClickCapture(e) {
        if (e.detail && moved.current) {
          e.stopPropagation();
          moved.current = false;
        }
      },
    },
  };
}
function Plant({ save, busy }) {
  const [error, setError] = useState("");
  return (
    <form
      className="plant"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget),
          file = data.get("photo");
        if (file.size > 10485760)
          return setError("Choose a photo under 10 MB.");
        const payload = {
          action: "plant",
          story: data.get("story"),
          place: data.get("place"),
          happened: data.get("happened"),
          portrait: data.has("portrait"),
        };
        if (!file.size) return save(payload);
        const reader = new FileReader();
        reader.onload = () =>
          save({ ...payload, photo: reader.result.split(",")[1] });
        reader.onerror = () =>
          setError("Could not open the photo. Try another file.");
        reader.readAsDataURL(file);
      }}
    >
      <label>
        Memory or photo caption
        <textarea
          name="story"
          required
          maxLength={5000}
          placeholder="What would you like your family to remember?"
        />
      </label>
      <label>
        When
        <input
          name="happened"
          maxLength={200}
          placeholder="Optional · Summer 1987"
        />
      </label>
      <label>
        Where
        <input name="place" maxLength={200} placeholder="Optional" />
      </label>
      <label>
        Photo
        <input
          type="file"
          name="photo"
          accept="image/jpeg,image/png,image/webp"
        />
      </label>
      <label>
        <input type="checkbox" name="portrait" /> This is a portrait of this
        person
      </label>
      <p>
        Once approved, this will be visible to family contributors with access
        to this person and to the tree’s editors and owners.
      </p>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>Plant memory</button>
    </form>
  );
}
export default function Garden({
  source,
  family,
  draft,
  start,
  revision,
  onClose,
  onSaved,
  onRecords,
}) {
  const [id, focus] = useState(start),
    [panel, open] = useState(""),
    [trail, trace] = useState([]),
    [query, search] = useState(""),
    [time, travel] = useState(null),
    [page, turn] = useState(0);
  const [data, update] = useState(empty),
    [notice, say] = useState(""),
    [busy, wait] = useState(false),
    [events, record] = useState([]);
  const [narrow, resize] = useState(innerWidth < 680);
  const remember =
    source.mode === "static" || source.permissions?.mode === "local";
  const visitKey =
    "rootline:visits:" +
    source.treeId +
    ":" +
    source.rootId +
    ":" +
    seed(Object.keys(family).join("|"));
  const [visits, mark] = useState(() => {
    if (remember)
      try {
        const saved = JSON.parse(localStorage.getItem(visitKey));
        if (Array.isArray(saved))
          return saved.filter((v) => Object.hasOwn(family, v));
      } catch {}
    return [];
  });
  useEffect(() => {
    if (remember)
      try {
        localStorage.setItem(visitKey, JSON.stringify(visits));
      } catch {}
  }, [visits, visitKey]);
  const [arrival, arrive] = useState([50, 46]);
  const [flight, fly] = useState(null);
  const [hint, explain] = useState("");

  useEffect(() => {
    if (!flight) return;
    const timer = setTimeout(
      () => {
        go(flight.person, "Journal");
        explain(
          person.name + " → " + flight.person.name + " · " + flight.reason,
        );
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 850,
    );
    return () => clearTimeout(timer);
  }, [flight]);
  const camera = useCamera();
  const person = family[id] || family[start];
  const role = source.permissions?.role || "OWNER",
    owner = role === "OWNER";
  const online =
    source.mode === "database" && !draft && role !== "VIEWER" && !source.shared;
  const url = "/api/trees/" + source.treeId + "/garden";
  const photo = (m, small = false) =>
    url + "/photo/" + m.id + (small ? "?small=1" : "");
  const people = useMemo(
    () => Object.values(family).filter((p) => !p.placeholder),
    [family],
  );
  const byUid = useMemo(
    () => new Map(people.map((p) => [p.uuid, p])),
    [people],
  );
  const approved = data.memories.filter(
    (m) => m.status === "approved" && byUid.has(m.person_id),
  );
  const pending = data.memories.filter(
    (m) => m.status === "pending" && byUid.has(m.person_id),
  );
  const byPerson = new Map();
  for (const m of approved) {
    if (!byPerson.has(m.person_id)) byPerson.set(m.person_id, []);
    byPerson.get(m.person_id).push(m);
  }
  const stories = (p) => byPerson.get(p.uuid) || [];
  const memoryPlaces = new Set(
    stories(person)
      .map((m) => m.place)
      .filter(Boolean),
  );

  const seen = useMemo(
    () =>
      new Set(
        [...data.visited.map((v) => byUid.get(v)?.id), ...visits].filter(
          (v) => family[v],
        ),
      ),
    [data, visits, byUid, family],
  );
  const links = useMemo(() => relatives(family, person), [family, person]);
  const spots = narrow ? portrait : desktop;
  const group = links.slice(page * spots.length, (page + 1) * spots.length);
  const first = useMemo(
    () =>
      people.reduce(
        (min, p) => Math.min(min, year(p.birth) || now, year(p.death) || now),
        now,
      ),
    [people],
  );
  const years =
    time === null
      ? null
      : people.filter((p) =>
          ["Recorded lifespan", "Birth recorded", "Death recorded"].includes(
            atYear(p, time),
          ),
        );
  const season =
    time === null
      ? "summer"
      : ["winter", "spring", "summer", "autumn"][Math.floor(time / 10) % 4];
  const daily =
    people[seed(new Date().toISOString().slice(0, 10)) % people.length];
  const guide = links
    .map((l) => {
      const common = stories(l.person).find((m) => memoryPlaces.has(m.place));
      return {
        ...l,
        score: common ? 4 : stories(l.person).length ? 3 : l.connection ? 2 : 1,
        reason: common
          ? "Memories from " + common.place
          : l.connection ||
            (stories(l.person).length ? "A family memory" : l.relation),
      };
    })
    .sort(
      (a, b) =>
        Number(seen.has(a.person.id)) - Number(seen.has(b.person.id)) ||
        b.score - a.score,
    )[0];
  useEffect(() => {
    const fn = () => {
      resize(innerWidth < 680);
      turn(0);
    };
    addEventListener("resize", fn);
    return () => removeEventListener("resize", fn);
  }, []);
  useEffect(() => {
    if (!online) return;
    let live = true;
    const load = () =>
      api(url)
        .then((d) => {
          if (live) update(d);
        })
        .catch((e) => {
          if (live) {
            say(e.message);
            update(empty);
          }
        });
    load();
    const timer = setInterval(load, 15000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [url, online]);
  useEffect(() => {
    mark((v) => (v.includes(id) ? v : [...v, id]));
    if (online && person.uuid && source.permissions?.mode === "private")
      api(url, { action: "visit", person: person.uuid }).catch((e) =>
        say(e.message),
      );
    record([]);
    let active = true;
    if (online && role !== "CONTRIBUTOR" && person.uuid)
      api(
        "/api/trees/" +
          source.treeId +
          "/people/" +
          encodeURIComponent(person.id) +
          "/records",
      )
        .then((r) => {
          if (active) record(r.events);
        })
        .catch((e) => {
          if (active) say(e.message);
        });
    return () => {
      active = false;
    };
  }, [id]);
  async function save(payload) {
    wait(true);
    say("");
    try {
      if (payload.action === "promote") {
        const result = await api(url + "/promote", {
          memory: payload.memory,
          expectedRevision: revision,
          requestId: crypto.randomUUID(),
        });
        onSaved(result.archive);
      } else await api(url, { person: person.uuid, ...payload });
      update(await api(url));
      if (payload.action === "plant") {
        open("Journal");
        say(
          owner
            ? "Your memory has bloomed."
            : "Your memory is awaiting owner approval.",
        );
      }
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  function go(p, next = "", back = false) {
    arrive(spots[group.findIndex((l) => l.person.id === p.id)] || [50, 46]);
    fly(null);
    explain("");
    if (p.id !== id)
      trace(back ? trail.slice(0, -1) : [...trail.slice(-29), id]);
    focus(p.id);
    turn(0);
    camera.reset();
    open(next);
    say("");
    search("");
  }
  function flower(p, [x, y], relation, primary = false) {
    const memories = stories(p),
      face = memories.find((m) => m.portrait && m.photo);
    const label = time === null ? relation : atYear(p, time);
    return (
      <button
        className={
          "flower " +
          (primary ? "heart " : "") +
          (label === "Outside lifespan" ? "past" : "")
        }
        key={p.id}
        style={{ left: x + "%", top: y + "%" }}
        onClick={() => (primary ? open("Journal") : go(p))}
        aria-label={
          primary ? "Open journal for " + p.name : relation + " · " + p.name
        }
      >
        <Bloom
          person={p}
          photo={face && photo(face, true)}
          main={primary}
          memory={memories.length > 0}
        />
        {primary && !flight && <Butterfly />}
        {memories.length > 0 && <b className="bud">{memories.length}</b>}
        <span>
          {p.name}
          <small>{label}</small>
        </span>
      </button>
    );
  }
  function row(p, caption, next = "Journal") {
    return (
      <button className="g-row" key={p.id} onClick={() => go(p, next)}>
        {p.name}
        <small>{caption}</small>
      </button>
    );
  }
  function story(m) {
    return (
      <article key={m.id}>
        <strong>{byUid.get(m.person_id)?.name}</strong>
        {m.photo && (
          <a href={photo(m)} target="_blank" rel="noreferrer">
            <img src={photo(m)} loading="lazy" alt={m.story} />
          </a>
        )}
        <p>{m.story}</p>
        <small>
          {[m.happened, m.place, m.author].filter(Boolean).join(" · ")}
        </small>
        {owner && (
          <div>
            {(m.status === "pending"
              ? ["approve", "decline"]
              : m.promoted
                ? ["withdraw"]
                : ["promote", "withdraw"]
            ).map((action) => (
              <button
                disabled={busy}
                key={action}
                onClick={() => {
                  if (
                    action === "approve" ||
                    confirm(
                      action === "promote"
                        ? "Copy to genealogy records for export? Withdrawing this memory later will keep the record copy."
                        : action + " this memory?",
                    )
                  )
                    save({ action, memory: m.id });
                }}
              >
                {action === "promote"
                  ? "Add to family records"
                  : action[0].toUpperCase() + action.slice(1)}
              </button>
            ))}
          </div>
        )}
      </article>
    );
  }
  const life = [
    ...events.map((e) => [
      e.date_original,
      {
        BIRT: "Born",
        DEAT: "Died",
        OCCU: "Occupation",
        MARR: "Married",
        RESI: "Residence",
        BURI: "Burial",
        EDUC: "Education",
      }[e.gedcom_tag] ||
        e.type_text ||
        e.gedcom_tag,
      e.value_text,
      e.place_name,
    ]),
    ...[
      ["birth", "Born"],
      ["death", "Died"],
    ]
      .filter(
        ([k]) =>
          person[k] &&
          !events.some(
            (e) => e.gedcom_tag === (k === "birth" ? "BIRT" : "DEAT"),
          ),
      )
      .map(([k, l]) => [person[k], l, k === "birth" ? person.birthplace : ""]),
  ].sort((a, b) => (year(a[0]) || Infinity) - (year(b[0]) || Infinity));
  const matches =
    panel === "Discover"
      ? (years || people).filter((p) =>
          p.name.toLowerCase().includes(query.toLowerCase()),
        )
      : [];
  return (
    <Modal
      title="Garden of Generations"
      variant="garden"
      onClose={() => (panel ? open("") : onClose(id))}
    >
      <div className={"grove " + season}>
        <div className="scenery" />
        {seen.size >= 3 &&
          Array.from({ length: seen.size >= 6 ? 16 : 8 }, (_, i) => (
            <span
              aria-hidden="true"
              className={i < 8 ? "pollen" : "floatingPetal"}
              key={i}
              style={{
                left: ((i * 41) % 100) + "%",
                animationDelay: -i * 3.7 + "s",
              }}
            />
          ))}
        {trail.length > 0 && (
          <div className="light-trail" aria-label="Visited flowers">
            {trail.slice(-6).map((v, i) => (
              <button
                title={"Return to " + family[v]?.name}
                key={i}
                onClick={() => go(family[v])}
              >
                <span>{family[v]?.name?.[0]}</span>
              </button>
            ))}
          </div>
        )}
        {Array.from(
          { length: Math.min(48, 14 + seen.size * 3 + approved.length) },
          (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 37) % 101) + "%",
                top: ((i * 73) % 97) + "%",
                animationDelay: -i * 0.47 + "s",
              }}
            />
          ),
        )}
        <div className="g-top">
          <button onClick={() => onClose(id)}>‹ Atlas</button>
          <div>
            <small>ROOTLINE</small>
            <h2>Garden of Generations</h2>
          </div>
          <button onClick={() => open("Discover")}>Discover</button>
        </div>
        <div className="meadow" {...camera.handlers}>
          <div className="camera" style={camera.style}>
            <div
              className="branches"
              key={id + page}
              style={{
                "--fromX": arrival[0] - 50 + "%",
                "--fromY": arrival[1] - 46 + "%",
              }}
            >
              {flight && (
                <div
                  className="traveller"
                  style={{ left: flight.x + "%", top: flight.y + "%" }}
                >
                  <Butterfly />
                </div>
              )}
              <Vines
                spots={spots.slice(0, group.length)}
                active={group.findIndex((l) => l.person === guide?.person)}
              />
              {group.map((l, i) => flower(l.person, spots[i], l.relation))}
              {flower(person, [50, 46], "Open journal", true)}
            </div>
          </div>
        </div>
        <div className="g-tools">
          {trail.length > 0 && (
            <button
              aria-label="Back along trail"
              onClick={() => go(family[trail.at(-1)], "", true)}
            >
              ↶
            </button>
          )}
          <button aria-label="Zoom in" onClick={() => camera.zoom(1.2)}>
            +
          </button>
          <button aria-label="Center garden" onClick={camera.reset}>
            ◎
          </button>
          <button aria-label="Zoom out" onClick={() => camera.zoom(0.82)}>
            −
          </button>
          {links.length > spots.length && (
            <button
              onClick={() =>
                turn((page + 1) % Math.ceil(links.length / spots.length))
              }
            >
              More ›
            </button>
          )}
        </div>
        <div className="g-bottom">
          <div className="g-actions">
            <button onClick={() => open("Field journal")}>
              Journal · {seen.size}
            </button>
            {guide && (
              <button
                className="follow"
                disabled={!!flight}
                onClick={() => {
                  const index = links.findIndex(
                    (l) => l.person === guide.person,
                  );
                  turn(Math.floor(index / spots.length));
                  camera.reset();
                  const [x, y] = spots[index % spots.length];
                  fly({ ...guide, x, y });
                }}
              >
                Follow the butterfly
              </button>
            )}
            {online && (
              <button onClick={() => open(owner ? "Greenhouse" : "Memories")}>
                {owner
                  ? "Greenhouse" +
                    (pending.length ? " · " + pending.length : "")
                  : "Memories"}
              </button>
            )}
          </div>
          <div className="river">
            <label htmlFor="river">River of Time</label>
            <input
              id="river"
              type="range"
              min={first}
              max={now}
              value={time ?? now}
              onChange={(e) => travel(Number(e.target.value))}
            />
            <button
              onClick={() => {
                if (time === null) travel(now);
                else open("Discover");
              }}
            >
              {time === null ? "Today" : time + " · " + years.length}
            </button>
            {time !== null && (
              <button onClick={() => travel(null)}>Present</button>
            )}
          </div>
        </div>
        {notice && !panel && (
          <button className="g-note" onClick={() => say("")}>
            {notice} ×
          </button>
        )}
      </div>
      {panel && (
        <Modal
          title={panel === "Journal" ? person.name : panel}
          onClose={() => open("")}
        >
          <div className="g-pages" key={id + panel}>
            {hint && panel === "Journal" && (
              <p className="connection">{hint}</p>
            )}
            {draft && <p>Save your database draft before planting memories.</p>}
            {notice && <p role="status">{notice}</p>}
            {panel === "Journal" && (
              <>
                <p>
                  {[person.occupation, person.bio].filter(Boolean).join(" · ")}
                </p>
                {life.map(([date, ...rest], i) => (
                  <button
                    key={i}
                    disabled={!year(date)}
                    className="g-row"
                    onClick={() => {
                      travel(year(date));
                      open("");
                    }}
                  >
                    {date || "Undated"}
                    <small>{rest.filter(Boolean).join(" · ")}</small>
                  </button>
                ))}
                {online && person.uuid && (
                  <button onClick={() => open("Plant a memory")}>
                    Plant a memory
                  </button>
                )}
                <button onClick={() => onRecords(id)}>Person details</button>
                {stories(person).map(story)}
                {guide && (
                  <>
                    <h3>Follow the butterfly</h3>
                    {row(guide.person, guide.reason)}
                  </>
                )}
                <h3>Family paths</h3>
                {links.map((l) =>
                  row(
                    l.person,
                    [l.relation, l.connection].filter(Boolean).join(" · "),
                  ),
                )}
              </>
            )}
            {panel === "Plant a memory" && <Plant save={save} busy={busy} />}
            {panel === "Field journal" && (
              <>
                <p>
                  {seen.size} flowers visited · {approved.length} memories. Each
                  discovery brings more fireflies to the garden.
                </p>
                <h3>Garden gifts</h3>
                <p>
                  {seen.size >= 3
                    ? "✧ Golden pollen unlocked"
                    : "Visit three flowers for golden pollen"}{" "}
                  ·{" "}
                  {seen.size >= 6
                    ? "✧ Falling petals unlocked"
                    : "Visit six flowers for falling petals"}
                </p>
                <h3>Your trail</h3>
                <p>{[...trail, id].map((v) => family[v]?.name).join(" → ")}</p>
                {[...seen]
                  .reverse()
                  .map((v) => row(family[v], family[v].birthplace))}
              </>
            )}
            {panel === "Discover" && (
              <>
                {daily && (
                  <>
                    <h3>Today’s discovery</h3>
                    {row(daily, daily.birthplace)}
                    <button
                      onClick={() =>
                        go(
                          people[Math.floor(Math.random() * people.length)],
                          "Journal",
                        )
                      }
                    >
                      Surprise me
                    </button>
                  </>
                )}
                {time !== null && (
                  <p>
                    {years.length} with a recorded lifespan or milestone in{" "}
                    {time}. Incomplete and approximate dates can leave gaps.
                  </p>
                )}
                <label>
                  Find a person
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                {matches
                  .slice(0, 60)
                  .map((p) =>
                    row(p, [p.birth, p.birthplace].filter(Boolean).join(" · ")),
                  )}
                {matches.length > 60 && (
                  <p>Showing 60. Type a name to narrow the list.</p>
                )}
              </>
            )}
            {panel === "Greenhouse" && (
              <>
                <h3>Awaiting approval · {pending.length}</h3>
                {pending.map(story)}
                {source.permissions?.mode === "private" && (
                  <>
                    <h3>Living profile access · {person.name}</h3>
                    <p>
                      Invite contributors in Tree tools. Choose a living person
                      in the garden to share their basic profile and approved
                      memories. Restrictions still apply.
                    </p>
                    {data.members.map((m) => {
                      const granted = m.grants.includes(person.uuid);
                      return (
                        <button
                          key={m.id}
                          disabled={
                            busy ||
                            (!granted && person.livingStatus !== "LIVING")
                          }
                          onClick={() =>
                            save({
                              action: granted ? "revoke" : "grant",
                              member: m.id,
                            })
                          }
                        >
                          {granted ? "Revoke access for " : "Share with "}
                          {m.username}
                        </button>
                      );
                    })}
                  </>
                )}
              </>
            )}
            {["Greenhouse", "Memories"].includes(panel) && (
              <>
                <h3>Recently planted</h3>
                {approved.length ? (
                  approved.map(story)
                ) : (
                  <p>Open a person’s flower to plant the first memory.</p>
                )}
              </>
            )}
          </div>
        </Modal>
      )}
    </Modal>
  );
}
