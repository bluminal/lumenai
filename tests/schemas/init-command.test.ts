/**
 * Layer 1: Schema validation tests for the init command definition.
 *
 * These tests validate the *definition* (markdown) of the init command,
 * not runtime behavior. They catch regressions where:
 * - Someone removes the concurrent tasks configuration step
 * - AskUserQuestion is removed from the user prompt flow
 * - CPU detection platform commands are removed
 * - Preset options (Yolo, Aggressive, Default) are removed
 * - Integer validation or re-ask loop is removed
 * - Config update targets are removed (both concurrent_tasks keys)
 *
 * Cost: $0 (no LLM calls — pure file parsing)
 */

import { describe, it, expect } from 'vitest';
import {
  validateInitCommand,
  validateDefaultsConcurrentTasks,
  validateCommandSummary,
  extractWorkflowStep,
  extractSubStep,
  loadInitCommand,
  loadDefaultsYaml,
  REQUIRED_CPU_COMMANDS,
  REQUIRED_PRESETS,
} from './init-command.js';

// ── Init Command Definition Tests ────────────────────────────────

describe('Init Command — Concurrent Tasks Step', () => {
  const markdown = loadInitCommand();

  it('passes full schema validation', () => {
    const result = validateInitCommand(markdown);
    expect(result.errors, `Schema errors:\n${result.errors.join('\n')}`).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('has "Configure Concurrent Tasks" as step 3', () => {
    const step = extractWorkflowStep(markdown, 3, 'Configure Concurrent Tasks');
    expect(step).not.toBeNull();
  });

  it('mentions AskUserQuestion in the concurrent tasks step', () => {
    const step = extractWorkflowStep(markdown, 3, 'Configure Concurrent Tasks');
    expect(step).not.toBeNull();
    expect(step!).toContain('AskUserQuestion');
  });

  it('mentions AskUserQuestion at least twice (initial prompt + re-ask)', () => {
    const step = extractWorkflowStep(markdown, 3, 'Configure Concurrent Tasks');
    expect(step).not.toBeNull();
    const count = (step!.match(/AskUserQuestion/g) || []).length;
    expect(count).toBeGreaterThanOrEqual(2);
  });
});

// ── CPU Detection Tests ──────────────────────────────────────────

describe('Init Command — CPU Detection (Step 3a)', () => {
  const markdown = loadInitCommand();
  const detectStep = extractSubStep(markdown, '3a. Detect CPU Count');

  it('has a "Detect CPU Count" sub-step', () => {
    expect(detectStep).not.toBeNull();
  });

  it.each(REQUIRED_CPU_COMMANDS)(
    'includes $platform detection command: $command',
    ({ command }) => {
      expect(detectStep!).toContain(command);
    }
  );

  it('includes Windows detection', () => {
    expect(detectStep!).toMatch(/NUMBER_OF_PROCESSORS/i);
  });

  it('specifies a fallback default of 12', () => {
    expect(detectStep!).toContain('12');
    expect(detectStep!.toLowerCase()).toContain('fallback');
  });
});

// ── Preset Options Tests ─────────────────────────────────────────

describe('Init Command — Preset Options (Step 3b)', () => {
  const markdown = loadInitCommand();
  const calculateStep = extractSubStep(markdown, '3b. Calculate Options');

  it('has a "Calculate Options" sub-step', () => {
    expect(calculateStep).not.toBeNull();
  });

  it.each(REQUIRED_PRESETS)('includes the "%s" preset', (preset) => {
    expect(calculateStep!).toContain(preset);
  });

  it('Aggressive formula uses 75% of CPUs (0.75)', () => {
    expect(calculateStep!).toContain('0.75');
  });

  it('Aggressive formula has a minimum of 8', () => {
    expect(calculateStep!).toContain('8');
  });

  it('Default preset value is 3', () => {
    // "Default" row should contain "3" as the value
    expect(calculateStep!).toMatch(/Default\s*\|.*\b3\b/);
  });
});

// ── User Prompt Tests ────────────────────────────────────────────

describe('Init Command — User Prompt (Step 3c)', () => {
  const markdown = loadInitCommand();
  const askStep = extractSubStep(markdown, '3c. Ask the User');

  it('has an "Ask the User" sub-step', () => {
    expect(askStep).not.toBeNull();
  });

  it('references AskUserQuestion tool', () => {
    expect(askStep!).toContain('AskUserQuestion');
  });

  it('presents all three preset options in the prompt', () => {
    expect(askStep!).toContain('Yolo');
    expect(askStep!).toContain('Aggressive');
    expect(askStep!).toContain('Default');
  });

  it('allows custom number input', () => {
    expect(askStep!.toLowerCase()).toMatch(/custom\s+number|type\s+a/);
  });
});

// ── Validation Tests ─────────────────────────────────────────────

describe('Init Command — Response Validation (Step 3d)', () => {
  const markdown = loadInitCommand();
  const validateStep = extractSubStep(markdown, '3d. Validate the Response');

  it('has a "Validate the Response" sub-step', () => {
    expect(validateStep).not.toBeNull();
  });

  it('requires a positive integer', () => {
    expect(validateStep!.toLowerCase()).toContain('integer');
    expect(validateStep!.toLowerCase()).toContain('positive');
  });

  it('supports option selection by number (e.g., "1", "2", "3")', () => {
    expect(validateStep!).toMatch(/option.*number|picks an option by number/i);
  });

  it('supports option selection by name (e.g., "yolo", "aggressive")', () => {
    expect(validateStep!).toMatch(/name.*yolo|name.*aggressive/i);
  });

  it('re-asks using AskUserQuestion on invalid input', () => {
    expect(validateStep!).toContain('AskUserQuestion');
  });

  it('specifies a re-ask loop (repeat until valid)', () => {
    expect(validateStep!.toLowerCase()).toMatch(/repeat|loop/);
  });

  it('does NOT proceed without a valid integer', () => {
    expect(validateStep!).toMatch(/do not proceed|Do NOT proceed/i);
  });
});

// ── Config Update Tests ──────────────────────────────────────────

describe('Init Command — Config Update (Step 3e)', () => {
  const markdown = loadInitCommand();
  const updateStep = extractSubStep(markdown, '3e. Update the Config File');

  it('has an "Update the Config File" sub-step', () => {
    expect(updateStep).not.toBeNull();
  });

  it('targets implementation_plan.concurrent_tasks', () => {
    expect(updateStep!).toContain('implementation_plan.concurrent_tasks');
  });

  it('targets next_priority.concurrent_tasks', () => {
    expect(updateStep!).toContain('next_priority.concurrent_tasks');
  });

  it('updates both concurrent_tasks values', () => {
    // Should mention "both" to make it clear
    expect(updateStep!.toLowerCase()).toContain('both');
  });
});

// ── defaults.yaml Concurrent Tasks Tests ─────────────────────────

describe('defaults.yaml — Concurrent Tasks Config', () => {
  const yaml = loadDefaultsYaml();

  it('passes concurrent tasks config validation', () => {
    const result = validateDefaultsConcurrentTasks(yaml);
    expect(result.errors, `Config errors:\n${result.errors.join('\n')}`).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('has implementation_plan.concurrent_tasks with a numeric value', () => {
    expect(yaml).toMatch(/implementation_plan:[\s\S]*?concurrent_tasks:\s*\d+/);
  });

  it('has next_priority.concurrent_tasks with a numeric value', () => {
    expect(yaml).toMatch(/next_priority:[\s\S]*?concurrent_tasks:\s*\d+/);
  });

  it('both concurrent_tasks default to 3', () => {
    // Both sections should default to 3
    const implMatch = yaml.match(/implementation_plan:[\s\S]*?concurrent_tasks:\s*(\d+)/);
    const nextMatch = yaml.match(/next_priority:[\s\S]*?concurrent_tasks:\s*(\d+)/);
    expect(implMatch).not.toBeNull();
    expect(nextMatch).not.toBeNull();
    expect(implMatch![1]).toBe('3');
    expect(nextMatch![1]).toBe('3');
  });
});

// ── Command Summary Tests ────────────────────────────────────────

describe('Init Command — "What This Command Does" Summary', () => {
  const markdown = loadInitCommand();

  it('passes summary validation', () => {
    const result = validateCommandSummary(markdown);
    expect(result.errors, `Summary errors:\n${result.errors.join('\n')}`).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('mentions concurrent task configuration in the summary', () => {
    const summaryMatch = markdown.match(
      /## What This Command Does\s*\n([\s\S]*?)(?=## Workflow)/
    );
    expect(summaryMatch).not.toBeNull();
    expect(summaryMatch![1].toLowerCase()).toMatch(/concurrent|parallelism/);
  });

  it('lists 8 numbered steps in the summary', () => {
    const summaryMatch = markdown.match(
      /## What This Command Does\s*\n([\s\S]*?)(?=## Workflow)/
    );
    expect(summaryMatch).not.toBeNull();
    const numberedSteps = summaryMatch![1]
      .split('\n')
      .filter((l) => /^\d+\./.test(l.trim()));
    expect(numberedSteps.length).toBe(8);
  });
});

// ── Workflow Step Ordering Tests ─────────────────────────────────

describe('Init Command — Workflow Step Ordering', () => {
  const markdown = loadInitCommand();

  it('step 1 is "Check for Existing Configuration"', () => {
    expect(extractWorkflowStep(markdown, 1, 'Check for Existing Configuration')).not.toBeNull();
  });

  it('step 2 is "Create Configuration File"', () => {
    expect(extractWorkflowStep(markdown, 2, 'Create Configuration File')).not.toBeNull();
  });

  it('step 3 is "Configure Concurrent Tasks"', () => {
    expect(extractWorkflowStep(markdown, 3, 'Configure Concurrent Tasks')).not.toBeNull();
  });

  it('step 4 is "Configure Multi-Model Review"', () => {
    expect(extractWorkflowStep(markdown, 4, 'Configure Multi-Model Review')).not.toBeNull();
  });

  it('step 5 is "Update .gitignore"', () => {
    expect(extractWorkflowStep(markdown, 5, 'Update')).not.toBeNull();
  });

  it('step 6 is "Create `.worktreeinclude`"', () => {
    expect(extractWorkflowStep(markdown, 6, 'Create `.worktreeinclude`')).not.toBeNull();
  });

  it('step 7 is "Ask About Starring the Repo"', () => {
    expect(extractWorkflowStep(markdown, 7, 'Ask About Starring the Repo')).not.toBeNull();
  });

  it('step 8 is "Create Document Directories"', () => {
    expect(extractWorkflowStep(markdown, 8, 'Create Document Directories')).not.toBeNull();
  });

  it('step 9 is "Confirm and Guide"', () => {
    expect(extractWorkflowStep(markdown, 9, 'Confirm and Guide')).not.toBeNull();
  });

  it('concurrent tasks step comes after config creation', () => {
    const configPos = markdown.indexOf('### 2. Create Configuration File');
    const concurrentPos = markdown.indexOf('### 3. Configure Concurrent Tasks');
    expect(configPos).toBeGreaterThan(-1);
    expect(concurrentPos).toBeGreaterThan(configPos);
  });

  it('concurrent tasks step comes before .gitignore update', () => {
    const concurrentPos = markdown.indexOf('### 3. Configure Concurrent Tasks');
    const gitignorePos = markdown.indexOf('### 5. Update .gitignore');
    expect(concurrentPos).toBeGreaterThan(-1);
    expect(gitignorePos).toBeGreaterThan(concurrentPos);
  });
});

// ── Short Starter Config ─────────────────────────────────────────

describe('Init Command — writes a short starter, not a copy of the defaults', () => {
  const markdown = loadInitCommand();

  it('Step 2 and its no-shell fallback use the project template and forbid copying defaults.yaml', () => {
    const step = extractWorkflowStep(markdown, 2, 'Create Configuration File')!;
    const fallback = step.slice(step.indexOf('**Fallback'));
    expect(step).toContain('config/project-template.yaml');
    expect(fallback).toContain("load the plugin's `config/project-template.yaml`");
    expect(fallback).toContain('Never copy `config/defaults.yaml` into the project');
  });

  it('Step 3e adds the concurrent_tasks blocks when they are missing', () => {
    const update = extractSubStep(markdown, '3e. Update the Config File')!;
    expect(update).toMatch(/If the block is missing .* add it at the end of the file/);
    expect(update).toContain('Never add a second block with the same name');
    expect(update).toMatch(/chose \*\*Default\*\* and the file has neither key, write nothing/);
  });

  it('no shipped text tells users to copy the whole defaults file', () => {
    expect(loadDefaultsYaml()).not.toMatch(/copy this file to/);
    expect(loadDefaultsYaml()).toContain('Do not copy this whole file into a project');
  });
});

// ── Cleaning Up an Old Full Copy ─────────────────────────────────

describe('Init Command — Step 1a cleans an old copy only after a yes', () => {
  const markdown = loadInitCommand();
  const step = markdown.slice(markdown.indexOf('#### 1a.'), markdown.indexOf('### 2. '));

  it('lists first, asks, and only then applies', () => {
    const list = step.indexOf('scripts/clean-config.mjs');
    const ask = step.indexOf('AskUserQuestion');
    const apply = step.indexOf('once more with `--apply`');
    expect(list).toBeGreaterThan(-1);
    expect(ask).toBeGreaterThan(list);
    expect(apply).toBeGreaterThan(ask);
    expect(step).toContain('Without a clear answer, do not run `--apply`');
  });

  it('asks about the multi-model "off" lines separately and says what removing them can do', () => {
    expect(step).toMatch(/ask about it separately/);
    expect(step).toMatch(/Remove the "off" lines.*can send code to those outside tools/);
    expect(step).toMatch(/`--drop-multi-model-off` only if/);
  });

  it('asks once: no second question after an answer, and no wizard after "Keep it off"', () => {
    expect(markdown).toMatch(/Do Step 1a first\. If the user answered its question, go to Step 2/);
    const step4 = markdown.slice(markdown.indexOf('### 4. '), markdown.indexOf('### 5. '));
    expect(step4).toMatch(/Skip this step if the user chose "Keep it off"/);
  });

  it('asks about the "off" lines before a reset too', () => {
    const step1 = markdown.slice(markdown.indexOf('### 1. '), markdown.indexOf('#### 1a.'));
    expect(step1).toMatch(/Before a reset[\s\S]*multi-model review off[\s\S]*put those lines back/);
  });

  it('changes nothing when the script cannot run', () => {
    expect(step).toMatch(/no shell or no Node:.*change nothing/);
  });
});
