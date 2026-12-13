// Edit the source forest in place, retaining repeated assertions, evidence,
// extension records, file references and every original pointer.
const { child, children, serializeGedcom } = require("../gedcom");
function overlay(archive, original, plan, generated, people, refs, families) {
  const { records, xrefs } = plan.parsed;
  let pos = 0;
  function fresh() {
    let id;
    do {
      id = "@RL" + ++pos + "@";
    } while (xrefs.has(id));
    return id;
  }
  const originals = new Map();
  // Archive property enumeration may sort numeric IDs. Use import order when available.
  original.gedcomOrder.forEach((k, i) => originals.set(k, plan.individuals[i]));
  const ids = new Map();
  const byId = new Map();
  const additions = [];
  const newIndividuals = generated.filter((n) => n.tag === "INDI");
  function replace(owner, tag, next) {
    const prev = child(owner, tag);
    if (!prev) {
      if (next) owner.children.push(next);
      return;
    }
    if (!next) {
      owner.children.splice(owner.children.indexOf(prev), 1);
      return;
    }
    prev.value = next.value;
    if (tag === "DATE") {
      prev.children = prev.children
        .filter((n) => n.tag !== "PHRASE")
        .concat(next.children);
    }
  }
  for (const [i, p] of people.entries()) {
    const n = newIndividuals[i],
      old = originals.get(p.id),
      before = original.family[p.id];
    const record = old || n;
    record.xref = old?.xref || fresh();
    ids.set(refs.get(p.id), record.xref);
    byId.set(p.id, record);
    if (!old) {
      n.children = n.children.filter((c) => !["FAMC", "FAMS"].includes(c.tag));
      additions.push(n);
      continue;
    }
    for (const [prop, tag] of Object.entries({
      name: "NAME",
      bio: "NOTE",
      occupation: "OCCU",
      gender: "SEX",
    })) {
      if (p[prop] !== before[prop]) replace(old, tag, child(n, tag));
    }
    for (const [prop, tag, key] of [
      ["birth", "BIRT", "DATE"],
      ["birthplace", "BIRT", "PLAC"],
      ["death", "DEAT", "DATE"],
    ]) {
      if (p[prop] === before[prop]) continue;
      const event = child(old, tag);
      if (!event) replace(old, tag, child(n, tag));
      else replace(event, key, child(child(n, tag), key));
    }
  }
  const changed = people.some(
    (p) =>
      !original.family[p.id] ||
      ["fatherId", "motherId", "siblingIds", "spouseIds", "spouseId"].some(
        (k) =>
          JSON.stringify(p[k]) !== JSON.stringify(original.family[p.id][k]),
      ),
  );
  if (changed) {
    const newFamilies = generated.filter((n) => n.tag === "FAM");
    families.forEach((f, i) => {
      const n = newFamilies[i];
      for (const c of n.children) c.pointer = ids.get(c.pointer);
      const partners = n.children
        .filter((c) => c.tag !== "CHIL")
        .map((c) => c.pointer);
      const kids = children(n, "CHIL").map((c) => c.pointer);
      const match = plan.families.find((old) => {
        const prev = old.children.filter(plan.isPartner).map((c) => c.pointer);
        return partners.length
          ? prev.length === partners.length &&
              partners.every((p) => prev.includes(p))
          : !prev.length &&
              kids.every((k) =>
                children(old, "CHIL").some((c) => c.pointer === k),
              );
      });
      const target = match || n;
      if (!match) {
        n.xref = fresh();
        additions.push(n);
      } else
        for (const kid of children(n, "CHIL"))
          if (!children(match, "CHIL").some((c) => c.pointer === kid.pointer))
            match.children.push(kid);
      if (!target.xref) target.xref = fresh();
      for (const [tag, list] of [
        ["FAMS", f.partners],
        ["FAMC", f.children],
      ])
        for (const link of list) {
          const person = byId.get(link.personId);
          if (!children(person, tag).some((c) => c.pointer === target.xref))
            person.children.push({ tag, pointer: target.xref, children: [] });
        }
    });
  }
  // A legacy source normally has no root marker. Retain the user's choice
  // across both export formats without reusing a vendor's extension name.
  const header = records[0], root = byId.get(archive.rootId);
  const marker = header.children.find(n => plan.ownExtension(n.tag, 'root'));
  if (root && marker) marker.pointer = root.xref;
  else if (root && archive.rootId !== original.rootId) {
    let schema = child(header, 'SCHMA');
    if (!schema) {
      schema = {tag: 'SCHMA', children: []};
      header.children.push(schema);
    }
    let tag = children(schema, 'TAG').find(n => n.value.endsWith(' urn:rootline:gedcom:root'))?.value.split(' ')[0];
    if (!tag) {
      tag = '_ROOTLINE_ROOT';
      const used = new Set(children(schema, 'TAG').map(n => n.value.split(' ')[0]));
      for (const n of header.children) used.add(n.tag);
      while (used.has(tag)) tag += '_';
      schema.children.push({tag:'TAG', value:tag+' urn:rootline:gedcom:root', children:[]});
    }
    header.children.push({tag,pointer:root.xref,children:[]});
  }
  const trailer = records.pop();
  for (const record of additions) records.push(record);
  records.push(trailer);
  return {
    source: serializeGedcom(records),
    people: people.length,
    families: records.filter((n) => n.tag === "FAM").length,
    warnings: [],
  };
}
module.exports = overlay;
