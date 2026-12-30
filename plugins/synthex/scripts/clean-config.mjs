#!/usr/bin/env node
/*
clean-config.mjs — finds and removes copied defaults in a project config.

Older versions of `/synthex:init` copied all of config/defaults.yaml into
.synthex/config.yaml. Project values outrank personal ones, so that copy
switches off the user's personal settings and freezes old model choices.

Usage:
  clean-config.mjs [config_path]                   list only, changes nothing
  clean-config.mjs [config_path] --apply [options] back up, then remove
    --keep <key>[,<key>]       leave these settings or sections alone
    --drop-multi-model-off     also remove the copied `enabled: false` lines
                               of multi_model_review, and the pool setting
                               `default_multi_model: false` (kept by default: a
                               copied "off" looks the same as a chosen one)

config_path defaults to .synthex/config.yaml and is relative to
$CLAUDE_PROJECT_DIR, else the current directory.

A setting counts as copied when its text, inline comment included, was
shipped in some version of defaults.yaml. config/shipped-config-lines.txt
holds the fingerprints; the list is frozen, because init no longer copies.
A setting stays when its value was changed, or when someone wrote a comment
on it or directly above it, or on or directly above a section it is in.
Comments Synthex did not ship always stay.

Only a file that looks like a full copy is reported at all, so a short
hand-written file with a value equal to a default is never questioned.

# Exit codes:
#   0 - listed, cleaned, or nothing to do.
#   1 - usage error, including a --keep key that is not in the file.
#   2 - a file is missing or unreadable. Nothing was changed.
#   3 - refused: the path is inside the plugin, or the file uses YAML this
#       script does not read with certainty. Nothing was changed.
#   5 - the backup or the new file could not be written. Nothing was changed.
*/

import { createHash } from 'node:crypto';
import {
  chmodSync, constants, copyFileSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const PLUGIN_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const COPY_HEADER = '# Synthex — Project Configuration';
const COPY_MIN_SETTINGS = 20; // the smallest defaults.yaml ever shipped had more

class Stop extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export const fingerprint = (text) => createHash('sha1').update(text).digest('hex').slice(0, 10);

const isComment = (line) => line.trim().startsWith('#');
const isBlank = (line) => line.trim() === '';
const indentOf = (line) => line.length - line.trimStart().length;
const KEY = /^(\s*)([A-Za-z0-9_.-]+):(?:\s+(.*))?$/;

/** The value without its inline comment. Only used to compare and display. */
function plainValue(text) {
  return text
    .split('\n')
    .map((l) => l.replace(/^((?:[^"'#]|"[^"]*"|'[^']*')*?)\s+#.*$/, '$1').trim())
    .join('\n')
    .replace(/^[^:\n]+:\s*/, '');
}

/**
 * Splits a config into rows: { type: 'blank' | 'comment' | 'section' |
 * 'setting', line numbers, path }. A list is one setting. Throws (exit 3)
 * on anything it cannot place, so an unknown construct is never edited.
 */
export function parseConfig(text) {
  const lines = text.split('\n').map((l) => l.replace(/\r$/, ''));
  const rows = [];
  const stack = [];
  const seen = new Set();
  const refuse = (i, why) => {
    throw new Stop(3, `line ${i + 1}: ${why}`);
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isBlank(line)) { rows.push({ type: 'blank', from: i, to: i }); continue; }
    if (isComment(line)) { rows.push({ type: 'comment', from: i, to: i }); continue; }
    if (/^\s*\t/.test(line)) refuse(i, 'indented with a tab');
    const m = line.match(KEY);
    if (!m) refuse(i, `cannot read "${line.trim()}"`);
    const indent = m[1].length;
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack[stack.length - 1];
    if (indent > 0 && !parent) refuse(i, 'unexpected indentation');
    if (parent) {
      if (parent.childIndent === undefined) parent.childIndent = indent;
      if (parent.childIndent !== indent) refuse(i, 'uneven indentation');
    } else if (indent !== 0) refuse(i, 'unexpected indentation');
    const path = [...stack.map((s) => s.key), m[2]].join('.');
    if (seen.has(path)) refuse(i, `"${path}" appears twice`);
    seen.add(path);

    const inline = (m[3] ?? '').trim();
    const hasValue = inline !== '' && !inline.startsWith('#');
    let next = i + 1;
    while (next < lines.length && (isBlank(lines[next]) || isComment(lines[next]))) next++;
    const nextLine = lines[next] ?? '';
    const isList = !hasValue && /^\s*-(\s|$)/.test(nextLine) && indentOf(nextLine) >= indent;
    if (!hasValue && !isList && next < lines.length && indentOf(nextLine) > indent) {
      rows.push({ type: 'section', from: i, to: i, path, text: line.trim() });
      stack.push({ key: m[2], indent });
      continue;
    }
    // A setting owns every following line that is indented deeper (or, for a
    // list, starts with "-" at the same depth). Trailing blanks and comments
    // belong to whatever comes next — except in a block scalar, where "#" is text.
    const block = /^[|>]/.test(inline);
    let to = i;
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j];
      if (isBlank(l) || (!block && isComment(l))) continue;
      if (indentOf(l) > indent || (isList && indentOf(l) === indent && /^\s*-(\s|$)/.test(l))) to = j;
      else break;
    }
    const own = lines.slice(i, to + 1).filter((l) => block || (!isBlank(l) && !isComment(l)));
    rows.push({ type: 'setting', from: i, to, path, text: own.map((l) => l.trim()).join('\n') });
    i = to;
  }
  return { lines, rows };
}

/** Fingerprints of one shipped file: its comment lines, its settings, and section lines with a comment. */
export function fingerprintsOf(text) {
  const { lines, rows } = parseConfig(text);
  const settings = rows.filter((r) => r.type === 'setting' || (r.type === 'section' && r.text.includes('#')));
  return [
    ...lines.filter(isComment).map((l) => fingerprint(l.trim())),
    ...settings.map((r) => fingerprint(`${r.path}\n${r.text}`)),
  ];
}

const isMultiModelOff = (row) =>
  /^(multi_model_review\.(.*\.)?enabled|standing_pools\.default_multi_model)$/.test(row.path) &&
  plainValue(row.text) === 'false';

/** Marks each setting as copied or not. */
function findCopied({ lines, rows }, shipped) {
  const ownComment = (l) => isComment(l) && !shipped.has(fingerprint(l.trim()));
  const isShipped = (row) => shipped.has(fingerprint(`${row.path}\n${row.text}`));
  const commentedAbove = (n) => {
    for (let k = n - 1; k >= 0 && rows[k].type === 'comment'; k--) {
      if (ownComment(lines[rows[k].from])) return true;
    }
    return false;
  };
  const ownSections = rows
    .filter((r, n) => r.type === 'section' && (commentedAbove(n) || (r.text.includes('#') && !isShipped(r))))
    .map((r) => `${r.path}.`);
  const copied = rows.filter((row, n) =>
    row.type === 'setting' && isShipped(row) && !commentedAbove(n) &&
    !lines.slice(row.from, row.to + 1).some(ownComment) &&
    !ownSections.some((s) => row.path.startsWith(s)));
  const looksCopied = lines.some((l) => l.trim() === COPY_HEADER) || copied.length >= COPY_MIN_SETTINGS;
  return looksCopied ? copied : [];
}

/** The new file text: everything except `removed`, emptied sections, and shipped comments. */
function rebuild({ lines, rows }, removed, shipped, starter) {
  const gone = new Set(removed);
  const kept = rows.filter((r) => r.type === 'setting' && !gone.has(r));
  const out = [];
  for (const row of rows) {
    if (gone.has(row)) continue;
    if (row.type === 'section' && !kept.some((k) => k.path.startsWith(`${row.path}.`))) continue;
    if (row.type === 'blank') {
      if (out.length && out[out.length - 1] !== '') out.push('');
      continue;
    }
    if (row.type === 'comment' && shipped.has(fingerprint(lines[row.from].trim()))) continue;
    out.push(...lines.slice(row.from, row.to + 1)); // a kept setting is copied as it is
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.length ? `${starter.trimEnd()}\n\n${out.join('\n')}\n` : starter;
}

const settingsOf = (parsed) =>
  parsed.rows.filter((r) => r.type === 'setting').map((r) => `${r.path}\n${r.text}`).sort().join('\0');

function read(path, what) {
  let bytes;
  try {
    bytes = readFileSync(path);
  } catch (error) {
    throw new Stop(2, `cannot read ${what} ${path}: ${error.code ?? error.message}`);
  }
  const text = bytes.toString('utf8');
  if (!Buffer.from(text).equals(bytes)) throw new Stop(3, `${path} is not UTF-8 text`);
  return text;
}

function parseArgs(argv) {
  const opts = { apply: false, dropOff: false, keep: [], path: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--apply') opts.apply = true;
    else if (a === '--drop-multi-model-off') opts.dropOff = true;
    else if (a === '--keep' && argv[i + 1]) opts.keep.push(...argv[++i].split(',').map((k) => k.trim()).filter(Boolean));
    else if (a.startsWith('-') || opts.path) throw new Stop(1, `unexpected argument: ${a}`);
    else opts.path = a;
  }
  return opts;
}

/** Copies to the first free name of <path>.bak, .bak.1, .bak.2 ... */
function backUp(path) {
  for (let n = 0; ; n++) {
    const target = `${path}.bak${n ? `.${n}` : ''}`;
    try {
      copyFileSync(path, target, constants.COPYFILE_EXCL);
      return target;
    } catch (error) {
      if (error.code === 'EEXIST') continue;
      rmSync(target, { force: true }); // half a backup is worse than none
      throw error;
    }
  }
}

const oneLine = (text) => {
  const value = plainValue(text).replace(/\s*\n\s*/g, ' ');
  return value.length > 70 ? `${value.slice(0, 67)}...` : value || '(empty)';
};

function describe(label, copied, kept, current) {
  const now = new Map(current.rows.filter((r) => r.type === 'setting').map((r) => [r.path, r]));
  const off = copied.filter(isMultiModelOff);
  const rest = copied.filter((r) => !off.includes(r));
  const same = rest.filter((r) => now.has(r.path) && plainValue(now.get(r.path).text) === plainValue(r.text));
  const old = rest.filter((r) => !same.includes(r));
  const out = [`${label} looks like a full copy of Synthex's defaults. These lines override personal settings.`, ''];

  out.push(`SAME AS TODAY'S DEFAULT (${same.length}), so removing them only lets personal settings through:`);
  const bySection = new Map();
  for (const r of same) {
    const [section, ...tail] = r.path.split('.');
    bySection.set(section, [...(bySection.get(section) ?? []), tail.join('.') || '(all)']);
  }
  for (const [section, keys] of bySection) out.push(`  ${section}: ${keys.join(', ')}`);

  out.push('', `OLD DEFAULT (${old.length}), so removing them also changes the value:`);
  for (const r of old) {
    const today = now.has(r.path) ? oneLine(now.get(r.path).text) : 'no longer a setting';
    out.push(`  ${r.path}: ${today === oneLine(r.text) ? 'the list changed' : `${oneLine(r.text)} -> ${today}`}`);
  }
  if (off.length) {
    out.push('', `MULTI-MODEL REVIEW OFF (${off.length}), kept unless you ask to remove them. They keep reviews here from sending code to outside tools when personal settings turn that on:`);
    for (const r of off) out.push(`  ${r.path}: false`);
  }
  out.push('', `STAYS (${kept.length}), changed or commented by someone:`);
  for (const r of kept) out.push(`  ${r.path}: ${oneLine(r.text)}`);
  return out.join('\n');
}

function main(argv) {
  const opts = parseArgs(argv);
  const label = opts.path ?? '.synthex/config.yaml';
  const given = resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd(), label);
  let path;
  try {
    path = realpathSync(given); // write through a symlink instead of replacing it
  } catch {
    throw new Stop(2, `no config file at ${label}`);
  }
  if (`${path}${sep}`.startsWith(`${realpathSync(PLUGIN_ROOT)}${sep}`)) {
    throw new Stop(3, `${label} is inside the plugin, whose files are read-only`);
  }
  const shipped = new Set(
    read(join(PLUGIN_ROOT, 'config', 'shipped-config-lines.txt'), 'the list of old defaults')
      .split(/\r?\n/).filter((l) => l && !l.startsWith('#')),
  );
  const starter = read(join(PLUGIN_ROOT, 'config', 'project-template.yaml'), 'the starter');
  const parsed = parseConfig(read(path, 'the config'));
  const settings = parsed.rows.filter((r) => r.type === 'setting');
  const copied = findCopied(parsed, shipped);
  if (!copied.length) {
    console.log(`Nothing to clean up in ${label}.`);
    return;
  }
  if (!opts.apply) {
    const current = parseConfig(read(join(PLUGIN_ROOT, 'config', 'defaults.yaml'), 'the defaults'));
    console.log(describe(label, copied, settings.filter((r) => !copied.includes(r)), current));
    console.log('\nNothing was changed.');
    return;
  }

  const covers = (key, r) => r.path === key || r.path.startsWith(`${key}.`);
  const unknown = opts.keep.filter((key) => !settings.some((r) => covers(key, r)));
  if (unknown.length) throw new Stop(1, `not in ${label}: ${unknown.join(', ')}`);
  const removed = copied.filter(
    (r) => !opts.keep.some((key) => covers(key, r)) && (opts.dropOff || !isMultiModelOff(r)),
  );
  if (!removed.length) {
    console.log('Nothing to remove. Nothing was changed.');
    return;
  }
  const next = rebuild(parsed, removed, shipped, starter);
  const expected = settings.filter((r) => !removed.includes(r)).map((r) => `${r.path}\n${r.text}`).sort().join('\0');
  if (settingsOf(parseConfig(next)) !== expected) {
    throw new Stop(3, 'the cleaned file would not hold the same remaining settings');
  }

  let backup;
  const tmp = `${path}.tmp.${process.pid}`;
  try {
    backup = backUp(path);
    writeFileSync(tmp, next, { mode: 0o600 });
    chmodSync(tmp, statSync(path).mode);
    renameSync(tmp, path);
  } catch (error) {
    rmSync(tmp, { force: true });
    throw new Stop(5, `could not write next to ${label}: ${error.code ?? error.message}`);
  }
  console.log(`Removed ${removed.length} copied settings from ${label}, kept ${settings.length - removed.length}.`);
  console.log(`Backup of the old file: ${backup}`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    if (!(error instanceof Stop)) throw error;
    console.error(`clean-config: ${error.message}. Nothing was changed.`);
    process.exitCode = error.code;
  }
}
