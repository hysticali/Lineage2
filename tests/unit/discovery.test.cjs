const { test } = require("node:test");
const assert = require("node:assert/strict");
const { atYear, span, relatives } = require("../../src/domain/discovery");
const { pack, unpack } = require("../../src/domain/gedzip");
const {
  importBrowserGedcom,
  exportBrowserGedcom,
  previewBrowserGedcom,
} = require("../../src/domain/browser-gedcom");
const { dateValid } = require("../../src/domain/gedcom7/validate");
const { schema, types } = require("../../src/domain/gedcom7/rules.json");
test("time travel distinguishes milestones from known lifespans and uncertain dates", () => {
  assert.equal(span({ birth: "1900" }), null);
  assert.equal(span({ birth: "ABT 1900", death: "1980" }), null);
  assert.equal(atYear({ birth: "1900" }, 1900), "Birth recorded");
  const family = {
    p: { id: "p", name: "Child", fatherId: "f", birth: "1910", death: "1982" },
    f: { id: "f", name: "Parent", birth: "1880", death: "1968" },
  };
  assert.equal(
    relatives(family, family.p)[0].connection,
    "Shared years 1910–1968",
  );
});
const source =
  "\uFEFF0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @P@ INDI\n1 NAME Ana\n2 TRAN Annie\n3 LANG en\n1 SNOTE @N@\n1 OBJE @O@\n0 @N@ SNOTE Family tale\n0 @O@ OBJE\n1 FILE images/our%20home.jpg\n2 FORM image/jpeg\n0 TRLR\n";
test("GEDZIP retains exact bytes, multilingual names and shared notes after browser edits", () => {
  const media = [{ name: "images/our home.jpg", data: "AQID" }];
  const result = unpack(pack(source, media));
  assert.deepEqual(result, { source, media });
  const { archive } = importBrowserGedcom(result.source);
  archive.family.p.name = "Anne";
  const edited = exportBrowserGedcom(archive).source;
  assert.match(edited, /1 NAME Anne\n2 TRAN Annie/);
  assert.match(edited, /0 @N@ SNOTE Family tale/);
  assert.deepEqual(unpack(pack(edited, media)).media, media);
  assert.throws(() => pack(source, []), /Missing/);
  assert.throws(() => pack(source.replace("images", ".."), media), /Unsafe/);
});
test("GEDCOM 7.0.18 structure, cardinality, pointer, enumeration and calendar checks", () => {
  for (const table of Object.values(schema))
    for (const [key, card] of Object.values(table)) {
      assert.ok(Object.hasOwn(types, key), key);
      assert.match(card, /^\{[01]:[1M]\}$/);
    }
  assert.deepEqual(
    previewBrowserGedcom(source).warnings.filter((w) => w.startsWith("Line ")),
    [],
  );
  const issues = previewBrowserGedcom(
    source
      .replace("1 NAME Ana", "1 SEX Z\n1 SEX M\n1 NAME Ana")
      .replace("1 SNOTE @N@", "1 SNOTE @O@"),
  ).warnings.join(" ");
  assert.match(issues, /permits one SEX/);
  assert.match(issues, /SEX expects/);
  assert.match(issues, /pointer to SNOTE/);
  assert.ok(dateValid("BET JULIAN 1 MAR 1600 AND 2 MAY 1610"));
  assert.ok(dateValid("HEBREW TSH 5740"));
  assert.ok(dateValid("FRENCH_R 2 VEND 3"));
  assert.ok(!dateValid("29 FEB 1900"));
});

test("all standard placements and cardinalities are checked using the same validator as preview", () => {
  const { diagnostics } = require("../../src/domain/gedcom7/validate");
  const paths = new Map([["", []]]);
  for (const [key, path] of paths)
    for (const [tag, [next]] of Object.entries(schema[key] || {})) {
      if (!paths.has(next)) paths.set(next, [...path, tag]);
    }
  const node = (tag, children = []) => ({ tag, children, value: "", line: 1 });
  function check(path, children) {
    for (const tag of path.slice().reverse()) children = [node(tag, children)];
    return diagnostics({ records: children, xrefs: new Map() }).join("|");
  }
  let count = 0;
  for (const [parent, table] of Object.entries(schema)) {
    const path = paths.get(parent);
    assert.ok(path, parent);
    for (const [tag, [key, card]] of Object.entries(table)) {
      const one = check(path, [node(tag)]);
      assert.ok(!one.includes(tag + " is not defined under " + parent), key);
      if (card.startsWith("{1"))
        assert.ok(check(path, []).includes("requires " + tag), key);
      if (card.endsWith(":1}"))
        assert.ok(
          check(path, [node(tag), node(tag)]).includes("permits one " + tag),
          key,
        );
      count++;
    }
  }
  assert.ok(count >= 1379);
});
