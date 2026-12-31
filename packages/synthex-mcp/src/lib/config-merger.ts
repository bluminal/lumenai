import { lstat, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { loadConfigDefaults } from "./markdown-loader.js";

type Config = Record<string, unknown>;

/**
 * Deep merges source into target. Arrays are replaced (not merged).
 */
function deepMerge(target: Config, source: Config): Config {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    const targetVal = target[key];
    const sourceVal = source[key];
    if (
      sourceVal !== null &&
      typeof sourceVal === "object" &&
      !Array.isArray(sourceVal) &&
      targetVal !== null &&
      typeof targetVal === "object" &&
      !Array.isArray(targetVal)
    ) {
      result[key] = deepMerge(targetVal as Config, sourceVal as Config);
    } else {
      result[key] = sourceVal;
    }
  }
  return result;
}

/**
 * Loads and parses the default configuration from the plugin's defaults.yaml.
 */
export async function loadDefaults(): Promise<Config> {
  const raw = await loadConfigDefaults();
  return parseYaml(raw) as Config;
}

/** Path to the user-level config, honoring $XDG_CONFIG_HOME. */
export function userConfigPath(): string {
  const base =
    process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config");
  return resolve(base, "synthex", "config.yaml");
}

/** What a layer that exists but cannot be read contributes: multi-model review off. */
const unreadable = (): Config => ({ multi_model_review: { enabled: false } });

async function readConfigFile(path: string): Promise<Config> {
  try {
    const parsed = parseYaml(await readFile(path, "utf-8"), { merge: true }) as unknown;
    if (parsed === null || parsed === undefined) return {};
    const config = parsed as Config;
    const block = config.multi_model_review;
    const readable =
      isMapping(parsed) &&
      !Object.keys(config).some((key) => key.startsWith("multi_model_review.")) &&
      (block === undefined || block === null || isMapping(block));
    return readable ? config : unreadable();
  } catch {
    // Not there at all contributes nothing; there but unreadable means off.
    return lstat(path).then(
      unreadable,
      (error: NodeJS.ErrnoException) =>
        error.code === "ENOENT" || error.code === "ENOTDIR" ? {} : unreadable(),
    );
  }
}

/** In a linked git worktree, the main checkout's gitignored config.local.yaml. */
async function mainCheckoutLocalConfig(projectRoot: string): Promise<Config> {
  const pointer = await readFile(join(projectRoot, ".git"), "utf-8").catch(() => "");
  const main = pointer.match(/^gitdir: (.*)\/\.git\/worktrees\//)?.[1];
  return main ? readConfigFile(resolve(projectRoot, main, ".synthex", "config.local.yaml")) : {};
}

function isMapping(value: unknown): value is Config {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asConfig(value: unknown): Config {
  return isMapping(value) ? value : {};
}

/** Only true, yes and on (any case) switch something on. */
function isOn(value: unknown): boolean {
  return /^(true|yes|on)$/i.test(String(value));
}

/** Every `enabled` under a block, as [path of its parent, on or off]. */
function switches(block: Config, prefix: string[] = []): [string[], boolean][] {
  return Object.entries(block).flatMap(([key, value]): [string[], boolean][] => {
    if (key === "enabled") return [[prefix, isOn(value)]];
    return isMapping(value) ? switches(value, [...prefix, key]) : [];
  });
}

function forceDisabled(root: Config, path: string[]): void {
  let node = root;
  for (const key of path) {
    if (!isMapping(node[key])) node[key] = {};
    node = node[key] as Config;
  }
  node.enabled = false;
}

/**
 * Loads the full Synthex config cascade and merges it, lowest precedence first:
 *
 *   plugin defaults
 *   -> ~/.config/synthex/config.yaml      (user; $XDG_CONFIG_HOME aware)
 *   -> <project>/.synthex-plus/config.yaml (legacy project, deprecated)
 *   -> <project>/.synthex/config.yaml     (project, shared)
 *   -> <project>/.synthex/config.local.yaml (project-local, gitignored)
 *
 * `projectConfigPath` names the shared project file; the local file is read as
 * its sibling. Missing layers are skipped. User config sits below project
 * config, matching Claude Code's settings precedence, with two exceptions:
 *
 *   - `multi_model_review.per_reviewer.*` is user-owned. Which external models
 *     are installed and what they are called is a fact about the machine, so
 *     the user layer wins over the project's.
 *   - any `enabled` under `multi_model_review`, and
 *     `standing_pools.default_multi_model`, is restrictive-wins: off in ANY
 *     layer disables it, the way Claude Code unions permission deny rules. A
 *     repo cannot turn on sending this machine's code to an external CLI when
 *     the user has turned it off. Anything but true, yes or on is off, and so
 *     is a file that exists but cannot be read. Keep in step with
 *     plugins/synthex/scripts/lib/config-get.sh.
 */
export async function mergeConfig(projectConfigPath: string): Promise<Config> {
  const defaults = await loadDefaults();
  const projectRoot = dirname(dirname(projectConfigPath));
  const [user, legacy, project, local, mainLocal] = await Promise.all([
    readConfigFile(userConfigPath()),
    readConfigFile(join(projectRoot, ".synthex-plus", "config.yaml")),
    readConfigFile(projectConfigPath),
    readConfigFile(join(dirname(projectConfigPath), "config.local.yaml")),
    mainCheckoutLocalConfig(projectRoot),
  ]);

  const merged = [user, legacy, project, local].reduce(deepMerge, defaults);

  const userOwned = asConfig(asConfig(user.multi_model_review).per_reviewer);
  if (Object.keys(userOwned).length > 0) {
    const mmr = asConfig(merged.multi_model_review);
    mmr.per_reviewer = deepMerge(asConfig(mmr.per_reviewer), userOwned);
    merged.multi_model_review = mmr;
  }

  for (const layer of [user, legacy, project, local, mainLocal]) {
    for (const [path, on] of switches(asConfig(layer.multi_model_review))) {
      if (!on) forceDisabled(merged, ["multi_model_review", ...path]);
    }
    const pools = asConfig(layer.standing_pools);
    if ("default_multi_model" in pools && !isOn(pools.default_multi_model)) {
      merged.standing_pools = { ...asConfig(merged.standing_pools), default_multi_model: false };
    }
  }

  return merged;
}
