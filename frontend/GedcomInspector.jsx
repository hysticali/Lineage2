import React from "react";
import gedcom from "../src/domain/gedcom";
import validation from "../src/domain/gedcom7/validate";

// Inspect only the bytes selected for exchange. The server already filters
// shared exports, so this view cannot follow pointers into private records.
export default function GedcomInspector({ source }) {
  const [expanded, setExpanded] = React.useState(false);
  return (
    <details onToggle={(e) => setExpanded(e.currentTarget.open)}>
      <summary>Inspect GEDCOM records and validation</summary>
      {expanded && <Records source={source} />}
    </details>
  );
}
function Records({ source }) {
  const [term, search] = React.useState("");
  const [page, turn] = React.useState(0);
  const [target, select] = React.useState(null);
  const parsed = React.useMemo(() => gedcom.parseGedcom(source), [source]);
  const issues = React.useMemo(() => validation.diagnostics(parsed), [parsed]);
  const rows = React.useMemo(() => {
    const list = [];
    function add(n, level) {
      list.push({
        node: n,
        level,
        text: [n.xref, n.tag, n.pointer || n.value].filter(Boolean).join(" "),
      });
      for (const c of n.children) add(c, level + 1);
    }
    for (const n of parsed.records) add(n, 0);
    return list;
  }, [parsed]);
  const matches = React.useMemo(
    () =>
      term
        ? rows.filter((r) => r.text.toLowerCase().includes(term.toLowerCase()))
        : rows,
    [rows, term],
  );
  const start = page * 40;
  return (
    <section className="gedcom-inspect">
      <p>
        {parsed.records.length} records · {rows.length} structures ·{" "}
        {issues.length === 100 ? "100+" : issues.length} schema warnings
      </p>
      {parsed.version.startsWith("5.") && <p>Showing the GEDCOM 7 conversion of this GEDCOM {parsed.version} file. Added structures have line numbers after the original file.</p>}
      <p>
        Checks placement, repetition, pointers and selected values against
        GEDCOM 7.0.18. Additional semantic review may be needed.
      </p>
      {issues.length > 0 && (
        <ul>
          {issues.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      )}
      <label>
        Find tag, reference or text
        <input
          type="search"
          value={term}
          onChange={(e) => {
            search(e.target.value);
            turn(0);
            select(null);
          }}
        />
      </label>
      {target && (
        <button
          onClick={() => {
            search(target.term);
            turn(target.page);
            select(null);
          }}
        >
          Back to results
        </button>
      )}
      <p>
        {matches.length ? start + 1 : 0}–{Math.min(matches.length, start + 40)}{" "}
        of {matches.length}
      </p>
      {matches.slice(start, start + 40).map(({ node, level, text }) => (
        <div
          key={node.line}
          style={{
            marginInlineStart: Math.min(level, 6) * 10,
            overflowWrap: "anywhere",
            whiteSpace: "pre-wrap",
          }}
        >
          <code>
            {node.line} · {text}
          </code>
          {parsed.xrefs.has(node.pointer) && (
            <button
              onClick={() => {
                const ref = parsed.xrefs.get(node.pointer);
                select({ term, page });
                search("");
                turn(Math.floor(rows.findIndex((r) => r.node === ref) / 40));
              }}
            >
              Go to line {parsed.xrefs.get(node.pointer).line}
            </button>
          )}
        </div>
      ))}
      <button disabled={!page} onClick={() => turn(page - 1)}>
        Previous records
      </button>
      <button
        disabled={start + 40 >= matches.length}
        onClick={() => turn(page + 1)}
      >
        Next records
      </button>
    </section>
  );
}
