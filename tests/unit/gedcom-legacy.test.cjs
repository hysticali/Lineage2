const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseGedcom, child } = require('../../src/domain/gedcom');
const { exportLegacy } = require('../../src/domain/gedcom-legacy');
const {
  importBrowserGedcom,
  exportBrowserGedcom,
  previewBrowserGedcom,
} = require('../../src/domain/browser-gedcom');
const example = readFileSync(
  join(__dirname, '../fixtures/ancestry.ged'),
  'utf8',
);
const legacy = (body) =>
  '0 HEAD\n1 GEDC\n2 VERS 5.5\n1 CHAR ASCII\n0 @I1@ INDI\n1 NAME River /Family/\n' +
  body +
  '0 TRLR\n';

test('Ancestry import finds HEAD.GEDC.VERS, preserves the source and round-trips both formats after editing', () => {
  const { archive, report } = importBrowserGedcom(example, '@I100000000002@');
  assert.equal(archive.gedcomSource, example);
  assert.equal(report.version, '5.5.1');
  assert.match(report.warnings.join(' '), /Ancestry\.com.*5 CONC/);
  assert.deepEqual(
    [report.people, report.families, report.sources, report.media],
    [2, 1, 1, 1],
  );
  assert.equal(archive.families[0].children[0].pedigree, 'ADOPTED');
  archive.family.i100000000001.occupation = 'Artist';
  const modern = exportBrowserGedcom(archive).source;
  assert.match(modern, /2 VERS 7\.0\n/);
  assert.doesNotMatch(modern, /\d CONC |1 CHAR |2 FORM LINEAGE-LINKED/);
  assert.match(modern, /0 @N1@ SNOTE Shared family album/);
  assert.match(modern, /2 FORM image\/jpeg/);
  const old = exportLegacy(modern).source;
  assert.match(old, /2 VERS 5\.5\.1\r\n2 FORM LINEAGE-LINKED\r\n1 CHAR UTF-8/);
  assert.match(old, /0 @N1@ NOTE Shared family album/);
  assert.match(old, /2 FORM jpeg/);
  for (const source of [modern, old]) {
    const { archive: copy } = importBrowserGedcom(source);
    const person = copy.family.i100000000001;
    assert.equal(person.occupation, 'Artist');
    assert.equal(person.birth, '24 APR 1924');
    assert.equal(
      person.bio,
      'Summer at Grandma’s house.\n\nContact family@example.invalid for details.',
    );
    assert.equal(person.fatherId, copy.rootId);
    assert.equal(copy.family[copy.rootId].bio, 'Shared family album\nPage two');
    assert.equal(copy.family[copy.rootId].birth, '12/04/1896');
    for (const field of [
      '_APID 42,1',
      '_MTTAG @T7@',
      '_FREL adopted',
      '1 TITL Parish register',
      'TEXT A village by the river.',
      '1 FILE photos/home.jpg',
    ])
      assert.ok(source.includes(field), field);
  }
});

test('5.5 imports join physical lines at 6674 and keep empty lines, whitespace, at signs, and original error positions', () => {
  const source = legacy(
    '1 _EXTRA x\n'.repeat(6666) +
      '1 NOTE Line one\n2 CONC  ends here\n2 CONT \n2 CONT @@start @\n2 CONC @done  \n',
  ).replaceAll('\n', '\r\n');
  assert.equal(source.split('\r\n')[6673], '2 CONC  ends here');
  const parsed = parseGedcom(source);
  assert.equal(parsed.version, '5.5');
  assert.equal(
    child(parsed.xrefs.get('@I1@'), 'NOTE').value,
    'Line one ends here\n\n@start @done  ',
  );
  assert.throws(
    () => parseGedcom(source.replace('2 CONC  ends', '3 CONC  ends')),
    /Line 6674/,
  );
});

test('5.5 mixed pointers, inline media, descriptive citations, and incomplete media records survive normalization', () => {
  const source = legacy(
    '1 OBJE\n2 FORM png\n2 FILE scan.png\n2 TITL Family\n1 SOUR Newspaper\n2 TEXT Obituary\n1 OBJE @pic-one@\n0 @pic-one@ OBJE\n1 _META 42\n',
  );
  const { archive, report } = importBrowserGedcom(source);
  assert.equal(report.media, 1);
  assert.equal(report.sources, 1);
  assert.match(report.warnings.join(' '), /metadata/);
  const modern = exportBrowserGedcom(archive).source;
  assert.match(modern, /1 FILE scan.png\n2 FORM image\/png\n2 TITL Family/);
  assert.match(modern, /1 TITL Newspaper/);
  assert.match(modern, /1 _META 42/);
  assert.deepEqual(previewBrowserGedcom(modern).errors, []);
});

test('legacy downloads split long Unicode values safely and preserve links, prose dates and newer fields', () => {
  const bio =
    '@not a pointer@ ' + '😀 É@漢字  '.repeat(175) + '\n\nThird line\n';
  const source = exportBrowserGedcom({
    rootId: 'x',
    family: {
      x: {
        id: 'x',
        name: 'River Sample',
        gender: 'X',
        birth: 'One summer',
        bio,
      },
    },
  }).source;
  const out = exportLegacy(source).source;
  assert.match(out, /2 CONC /);
  for (const line of out.split('\r\n'))
    assert.ok(Buffer.byteLength(line) + 2 <= 255);
  const { archive } = importBrowserGedcom(out);
  assert.equal(archive.family[archive.rootId].bio, bio);
  assert.equal(archive.family[archive.rootId].birth, 'One summer');
  assert.equal(archive.family[archive.rootId].gender, 'X');
});

test('legacy conversion does not bypass malformed structure, missing pointer, version or cycle checks', () => {
  assert.throws(() => parseGedcom(legacy('1 FAMC @F1@\n')), /missing pointer/);
  assert.throws(
    () => parseGedcom(legacy('1 FAMC @F1@\n2 CONC bad\n')),
    /continuation/,
  );
  assert.throws(
    () =>
      parseGedcom(legacy('1 NOTE text\n2 CONC here\n').replace('5.5', '7.0')),
    /CONC/,
  );
  assert.throws(
    () =>
      parseGedcom(example.replace('5.5.1', '6.0').replaceAll('CONC', 'CONT')),
    /GEDCOM/,
  );
  const report = previewBrowserGedcom(
    example.replace('1 CHIL @I100000000001@', '1 CHIL @I100000000002@'),
  );
  assert.ok(report.errors.some((e) => e.includes('cycle')));
});
