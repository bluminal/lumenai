#!/usr/bin/env bash
# config-get.sh — portable dotted-key reader for Synthex config (D26).
#
# Usage: config-get.sh <dotted.key> [default]
#        config-get.sh --multi-model [command] [config-file]
#
# The second form is the one switch for multi-model review: may code go to
# outside tools here? It prints `on` (switched on, and nobody switched it
# off), `off` (somebody did, or a file could not be read) or `unset` (nobody
# said anything). [command] adds that command's own switch, e.g. review-code;
# [config-file] adds a config file that is not in the usual place.
#
# Resolves a single scalar value for <dotted.key> by checking, in order:
#
#   1. <project>/.synthex/config.local.yaml  project-local override
#                                              (gitignored; one developer's
#                                              settings for this repo)
#   2. <project>/.synthex/config.yaml        project override, shared
#   3. <project>/.synthex-plus/config.yaml    D6 legacy fallback (deprecated;
#                                              kept for one major version).
#                                              When the key resolves ONLY
#                                              here, a deprecation notice is
#                                              printed to stderr.
#   4. $XDG_CONFIG_HOME/synthex/config.yaml   user-level config, defaulting to
#                                              ~/.config/synthex/config.yaml
#   5. <plugin>/config/defaults.yaml          plugin-shipped default
#   6. the [default] argument, if given
#   7. an empty string
#
# User config sits BELOW project config, matching Claude Code's settings
# precedence, so a repo can pin settings for everyone who works in it. Two
# narrow key classes override that order:
#
#   user-owned (`multi_model_review.per_reviewer.*`) — which external models
#     are installed and what they are called is a fact about the machine, not
#     about the repo, so the user layer is checked FIRST for these keys.
#
#   restrictive-wins (`multi_model_review.enabled`, any
#     `multi_model_review.*.enabled`, and `standing_pools.default_multi_model`)
#     — off wins from ANY layer, the way Claude Code's permission deny rules
#     are unioned rather than replaced. A project cannot turn on sending this
#     machine's code to an external CLI when the user has turned it off.
#     Only `true`, `yes` and `on` (any case) mean on. Everything else that is
#     there means off: `false`, `no`, `off`, an empty or broken value, a form
#     this reader does not parse, a file it cannot open. In a linked git
#     worktree the main checkout's config.local.yaml counts too, since a
#     gitignored file does not travel with the worktree.
#
# <plugin> is resolved from this script's own location (two directories
# above plugins/synthex/scripts/lib/), so it works regardless of the
# caller's cwd. <project> is $CLAUDE_PROJECT_DIR if set, else $PWD.
#
# Only a documented SUBSET of YAML is understood (D26 "subset"): nested
# mappings via consistent (any-width) indentation, full-line and trailing
# `#` comments, and bare / single-quoted / double-quoted scalars. Lists,
# flow collections (`{...}`/`[...]`), anchors, and block scalars are not
# parsed; a dotted path landing on one of those (or on a mapping header
# with no inline scalar) resolves as not-found and falls through the chain
# above like a missing key.
#
# Node (guarded by `command -v node`) is preferred when present because it
# parses the same subset with a single pass and clearer string handling;
# a pure bash + awk parser with IDENTICAL resolution semantics is used
# otherwise. No `jq`, `yq`, or `python` is required either way.
#
# Fails open (D26), except for the restrictive keys above, which fail to off:
# this script never blocks a caller with a non-zero exit
# for a data problem. A missing file, a missing key, or an unparseable
# (malformed) source all degrade to the [default] argument (or, for
# malformed input specifically, to an empty value) rather than erroring.
#
# Exit codes:
#   0 - always. A usage problem (no <dotted.key> given) or a malformed
#       source both print an empty value rather than raising an error;
#       check the printed value, not the exit status.

set -u

SWITCH_COMMAND=""
EXTRA_CONFIG=""
if [ "${1:-}" = "--multi-model" ]; then
  SWITCH_COMMAND="${2:-}"
  EXTRA_CONFIG="${3:-}"
  set -- --multi-model
fi
DOTTED_KEY="${1:-}"
CFG_DEFAULT="${2:-}"

if [ -z "$DOTTED_KEY" ]; then
  echo "config-get: usage: config-get.sh <dotted.key> [default]" >&2
  exit 0
fi

# Resolve this script's own directory using pure bash string manipulation
# (no `dirname` dependency) so it works on a minimal PATH.
SCRIPT_SOURCE="${BASH_SOURCE[0]:-$0}"
case "$SCRIPT_SOURCE" in
  */*) SCRIPT_DIR_RAW="${SCRIPT_SOURCE%/*}" ;;
  *) SCRIPT_DIR_RAW="." ;;
esac
SCRIPT_DIR="$(cd -- "$SCRIPT_DIR_RAW" 2>/dev/null && pwd -P)"
if [ -z "$SCRIPT_DIR" ]; then
  # Cannot even resolve our own location; fail open with the caller default.
  printf '%s\n' "$CFG_DEFAULT"
  exit 0
fi
PLUGIN_DIR="$(cd -- "$SCRIPT_DIR/../.." 2>/dev/null && pwd -P)"
DEFAULTS_FILE="${PLUGIN_DIR:-$SCRIPT_DIR}/config/defaults.yaml"

PROJECT_ROOT="${CLAUDE_PROJECT_DIR:-$PWD}"
LOCAL_CONFIG="$PROJECT_ROOT/.synthex/config.local.yaml"
PROJECT_CONFIG="$PROJECT_ROOT/.synthex/config.yaml"
LEGACY_CONFIG="$PROJECT_ROOT/.synthex-plus/config.yaml"
USER_CONFIG="${XDG_CONFIG_HOME:-${HOME:-/nonexistent}/.config}/synthex/config.yaml"

DEPRECATION_NOTICE="config-get: '$DOTTED_KEY' resolved from deprecated .synthex-plus/config.yaml (D6 fallback); migrate to .synthex/config.yaml before the next major release."


# --- Restrictive keys: one awk reader, with or without node --------------

# switch_in <file> <dotted.key>: what one file says about an on/off switch.
# Prints on, off, or nothing when the file does not mention it.
switch_in() {
  local dir="$1" out
  if [ ! -e "$1" ] && [ ! -L "$1" ]; then
    # Not there, or in a folder we may not look into.
    while [ ! -d "$dir" ] && [ "$dir" != "${dir%/*}" ]; do dir="${dir%/*}"; done
    if [ -d "$dir" ] && [ ! -x "$dir" ]; then echo off; fi
    return 0
  fi
  if [ ! -f "$1" ] || [ ! -r "$1" ]; then echo off; return 0; fi
  out="$(LC_ALL=C awk -v dotted="$2" '
    function strip(s) { gsub(/^[ \t]+|[ \t]+$/, "", s); return s }
    # Splits "key: value" into KEY and VAL; returns 0 for any other line.
    function split_key(t,    q, i, rest) {
      q = substr(t, 1, 1)
      if (q == "\"" || q == "\047") {
        i = index(substr(t, 2), q)
        rest = substr(t, i + 2)
        if (i == 0 || rest !~ /^[ \t]*:([ \t]|$)/) return 0
        KEY = substr(t, 2, i - 1)
        sub(/^[ \t]*:/, "", rest)
        VAL = strip(rest)
        return 1
      }
      if (q ~ /[][{}?&*!|>%@`]/ || t ~ /^-([ \t]|$)/) return 0
      if (match(t, /:([ \t]|$)/) == 0) return 0
      KEY = strip(substr(t, 1, RSTART - 1))
      VAL = strip(substr(t, RSTART + 1))
      return 1
    }
    # A value without its comment and quotes; "?" when the quotes are broken.
    function scalar(s,    q, i, rest) {
      q = substr(s, 1, 1)
      if (q == "\"" || q == "\047") {
        i = index(substr(s, 2), q)
        rest = substr(s, i + 2)
        if (i == 0 || rest !~ /^[ \t]*(#.*)?$/) return "?"
        return substr(s, 2, i - 1)
      }
      if (s ~ /^#/) return ""
      sub(/[ \t]+#.*$/, "", s)
      return s
    }
    # Open brackets minus closed ones, outside quotes and comments.
    function brackets(s) {
      gsub(/"[^"]*"/, "", s); gsub(/\047[^\047]*\047/, "", s)
      sub(/(^|[ \t])#.*$/, "", s)
      return gsub(/[[{]/, "", s) - gsub(/[]}]/, "", s)
    }
    # Values that go on over the next lines: block text and open brackets.
    function opens(v, at) {
      if (v ~ /^[|>][-+0-9]*([ \t]+#.*)?$/) { in_text = 1; text_indent = at }
      else if (v ~ /^[[{]/) flow = brackets(v)
    }
    # Does the innermost open block lie on the way to the wanted key?
    function on_the_way() { return depth > 0 && index(dotted, path[depth] ".") == 1 }
    function handle(line,    t, at, v) {
      t = line
      sub(/^[ \t]+/, "", t)
      if (t == "" ) return
      at = length(line) - length(t)
      if (in_text) { if (at > text_indent) return; in_text = 0 }
      if (t ~ /^#/) return
      if (flow > 0) { flow += brackets(t); return }
      if (at == 0 && t ~ /^(---|\.\.\.|%.*)[ \t]*$/) return

      if (t ~ /^-([ \t]|$)/) {
        while (depth > 0 && indent[depth] > at) depth--
        if (depth == 0 || on_the_way()) off = 1
        sub(/^(-[ \t]*)+/, "", t)
        opens(split_key(t) ? VAL : t, at)
        return
      }
      while (depth > 0 && indent[depth] >= at) depth--
      if (!split_key(t)) {
        # Not a setting. Harmless as the rest of a longer value elsewhere.
        if (depth == 0 || on_the_way()) off = 1
        return
      }
      if (KEY == "<<" && (depth == 0 || on_the_way())) off = 1
      depth++
      indent[depth] = at
      path[depth] = (depth > 1 ? path[depth - 1] "." : "") KEY
      if (path[depth] == dotted) {
        v = tolower(scalar(VAL))
        if (depth == want && (v == "true" || v == "yes" || v == "on")) on = 1
        else off = 1
      } else if (on_the_way()) {
        v = scalar(VAL)
        if (v != "" && v != "{}" && v != "~" && v != "null") off = 1
      }
      opens(VAL, at)
    }
    BEGIN { want = split(dotted, parts, ".") }
    NR == 1 { sub(/^\357\273\277/, "") }
    { n = split($0, row, "\r"); for (r = 1; r <= n; r++) handle(row[r]) }
    END { if (off || flow > 0) print "off"; else if (on) print "on" }
  ' "$1" 2>/dev/null)" || out="off"
  if [ -n "$out" ]; then echo "$out"; fi
}

# multi_model_switch <dotted.key>: on, off or unset over every hand-written
# file. The plugin defaults have no say: they ship `enabled: false`.
multi_model_switch() {
  local file said="unset" git_dir="" main_local=""
  # In a linked worktree, .git is a file: "gitdir: <main>/.git/worktrees/<x>".
  if [ -f "$PROJECT_ROOT/.git" ]; then
    IFS= read -r git_dir < "$PROJECT_ROOT/.git" || true
    git_dir="${git_dir#gitdir: }"
    case "$git_dir" in
      /*|[A-Za-z]:*) ;;
      *) git_dir="$PROJECT_ROOT/$git_dir" ;;
    esac
    case "$git_dir" in
      */.git/worktrees/*) main_local="${git_dir%/.git/worktrees/*}/.synthex/config.local.yaml" ;;
    esac
  fi
  for file in "$LOCAL_CONFIG" "$PROJECT_CONFIG" "$LEGACY_CONFIG" "$USER_CONFIG" "$main_local" "$EXTRA_CONFIG"; do
    [ -n "$file" ] || continue
    case "$(switch_in "$file" "$1")" in
      off) echo off; return 0 ;;
      on)
        if [ "$file" = "$LEGACY_CONFIG" ] && [ "$said" = "unset" ]; then echo "$DEPRECATION_NOTICE" >&2; fi
        said="on" ;;
    esac
  done
  echo "$said"
}

if [ "$DOTTED_KEY" = "--multi-model" ]; then
  answer="$(multi_model_switch multi_model_review.enabled)"
  if [ -n "$SWITCH_COMMAND" ] && [ "$answer" != "off" ]; then
    own="$(multi_model_switch "multi_model_review.per_command.${SWITCH_COMMAND//-/_}.enabled")"
    # Both have to be on; either one can switch it off.
    if [ "$own" != "on" ]; then answer="$own"; fi
  fi
  printf '%s\n' "$answer"
  exit 0
fi

case "$DOTTED_KEY" in
  multi_model_review.enabled|multi_model_review.*.enabled|standing_pools.default_multi_model)
    case "$(multi_model_switch "$DOTTED_KEY")" in
      on) printf 'true\n'; exit 0 ;;
      unset) ;; # fall through to the shipped default below
      *) printf 'false\n'; exit 0 ;;
    esac ;;
esac

# --- Preferred path: node -----------------------------------------------
if command -v node >/dev/null 2>&1; then
  node - "$DOTTED_KEY" "$CFG_DEFAULT" "$DEPRECATION_NOTICE" "$LEGACY_CONFIG" "$USER_CONFIG" \
    "$LOCAL_CONFIG" "$PROJECT_CONFIG" "$DEFAULTS_FILE" <<'NODE_SCRIPT'
const fs = require('fs');
const [, , dottedKey, defaultValue, deprecationNotice, legacyConfig, userConfig,
  localConfig, projectConfig, defaultsFile] = process.argv;

// Parses one already-unindented scalar token (the text after "key:").
// Returns the unquoted string, or null if it looks malformed (an
// unterminated quote, or non-comment junk after a closing quote).
function parseScalar(s) {
  if (s.length === 0) return '';
  const q = s[0];
  if (q === '"' || q === "'") {
    let out = '';
    let i = 1;
    while (i < s.length) {
      const c = s[i];
      if (q === '"' && c === '\\' && i + 1 < s.length) {
        out += s[i + 1];
        i += 2;
        continue;
      }
      if (q === "'" && c === "'" && s[i + 1] === "'") {
        out += "'";
        i += 2;
        continue;
      }
      if (c === q) {
        const after = s.slice(i + 1).trim();
        if (after !== '' && after[0] !== '#') return null;
        return out;
      }
      out += c;
      i++;
    }
    return null; // unterminated quote
  }
  const idx = s.search(/\s#/);
  const v = idx === -1 ? s : s.slice(0, idx);
  return v.trim();
}

// Reads one dotted key out of a subset-YAML file.
// Returns { status: 'missing' | 'notfound' | 'malformed' | 'found', value? }
function readKey(filePath, dotted) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch {
    return { status: 'missing' };
  }
  const want = dotted.split('.');
  const stack = []; // [{ indent, key }]
  const lines = text.split(/\r\n|\r|\n/);
  for (const raw of lines) {
    const trimmed = raw.replace(/^[ \t]+/, '');
    if (trimmed === '' || trimmed[0] === '#') continue;
    const m = trimmed.match(/^([A-Za-z0-9_-]+):(.*)$/);
    if (!m) continue; // list item, flow collection, block scalar, etc.: not in the subset
    const indent = raw.length - trimmed.length;
    const key = m[1];
    const rest = m[2];
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    stack.push({ indent, key });
    if (stack.length === want.length && stack.every((s, i) => s.key === want[i])) {
      const val = rest.replace(/^[ \t]+/, '');
      if (val === '') return { status: 'notfound' }; // mapping header, not a scalar
      const parsed = parseScalar(val);
      if (parsed === null) return { status: 'malformed' };
      return { status: 'found', value: parsed };
    }
  }
  return { status: 'notfound' };
}

// Which external models are installed on this machine, and what they are
// called, is a property of the machine rather than of the repo.
const isUserOwned = dottedKey.startsWith('multi_model_review.per_reviewer.');

const order = isUserOwned
  ? [userConfig, localConfig, projectConfig, legacyConfig, defaultsFile]
  : [localConfig, projectConfig, legacyConfig, userConfig, defaultsFile];

for (const file of order) {
  const result = readKey(file, dottedKey);
  if (result.status === 'found') {
    if (file === legacyConfig) process.stderr.write(deprecationNotice + '\n');
    process.stdout.write(result.value + '\n');
    process.exit(0);
  }
  if (result.status === 'malformed') {
    process.stdout.write('\n');
    process.exit(0);
  }
}

process.stdout.write(defaultValue + '\n');
process.exit(0);
NODE_SCRIPT
  exit $?
fi
# --- Fallback path: pure bash + awk (no node on PATH) --------------------
#
# Same resolution semantics as the node path above, implemented with an awk
# program per source file. The awk program emits exactly one line encoding
# its result as "<STATUS>\001<VALUE>" (STATUS one of FOUND/NOTFOUND/
# MALFORMED); \001 (SOH) is used as the field separator instead of ":" or a
# space because scalar values may legitimately contain either.
read_key() {
  # $1 = file path, $2 = dotted key. Sets RK_STATUS and RK_VALUE.
  local file="$1" dotted="$2" out
  if [ ! -r "$file" ]; then
    RK_STATUS="missing"
    RK_VALUE=""
    return
  fi
  out="$(awk -v dotted="$dotted" '
    function parse_scalar(s,    q, i, c, out, after) {
      if (length(s) == 0) return ""
      q = substr(s, 1, 1)
      if (q == "\"" || q == "\x27") {
        out = ""
        i = 2
        while (i <= length(s)) {
          c = substr(s, i, 1)
          if (q == "\"" && c == "\\" && i < length(s)) {
            out = out substr(s, i + 1, 1)
            i += 2
            continue
          }
          if (q == "\x27" && c == "\x27" && substr(s, i + 1, 1) == "\x27") {
            out = out "\x27"
            i += 2
            continue
          }
          if (c == q) {
            after = substr(s, i + 1)
            gsub(/^[ \t]+/, "", after)
            if (after != "" && substr(after, 1, 1) != "#") return "\002malformed\002"
            return out
          }
          out = out c
          i++
        }
        return "\002malformed\002"
      }
      idx = index(s, " #")
      if (idx > 0) s = substr(s, 1, idx - 1)
      gsub(/^[ \t]+|[ \t]+$/, "", s)
      return s
    }
    {
      line = $0
      t = line
      gsub(/^[ \t]+/, "", t)
      if (t == "" || substr(t, 1, 1) == "#") next
      if (match(line, /^[ \t]*/) == 0) { indent = 0 } else { indent = RLENGTH }
      keypart = substr(line, indent + 1)
      if (match(keypart, /^[A-Za-z0-9_-]+:/) == 0) next
      key = substr(keypart, 1, RLENGTH - 1)
      rest = substr(keypart, RLENGTH + 1)

      while (depth > 0 && stack_indent[depth] >= indent) depth--
      depth++
      stack_indent[depth] = indent
      stack_key[depth] = key

      if (depth == n_want) {
        ok = 1
        for (i = 1; i <= n_want; i++) if (stack_key[i] != want[i]) { ok = 0; break }
        if (ok) {
          val = rest
          gsub(/^[ \t]+/, "", val)
          if (val == "") { print "NOTFOUND\001"; found = 1; exit }
          parsed = parse_scalar(val)
          if (parsed == "\002malformed\002") { print "MALFORMED\001" }
          else { printf "FOUND\001%s\n", parsed }
          found = 1
          exit
        }
      }
    }
    BEGIN { n_want = split(dotted, want, ".") ; depth = 0 }
    END { if (!found) print "NOTFOUND\001" }
  ' "$file")"
  case "$out" in
    FOUND$'\001'*)
      RK_STATUS="found"
      RK_VALUE="${out#FOUND$'\001'}"
      ;;
    MALFORMED$'\001'*)
      RK_STATUS="malformed"
      RK_VALUE=""
      ;;
    *)
      RK_STATUS="notfound"
      RK_VALUE=""
      ;;
  esac
}

# Key classes (see the header). Mirrors the node path exactly.
IS_USER_OWNED=0
case "$DOTTED_KEY" in
  multi_model_review.per_reviewer.*) IS_USER_OWNED=1 ;;
esac

if [ "$IS_USER_OWNED" -eq 1 ]; then
  set -- "$USER_CONFIG" "$LOCAL_CONFIG" "$PROJECT_CONFIG" "$LEGACY_CONFIG" "$DEFAULTS_FILE"
else
  set -- "$LOCAL_CONFIG" "$PROJECT_CONFIG" "$LEGACY_CONFIG" "$USER_CONFIG" "$DEFAULTS_FILE"
fi

for cfg_file in "$@"; do
  read_key "$cfg_file" "$DOTTED_KEY"
  if [ "$RK_STATUS" = "found" ]; then
    [ "$cfg_file" = "$LEGACY_CONFIG" ] && echo "$DEPRECATION_NOTICE" >&2
    printf '%s\n' "$RK_VALUE"
    exit 0
  fi
  if [ "$RK_STATUS" = "malformed" ]; then printf '\n'; exit 0; fi
done

printf '%s\n' "$CFG_DEFAULT"
exit 0
