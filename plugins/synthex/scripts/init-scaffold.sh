#!/usr/bin/env bash
# init-scaffold.sh — mechanical scaffold for `/synthex:init` (FR-HM26).
#
# Replaces the shell-adjacent mechanical work that used to live as prose in
# init.md Steps 2 and 8: writing the short starter config
# (config/project-template.yaml) to the project config path, and creating
# the standard document directories used across Synthex commands. Doing this
# in a zero-token script (rather than Read+Write tool calls per file/dir) is
# FR-HM26.
#
# The starter sets nothing. It must never be a copy of config/defaults.yaml:
# a copied default outranks the user's personal settings, and a copied
# `multi_model_review.enabled: false` vetoes them outright.
#
# Usage:
#   init-scaffold.sh [config_path] [--force]
#
#   config_path   Where to write the project config, relative to the
#                 project root unless given as an absolute path.
#                 Default: .synthex/config.yaml
#   --force       Overwrite an existing config file with the starter, after
#                 saving it as <config_path>.bak (.bak.1, .bak.2 ... if taken).
#                 Used only when init.md Step 1's "reset to defaults" choice
#                 is picked — never the default behavior.
#
# Idempotent: without --force, an existing config file is left untouched
# (exit 0, nothing printed for it) — running this script twice in a row is
# always safe. Directories that already exist are left untouched too.
#
# Resolution:
#   <plugin_root>   this script's own directory, one level up (scripts/..).
#   <project_root>  $CLAUDE_PROJECT_DIR if set, else $PWD.
#
# The starter is written with `cat` through a temp file + atomic `mv -f`.
# No node is needed for that, so none is invoked; nothing here shells out to
# `node`, `jq`, or `python`.
#
# Every directory this script creates (the config file's parent, and each
# document directory) is created via a writability check that itself does
# the `mkdir -p` and then proves the result is actually writable by
# creating and removing a probe file — the same check-writable contract
# `loop-step.sh check-writable` implements for native-looping state, so a
# read-only sandbox is reported clearly (exit 5) instead of failing deep
# inside a later write.
#
# Prints one `Created <path>` line per config file or directory that this
# run actually created; a fully idempotent re-run (nothing new) prints
# nothing and still exits 0.
#
# FR-HM27 (D24): every run (not gated by the idempotency above — history
# can grow between `init` invocations) also samples up to 50 commits via
# `git log` and majority-votes (>=60%) the subject pattern into one of
# `conventional`, `issue-key`, `gitmoji`, `plain`, or `auto` (no clear
# majority). The result is printed as `Detected commit convention: <value>
# (from <N> commits)` and recorded in the config file:
#   - an existing `commit_convention:` line is never changed, because
#     someone may have chosen it; if it differs from the result, a
#     `Kept git.commit_convention: ...` line says so;
#   - without one, a `git:` block is added, but only to a file that still
#     has the starter's first line, and never for `auto`: `auto` is already
#     the default, and writing it would hide the user's personal setting.
# No `git`, no commit history, or a config file that hasn't been created
# yet (writability check above failed) all degrade to `auto`/0 rather than
# failing the script — this step never changes the exit code.
#
# Exit codes:
#   0 - success (created something, or already up to date — idempotent).
#   1 - usage error (unrecognized option, or more than one positional arg).
#   2 - the plugin's config/project-template.yaml is missing or unreadable.
#   3 - refused: the config path resolves inside the plugin root (the
#       plugin's own files, everything in config/ included, are read-only).
#   5 - writability check failed for the config file's directory or a
#       document directory (mirrors loop-step.sh's check-writable contract),
#       or the --force backup could not be written (nothing is overwritten).

set -u

# --------------------------------------------------------------------------
# plugin / project resolution
# --------------------------------------------------------------------------

SCRIPT_SOURCE="${BASH_SOURCE[0]:-$0}"
case "$SCRIPT_SOURCE" in
  */*) SCRIPT_DIR_RAW="${SCRIPT_SOURCE%/*}" ;;
  *) SCRIPT_DIR_RAW="." ;;
esac
SCRIPT_DIR="$(cd "$SCRIPT_DIR_RAW" 2>/dev/null && pwd)"
PLUGIN_ROOT="$(cd "$SCRIPT_DIR/.." 2>/dev/null && pwd)"

project_root() {
  if [ -n "${CLAUDE_PROJECT_DIR:-}" ]; then
    printf '%s' "$CLAUDE_PROJECT_DIR"
  else
    pwd
  fi
}

# --------------------------------------------------------------------------
# argument parsing
# --------------------------------------------------------------------------

CONFIG_REL=""
FORCE=0
for arg in "$@"; do
  case "$arg" in
    --force)
      FORCE=1
      ;;
    -*)
      echo "init-scaffold: unknown option: $arg" >&2
      exit 1
      ;;
    *)
      if [ -n "$CONFIG_REL" ]; then
        echo "init-scaffold: unexpected argument: $arg" >&2
        exit 1
      fi
      CONFIG_REL="$arg"
      ;;
  esac
done
[ -n "$CONFIG_REL" ] || CONFIG_REL=".synthex/config.yaml"

case "$CONFIG_REL" in
  /*) CONFIG_PATH="$CONFIG_REL" ;;
  *) CONFIG_PATH="$(project_root)/$CONFIG_REL" ;;
esac

TEMPLATE_PATH="$PLUGIN_ROOT/config/project-template.yaml"

# Never write inside the plugin root: an argument-order slip (e.g. the
# template path passed as the destination) must not rewrite the plugin's
# own template (see the 5505e48 fix that banned `cp` for this step). The
# destination's directory is resolved physically so `..` and symlinks
# cannot sneak around the check; a not-yet-existing directory is resolved
# through its nearest existing ancestor.
resolve_dir() {
  r="$1"
  suffix=""
  while [ ! -d "$r" ]; do
    case "$r" in
      */*) suffix="/${r##*/}$suffix"; r="${r%/*}"; [ -n "$r" ] || r="/" ;;
      *) suffix="/$r$suffix"; r="." ;;
    esac
  done
  printf '%s%s' "$(cd "$r" 2>/dev/null && pwd -P)" "$suffix"
}
CONFIG_DIR_PHYS="$(resolve_dir "${CONFIG_PATH%/*}")"
PLUGIN_ROOT_PHYS="$(cd "$PLUGIN_ROOT" 2>/dev/null && pwd -P)"
case "$CONFIG_DIR_PHYS/" in
  "$PLUGIN_ROOT_PHYS"/*)
    echo "init-scaffold: refusing to write $CONFIG_REL: it is inside the plugin root ($PLUGIN_ROOT_PHYS), whose files are read-only. Pass a project path such as .synthex/config.yaml." >&2
    exit 3
    ;;
esac

if [ ! -r "$TEMPLATE_PATH" ]; then
  echo "init-scaffold: plugin config template not found or unreadable: $TEMPLATE_PATH" >&2
  exit 2
fi

# --------------------------------------------------------------------------
# check_writable_dir <dir> — mkdir -p, then proves the result is actually
# writable via a probe file. 0 on success, 1 otherwise. Silent; callers
# decide what to print. Mirrors loop-step.sh's check_writable_dir.
# --------------------------------------------------------------------------

check_writable_dir() {
  d="$1"
  mkdir -p "$d" 2>/dev/null || return 1
  probe="$d/.writable-check.$$"
  ( : > "$probe" ) 2>/dev/null || return 1
  rm -f "$probe" 2>/dev/null
  return 0
}

fail_writability() {
  echo "init-scaffold: cannot write to $1 — check directory permissions or the host sandbox mode (e.g. a read-only default sandbox)." >&2
  exit 5
}

# Puts a finished temp file in place. A symlinked config stays a symlink.
replace_config() {
  if [ -L "$CONFIG_PATH" ]; then
    cat "$1" > "$CONFIG_PATH" && rm -f "$1"
  else
    mv -f "$1" "$CONFIG_PATH"
  fi
}

# --------------------------------------------------------------------------
# 1. Config file — idempotent unless --force.
# --------------------------------------------------------------------------

CONFIG_DIR="${CONFIG_PATH%/*}"
[ "$CONFIG_DIR" = "$CONFIG_PATH" ] && CONFIG_DIR="."

if [ -e "$CONFIG_PATH" ] && [ "$FORCE" != "1" ]; then
  : # Idempotent: never overwrite an existing config without --force.
else
  check_writable_dir "$CONFIG_DIR" || fail_writability "$CONFIG_DIR"
  if [ -e "$CONFIG_PATH" ]; then
    BACKUP_PATH="$CONFIG_PATH.bak"
    n=0
    while [ -e "$BACKUP_PATH" ]; do
      n=$((n + 1))
      BACKUP_PATH="$CONFIG_PATH.bak.$n"
    done
    (umask 077; cat "$CONFIG_PATH" > "$BACKUP_PATH") 2>/dev/null || { rm -f "$BACKUP_PATH" 2>/dev/null; fail_writability "$BACKUP_PATH"; }
    echo "Saved the old config as $BACKUP_PATH"
  fi
  TMP_PATH="$CONFIG_PATH.tmp.$$"
  if cat "$TEMPLATE_PATH" > "$TMP_PATH" 2>/dev/null; then
    replace_config "$TMP_PATH"
    echo "Created $CONFIG_REL"
  else
    echo "init-scaffold: failed to read $TEMPLATE_PATH" >&2
    rm -f "$TMP_PATH" 2>/dev/null
    exit 2
  fi
fi

# --------------------------------------------------------------------------
# 2. Document directories — created if missing, left alone otherwise.
# --------------------------------------------------------------------------

DOC_DIRS="docs/reqs docs/plans docs/specs docs/specs/decisions docs/specs/rfcs docs/runbooks docs/retros"

PROJECT_ROOT_DIR="$(project_root)"
for doc_dir in $DOC_DIRS; do
  doc_dir_abs="$PROJECT_ROOT_DIR/$doc_dir"
  if [ -d "$doc_dir_abs" ]; then
    continue
  fi
  # NOTE: check_writable_dir reassigns its own "d"/"probe" globals (no
  # `local`, matching this codebase's sh-portable style) — it must never be
  # called with an argument still needed under names "d" or "probe" after
  # it returns, hence "doc_dir"/"doc_dir_abs" here rather than "d".
  check_writable_dir "$doc_dir_abs" || fail_writability "$doc_dir_abs"
  echo "Created ${doc_dir}/"
done

# --------------------------------------------------------------------------
# 3. Commit convention detection (FR-HM27, D24) — every run, not gated by
#    the config-file idempotency above: history can grow between runs.
#    No node is used here either; git log + POSIX grep/awk only.
# --------------------------------------------------------------------------

DETECTED_CONVENTION="auto"
DETECTED_TOTAL=0
KEPT_LINE=""

if command -v git >/dev/null 2>&1; then
  SUBJECTS="$(cd "$PROJECT_ROOT_DIR" 2>/dev/null && git log --no-merges -n 50 --pretty=format:'%s' 2>/dev/null)"
  if [ -n "$SUBJECTS" ]; then
    TOTAL=$(printf '%s\n' "$SUBJECTS" | grep -c '.')
    # Same recognized-type set as .github/workflows/release.yml's CHANGELOG
    # classification regex (kept in sync by tests/schemas/commit-lint-hook
    # -behavioral.test.ts, which also pins scripts/commit-lint.sh's copy).
    CONV=$(printf '%s\n' "$SUBJECTS" | grep -Ec '^(feat|fix|perf|refactor|revert|build|ci|chore|docs|style|test)(\([^)]+\))?!?:')
    ISSUE=$(printf '%s\n' "$SUBJECTS" | grep -Ec '^(\[[A-Za-z][A-Za-z0-9]*-[0-9]+\]|[A-Za-z][A-Za-z0-9]*-[0-9]+:)')
    GITMOJI=$(printf '%s\n' "$SUBJECTS" | grep -Ec '^:[a-z0-9_+-]+:')
    PLAIN=$((TOTAL - CONV - ISSUE - GITMOJI))
    [ "$PLAIN" -ge 0 ] || PLAIN=0

    DETECTED_TOTAL="$TOTAL"
    if [ "$TOTAL" -gt 0 ]; then
      if [ $((CONV * 100)) -ge $((TOTAL * 60)) ]; then
        DETECTED_CONVENTION="conventional"
      elif [ $((ISSUE * 100)) -ge $((TOTAL * 60)) ]; then
        DETECTED_CONVENTION="issue-key"
      elif [ $((GITMOJI * 100)) -ge $((TOTAL * 60)) ]; then
        DETECTED_CONVENTION="gitmoji"
      elif [ $((PLAIN * 100)) -ge $((TOTAL * 60)) ]; then
        DETECTED_CONVENTION="plain"
      fi
    fi
  fi
fi

# Record the result in the config file (rules in the header). Best-effort: a
# write failure here never changes the exit code — the detected value is
# still printed below either way. `commit_convention` exists only under
# `git:`, so a line-anchored match is safe without a YAML parser.
if [ -f "$CONFIG_PATH" ]; then
  TEMPLATE_HEAD=""
  CONFIG_HEAD=""
  IFS= read -r TEMPLATE_HEAD 2>/dev/null < "$TEMPLATE_PATH"
  { IFS= read -r CONFIG_HEAD < "$CONFIG_PATH"; } 2>/dev/null
  GCC_TMP="$CONFIG_PATH.gcc.tmp.$$"
  if grep -Eq '^[[:space:]]*commit_convention:' "$CONFIG_PATH" 2>/dev/null; then
    CURRENT_CONVENTION="$(sed -nE "s/^[[:space:]]*commit_convention:[[:space:]]*[\"']?([A-Za-z-]*).*/\\1/p" "$CONFIG_PATH" 2>/dev/null)"
    if [ "$CURRENT_CONVENTION" != "$DETECTED_CONVENTION" ]; then
      KEPT_LINE="Kept git.commit_convention: $CURRENT_CONVENTION, already set in $CONFIG_REL"
    fi
  elif [ "$DETECTED_CONVENTION" != "auto" ] && [ "$CONFIG_HEAD" = "$TEMPLATE_HEAD" ] \
    && ! grep -Eq "^[\"']?git[\"']?[[:space:]]*:" "$CONFIG_PATH" 2>/dev/null; then
    { cat "$CONFIG_PATH" && printf '\ngit:\n  commit_convention: %s\n' "$DETECTED_CONVENTION"; } > "$GCC_TMP" 2>/dev/null \
      && replace_config "$GCC_TMP" 2>/dev/null
  fi
  rm -f "$GCC_TMP" 2>/dev/null
fi

echo "Detected commit convention: $DETECTED_CONVENTION (from $DETECTED_TOTAL commits)"
[ -z "$KEPT_LINE" ] || echo "$KEPT_LINE"

exit 0
