// Compiled from the v7.0.18 FamilySearch extracted-files TSVs. See NOTICE.
const { schema, types, enums } = require("./rules.json");
const calendars = {
  GREGORIAN: "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC",
  JULIAN: "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC",
  HEBREW: "TSH CSH KSL TVT SHV ADR ADS NSN IYR SVN TMZ AAV ELL",
  FRENCH_R: "VEND BRUM FRIM NIVO PLUV VENT GERM FLOR PRAI MESS THER FRUC COMP",
};
function dateValid(value, type = "type-Date") {
  const single = (s) => {
    const m =
      /^(?:([A-Z_][A-Z_0-9]*) )?(?:(?:(\d{1,2}) )?([A-Z_][A-Z_0-9]*) )?(\d+)(?: (BCE|_[A-Z0-9_]+))?$/.exec(
        s,
      );
    if (!m) return false;
    let [, cal, day, month, y, epoch] = m;
    if (
      !month &&
      cal &&
      !Object.hasOwn(calendars, cal) &&
      !cal.startsWith("_")
    ) {
      month = cal;
      cal = null;
    }
    if (type === "type-Date#exact" && (!day || cal || epoch)) return false;
    const months = calendars[cal || "GREGORIAN"]?.split(" ");
    if (!months) return cal.startsWith("_");
    if (month && !months.includes(month)) return false;
    if (!day) return true;
    if (!cal || cal === "GREGORIAN" || cal === "JULIAN") {
      const leap =
        y % 4 === 0 && (cal === "JULIAN" || y % 100 !== 0 || y % 400 === 0);
      return (
        +day > 0 &&
        +day <=
          [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
            months.indexOf(month)
          ]
      );
    }
    return +day > 0 && +day <= 30;
  };
  if (type === "type-Date#exact") return single(value);
  if (value.startsWith("FROM "))
    return (
      value.slice(5).split(" TO ").length <= 2 &&
      value.slice(5).split(" TO ").every(single)
    );
  if (value.startsWith("TO ")) return single(value.slice(3));
  if (type === "type-Date#period") return false;
  if (value.startsWith("BET ")) {
    const parts = value.slice(4).split(" AND ");
    return parts.length === 2 && parts.every(single);
  }
  return single(value.replace(/^(ABT|AFT|BEF|CAL|EST) /, ""));
}
function diagnostics(parsed) {
  const issues = [];
  function warn(node, message) {
    if (issues.length < 100)
      issues.push("Line " + node.line + " · " + node.tag + " " + message);
  }
  function visit(node, parent) {
    if (node.tag.startsWith("_")) return;
    const rule = schema[parent]?.[node.tag];
    if (!rule)
      return warn(node, "is not defined under " + (parent || "document"));
    const [key] = rule,
      type = types[key],
      v = node.value;
    const counts = new Map();
    for (const c of node.children)
      counts.set(c.tag, (counts.get(c.tag) || 0) + 1);
    for (const [tag, [, card]] of Object.entries(schema[key] || {})) {
      if (card[1] === "1" && !counts.has(tag)) warn(node, "requires " + tag);
      if (card.endsWith(":1}") && counts.get(tag) > 1)
        warn(node, "permits one " + tag);
    }
    if (type?.startsWith("@")) {
      const target = type.slice(9, -2);
      if (
        !node.pointer ||
        (node.pointer !== "@VOID@" &&
          parsed.xrefs.get(node.pointer)?.tag !== target)
      )
        warn(node, "requires a pointer to " + target);
    } else if (node.pointer) warn(node, "does not take a pointer");
    else if (type === "" && v) warn(node, "does not take a payload");
    else if (type === "Y|<NULL>" && v && v !== "Y")
      warn(node, "accepts Y or an empty payload");
    else if (
      type?.startsWith("type-Date") &&
      !(key === "DATE" && !v && counts.has("PHRASE")) &&
      !dateValid(v, type)
    )
      warn(node, "has an invalid date expression");
    else if (
      enums[key] &&
      (type === "type-List#Enum" ? v.split(/, */) : [v]).some(
        (x) => !x.startsWith("_") && !enums[key].includes(x),
      )
    )
      warn(node, "expects " + enums[key].join(", "));
    else if (type === "nonNegativeInteger" && !/^\d+$/.test(v))
      warn(node, "expects a non-negative integer");
    else if (
      type === "Language" &&
      !/^[a-zA-Z]{1,8}(-[A-Za-z0-9]{1,8})*$/.test(v)
    )
      warn(node, "expects a language tag");
    else if (
      type === "type-Time" &&
      !/^(?:[01]?\d|2[0-3]):[0-5]\d(?::(?:[0-5]\d|60)(?:\.\d+)?)?Z?$/.test(v)
    )
      warn(node, "expects a time");
    else if (
      type === "type-Age" &&
      v &&
      !/^[<>]?(?:\d+y ?)?(?:\d+m ?)?(?:\d+w ?)?(?:\d+d)?$/.test(v)
    )
      warn(node, "has an invalid age");
    else if (
      type === "type-Latitude" &&
      (!/^[NS]\d+(?:\.\d+)?$/.test(v) || +v.slice(1) > 90)
    )
      warn(node, "expects N or S and a latitude");
    else if (
      type === "type-Longitude" &&
      (!/^[EW]\d+(?:\.\d+)?$/.test(v) || +v.slice(1) > 180)
    )
      warn(node, "expects E or W and a longitude");
    else if (type === "mediaType" && !/^\S+\/\S+$/.test(v))
      warn(node, "expects a media type");
    else if (type === "type-Name" && ![0, 2].includes(v.split("/").length - 1))
      warn(node, "has unmatched surname delimiters");
    for (const c of node.children) visit(c, key);
  }
  parsed.records.forEach((n) => visit(n, ""));
  return issues;
}
module.exports = { diagnostics, dateValid };
