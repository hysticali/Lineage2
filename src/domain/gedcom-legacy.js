// Adapt the parsed tree, never the retained source. Generated structures have
// stable, unique line IDs after the input so backup verification can reparse it.
const { child, children, GedcomError, MAX_DEPTH } = require('./gedcom');
const { dateValid } = require('./gedcom7/validate');

const mediaTypes = new Map(
  Object.entries({
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    bmp: 'image/bmp',
    tif: 'image/tiff',
    tiff: 'image/tiff',
    webp: 'image/webp',
    pdf: 'application/pdf',
    txt: 'text/plain',
    html: 'text/html',
    htm: 'text/html',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    mp4: 'video/mp4',
    mov: 'video/quicktime',
  }),
);
const legacyForm = new Map([...mediaTypes].map(([ext, type]) => [type, ext]));
const modernTags = new Set([
  'SCHMA',
  'UID',
  'EXID',
  'MIME',
  'PHRASE',
  'CREA',
  'TRAN',
  'CROP',
  'NO',
]);
const oldTags = new Set(['RIN', 'AFN', 'RFN', 'SUBN', 'ANCI', 'DESI']);

function normalizeLegacy({ records, xrefs, version, warnings, joins, lines }) {
  const header = records[0],
    gedc = child(header, 'GEDC');
  const from = child(header, 'SOUR')?.value || '';
  const ancestry = /ancestry\.com/i.test(from);
  warnings.push(
    `${ancestry ? 'Ancestry.com · ' : ''}GEDCOM ${version} will be converted for editing. The original source text is retained.`,
  );
  if (joins)
    warnings.push(
      `Joined ${joins} CONC continuation${joins === 1 ? '' : 's'} without adding line breaks. CONT line breaks are preserved.`,
    );
  child(gedc, 'VERS').value = '7.0';
  gedc.children = gedc.children.filter((n) => n.tag !== 'FORM');
  header.children = header.children.filter((n) => n.tag !== 'CHAR');
  const rootline = child(header, '_RL_FORMAT')?.value === 'ROOTLINE-7';
  if (rootline)
    header.children = header.children.filter((n) => n.tag !== '_RL_FORMAT');
  const make = (tag, value = '', children = []) => ({
    tag,
    value,
    children,
    line: ++lines,
    xref: null,
    pointer: null,
  });
  let sequence = 0;
  function fresh() {
    let id;
    do {
      id = '@LEG' + ++sequence + '@';
    } while (xrefs.has(id));
    return id;
  }
  const remap = new Map();
  for (const record of records) {
    if (!record.xref || /^@[A-Z0-9_]+@$/.test(record.xref)) continue;
    const uid = fresh();
    remap.set(record.xref, uid);
    xrefs.delete(record.xref);
    record.xref = uid;
    xrefs.set(uid, record);
  }
  if (remap.size)
    warnings.push(
      `Updated ${remap.size} record identifiers and their references for GEDCOM 7.`,
    );
  let dates = 0,
    formats = 0,
    detached = 0;
  const extra = [];
  function promote(link, record) {
    record.xref = fresh();
    xrefs.set(record.xref, record);
    extra.push(record);
    link.pointer = record.xref;
    link.value = '';
  }
  function media(node) {
    const files = children(node, 'FILE').filter(
      (file) => file.value && !file.pointer,
    );
    if (!files.length) {
      // Some providers supply only a media ID or descriptive metadata.
      node.tag = '_RL_OBJE';
      detached++;
      return;
    }
    for (const tag of ['FORM', 'TITL']) {
      const sibling = child(node, tag);
      if (sibling && !child(files[0], tag)) {
        node.children.splice(node.children.indexOf(sibling), 1);
        files[0].children.push(sibling);
      }
    }
    for (const file of files) {
      let form = child(file, 'FORM');
      if (!form) {
        form = make('FORM');
        file.children.unshift(form);
      }
      const type = child(form, 'TYPE');
      if (type) {
        type.tag = 'MEDI';
        type.value = type.value.toUpperCase();
      }
      const stored = child(form, '_RL_MIME');
      if (rootline && stored) {
        form.value = stored.value;
        form.children.splice(form.children.indexOf(stored), 1);
      }
      if (/^[^\s/]+\/[^\s/]+$/.test(form.value)) continue;
      const ext =
        form.value.trim() || file.value.split(/[?#]/)[0].split('.').pop();
      const mime = mediaTypes.get(ext.toLowerCase());
      if (!mime || !form.value) formats++;
      if (!mime && form.value) form.children.push(make('_RL_FORM', form.value));
      form.value = mime || 'application/octet-stream';
    }
  }
  function visit(node, parent, depth) {
    if (depth > MAX_DEPTH)
      throw new GedcomError('Converted GEDCOM exceeds the nesting limit.');
    if (node.pointer) node.pointer = remap.get(node.pointer) || node.pointer;
    // Unescape only after concatenation, including @@ split across two lines.
    node.value = node.value.replaceAll('@@', '@');
    if (
      rootline &&
      node.tag.startsWith('_RL7_') &&
      modernTags.has(node.tag.slice(5))
    )
      node.tag = node.tag.slice(5);
    if (
      rootline &&
      node.tag === '_RL_VOID' &&
      /^(?:[A-Z]|_[A-Z0-9])[A-Z0-9_]*$/.test(node.value)
    ) {
      node.tag = node.value;
      node.value = '';
      node.pointer = '@VOID@';
    }
    if (node.tag === 'NOTE' && (!parent || node.pointer)) node.tag = 'SNOTE';
    if (oldTags.has(node.tag) || (parent === header && node.tag === 'FILE'))
      node.tag = '_RL5_' + node.tag;
    if (
      ['SEX', 'PEDI', 'RESN'].includes(node.tag) ||
      (node.tag === 'STAT' && parent?.tag === 'FAMC')
    )
      node.value = node.value.trim().toUpperCase();
    if (
      node.tag === 'SEX' &&
      rootline &&
      child(node, '_RL_SEX')?.value === 'X'
    ) {
      node.value = 'X';
      node.children = node.children.filter((n) => n.tag !== '_RL_SEX');
    }
    for (const c of node.children) visit(c, node, depth + 1);
    if (node.tag === 'DATE' && node.value && !node.pointer) {
      const date = node.value
        .trim()
        .toUpperCase()
        .replace(
          /^@#D(GREGORIAN|JULIAN|HEBREW|FRENCH R)@ /,
          (_, cal) => cal.replace(' ', '_') + ' ',
        );
      if (dateValid(date)) node.value = date;
      else if (!child(node, 'PHRASE')) {
        node.children.push(make('PHRASE', node.value));
        node.value = '';
        dates++;
      }
    }
    if (node.tag === 'OBJE' && !node.pointer) {
      media(node);
      if (parent && node.tag === 'OBJE') {
        promote(node, make('OBJE', node.value, node.children));
        node.children = [];
      }
    }
    if (node.tag === 'SOUR' && parent && parent !== header && !node.pointer) {
      if (node.value)
        promote(node, make('SOUR', '', [make('TITL', node.value)]));
      else node.tag = '_RL_SOUR';
    }
  }
  for (const record of records) visit(record, null, 0);
  if (detached) {
    function mark(node) {
      if (
        node.tag === 'OBJE' &&
        node.pointer &&
        xrefs.get(node.pointer)?.tag === '_RL_OBJE'
      )
        node.tag = '_RL_OBJE';
      node.children.forEach(mark);
    }
    records.forEach(mark);
    extra.forEach(mark);
    warnings.push(
      `Preserved metadata for ${detached} media record${detached === 1 ? '' : 's'} without file paths as extensions.`,
    );
  }
  const trailer = records.pop();
  for (const record of extra) records.push(record);
  records.push(trailer);
  if (dates)
    warnings.push(
      `Kept ${dates} nonstandard date${dates === 1 ? '' : 's'} as written to avoid guessing the calendar date.`,
    );
  if (formats)
    warnings.push(
      `Inferred file types or used a generic media type for ${formats} file${formats === 1 ? '' : 's'}. Check the references after import.`,
    );
}

// 5.5.1 physical lines allow 255 characters including the terminator. Count
// UTF-8 bytes conservatively for older readers with fixed-size buffers.
function writeText(lines, level, prefix, value) {
  for (const [i, part] of value.split('\n').entries()) {
    let start = i ? `${level + 1} CONT` : prefix;
    let bytes = start.length + 1,
      chunk = '';
    if (bytes > 249)
      throw new GedcomError(
        'A tag is too long for GEDCOM 5.5.1. Choose GEDCOM 7.0.',
      );
    for (const ch of part) {
      const code = ch.codePointAt(0);
      const length =
        ch === '@'
          ? 2
          : code < 128
            ? 1
            : code < 2048
              ? 2
              : code < 65536
                ? 3
                : 4;
      if (bytes + length > 253) {
        lines.push(start + ' ' + chunk);
        start = `${level + 1} CONC`;
        chunk = '';
        bytes = start.length + 1;
      }
      chunk += ch === '@' ? '@@' : ch;
      bytes += length;
    }
    lines.push(start + (chunk ? ' ' + chunk : ''));
  }
}

// Convert only the already authorized export. Never read a tree or import
// source while rendering a shared or redacted download.
function exportLegacy(source) {
  const { parseGedcom } = require('./gedcom');
  const { records, xrefs, version } = parseGedcom(source);
  if (!version.startsWith('7.'))
    throw new GedcomError('Legacy export requires the current GEDCOM 7 tree.');
  const make = (tag, value = '', children = []) => ({ tag, value, children });
  const head = records[0];
  const software = child(head, 'SOUR') || make('SOUR', 'ROOTLINE');
  const submission = child(head, 'SUBM');
  let sequence = 0;
  const fresh = () => {
    let id;
    do {
      id = '@RL' + ++sequence + '@';
    } while (xrefs.has(id));
    return id;
  };
  const ids = new Map();
  for (const id of xrefs.keys()) if (id.length > 22) ids.set(id, fresh());
  const submitter =
    submission?.pointer && submission.pointer !== '@VOID@'
      ? submission
      : { ...make('SUBM'), pointer: fresh() };
  if (submitter !== submission)
    records.splice(1, 0, {
      ...make('SUBM', '', [make('NAME', 'Rootline')]),
      xref: submitter.pointer,
    });
  head.children = [
    software,
    submitter,
    make('GEDC', '', [make('VERS', '5.5.1'), make('FORM', 'LINEAGE-LINKED')]),
    make('CHAR', 'UTF-8'),
    make('_RL_FORMAT', 'ROOTLINE-7'),
    ...head.children.filter(
      (n) => !['SOUR', 'SUBM', 'CHAR', 'GEDC'].includes(n.tag),
    ),
  ];
  const lines = [];
  function write(n, level, parent) {
    const { children: nested } = n;
    let { tag, value, pointer } = n;
    const xref = ids.get(n.xref) || n.xref;
    if (tag === 'SNOTE') tag = 'NOTE';
    else if (
      tag.startsWith('_RL5_') &&
      (oldTags.has(tag.slice(5)) || tag === '_RL5_FILE')
    )
      tag = tag.slice(5);
    else if (modernTags.has(tag)) tag = '_RL7_' + tag;
    if (pointer === '@VOID@') {
      pointer = null;
      value = tag;
      tag = '_RL_VOID';
    }
    if (tag === 'SEX' && value === 'X') {
      nested.push(make('_RL_SEX', value));
      value = 'U';
    }
    if (tag === 'DATE' && !value && child(n, 'PHRASE')) {
      value = child(n, 'PHRASE').value;
      nested.splice(nested.indexOf(child(n, 'PHRASE')), 1);
    }
    if (tag === 'FORM' && parent === 'FILE') {
      const original = child(n, '_RL_FORM');
      if (original) {
        value = original.value;
        nested.splice(nested.indexOf(original), 1);
      } else if (legacyForm.has(value)) value = legacyForm.get(value);
      else {
        nested.push(make('_RL_MIME', value));
        value = 'bin';
      }
    }
    if (tag === 'MEDI' && parent === 'FORM') tag = 'TYPE';
    if (['RESN', 'PEDI'].includes(tag) || (tag === 'STAT' && parent === 'FAMC'))
      value = value.toLowerCase();
    if (tag.length > 31)
      throw new GedcomError(
        `The tag ${tag} exceeds the GEDCOM 5.5.1 length limit. Choose GEDCOM 7.0 to preserve it.`,
      );
    const prefix = `${level} ${xref ? xref + ' ' : ''}${tag}`;
    if (pointer) lines.push(prefix + ' ' + (ids.get(pointer) || pointer));
    else writeText(lines, level, prefix, value);
    for (const c of nested) write(c, level + 1, tag);
  }
  for (const record of records) write(record, 0, null);
  const output = lines.join('\r\n') + '\r\n';
  parseGedcom(output);
  return {
    source: output,
    warnings: [
      'Some details use custom tags to preserve newer GEDCOM fields. Older programs may ignore these tags. Keep a GEDCOM 7 copy as well.',
    ],
  };
}
module.exports = { normalizeLegacy, exportLegacy };
