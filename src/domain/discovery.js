const { getSiblings, getSpouses, getChildren } = require("./graph");
function seed(text) {
  return Array.from(text).reduce(
    (v, c) => (v * 31 + c.codePointAt(0)) >>> 0,
    17,
  );
}
// Only unqualified Gregorian years support a definite time window.
function year(value) {
  const m =
    /^(?:(?:\d{1,2} )?(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC) )?(\d{1,4})$/i.exec(
      String(value || "").trim(),
    );
  return m ? Number(m[1]) : null;
}
function span(p, today = new Date().getFullYear()) {
  const start = year(p.birth),
    end =
      year(p.death) || (!p.death && p.livingStatus === "LIVING" ? today : null);
  return start && end && start <= end ? [start, end] : null;
}
function atYear(p, t) {
  const range = span(p);
  if (!range)
    return year(p.birth) === t
      ? "Birth recorded"
      : year(p.death) === t
        ? "Death recorded"
        : "Dates uncertain";
  return t < range[0] || t > range[1]
    ? "Outside lifespan"
    : "Recorded lifespan";
}
function relatives(family, p) {
  const links = new Map();
  function add(person, relation) {
    if (!person || person.id === p.id || links.has(person.id)) return;
    const a = span(p),
      b = span(person);
    let connection = "";
    if (p.birthplace && p.birthplace === person.birthplace)
      connection = "Both born in " + p.birthplace;
    else if (a && b && Math.max(a[0], b[0]) < Math.min(a[1], b[1]))
      connection =
        "Shared years " + Math.max(a[0], b[0]) + "–" + Math.min(a[1], b[1]);
    links.set(person.id, { person, relation, connection });
  }
  add(family[p.motherId], "Parent");
  add(family[p.fatherId], "Parent");
  getSpouses(p.id, family).forEach((q) => add(q, "Partner"));
  getSiblings(p.id, family).forEach((q) => add(q, "Sibling"));
  getChildren(p.id, family).forEach((q) => add(q, "Child"));
  return [...links.values()];
}
module.exports = { seed, year, span, atYear, relatives };
