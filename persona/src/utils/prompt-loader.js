"use strict";

const fs   = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const PROMPTS_DIR = path.resolve(__dirname, "../../prompts");

// Cache — prompts are static at runtime; no need to re-read per request
const _cache = {};

/**
 * Load a versioned system prompt from prompts/<name>.yaml
 *
 * Expected YAML shape:
 *   version: "1"
 *   system: |
 *     You are an enterprise background verification analyst...
 *   output_format: "Career Summary | Skills Summary | Risk Flags | Confidence Assessment"
 */
function loadPrompt(name) {
  if (_cache[name]) return _cache[name];

  const filePath = path.join(PROMPTS_DIR, `${name}.yaml`);
  if (!fs.existsSync(filePath)) {
    throw new Error(`[prompt-loader] Prompt file not found: ${filePath}`);
  }

  const raw    = fs.readFileSync(filePath, "utf8");
  const parsed = yaml.load(raw);

  if (!parsed?.system) {
    throw new Error(`[prompt-loader] Prompt "${name}" is missing required "system" field`);
  }

  _cache[name] = parsed;
  return parsed;
}

module.exports = { loadPrompt };