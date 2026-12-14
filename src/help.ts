// Per-command help: `ha-axi <family> --help` is answered by the CLI framework
// before any handler or credential resolution runs, so it works offline.
import { encode } from "@toon-format/toon";
import { LIST_USAGE, GET_USAGE } from "./entity.js";
import { SERVICE_LIST_USAGE, CALL_USAGE } from "./service.js";
import { TEMPLATE_USAGE, HISTORY_USAGE, LOGBOOK_USAGE } from "./reads.js";
import { AREA_USAGE, DEVICE_USAGE, STATISTICS_USAGE } from "./bridge.js";
import { SETUP_HELP } from "./setup.js";

// Commands are advertised up front so agents can discover the surface.
// Single source of truth for the advertised command surface; src/skill.ts
// derives the SKILL.md command table from this map.
export const COMMAND_SUMMARY: Record<string, string> = {
  ping: "Liveness + auth probe (`{ok, profile, version, latency_ms}`)",
  entity: "List and inspect entities (`list`, `get`)",
  service: "List services; call them behind safety gates (`list`, `call`)",
  template: "Render a Jinja2 template server-side (`render`)",
  history: "State timelines per entity (`get`)",
  logbook: "Human-readable event stream (`get`)",
  area: "Area registry reads over the WS bridge (`list`, `get`)",
  device: "Device registry reads over the WS bridge (`list`)",
  statistics: "Recorder statistic discovery + summaries (`ids`, `get`)",
  setup: "Install ambient SessionStart hooks for Claude/Codex/OpenCode (`hooks`)",
};

/** Flags accepted before or after any family (repeated here for offline help). */
const GLOBAL_FLAGS: Record<string, string> = {
  "--profile, -p": "Named connection profile from the config file",
  "--url": "Override Home Assistant URL (wins over HASS_URLS and profiles)",
  "--token": "Override long-lived access token",
  "--verbose": "Trace candidate URL selection on stderr",
  "--help, -h": "Show help for a command and exit",
  "--version": "Show version (top level only)",
};

type Usage = { usage: string[]; examples: string[] };

/**
 * Split the shared `*_USAGE` arrays into clean `usage`/`example` lines.
 * Prefix-less entries are alternate usage forms (e.g. `statistics get`).
 */
function splitUsage(...blocks: string[][]): Usage {
  const usage: string[] = [];
  const examples: string[] = [];
  for (const line of blocks.flat()) {
    const trimmed = line.trim();
    if (trimmed.startsWith("usage:")) usage.push(trimmed.slice("usage:".length).trim());
    else if (trimmed.startsWith("example:")) examples.push(trimmed.slice("example:".length).trim());
    else if (trimmed.length > 0) usage.push(trimmed);
  }
  return { usage: [...new Set(usage)], examples: [...new Set(examples)] };
}

type HelpDoc = {
  command: string;
  description: string;
  usage: string | string[];
  subcommands?: Record<string, string>;
  flags?: Record<string, string>;
  examples: string[];
};

/** One family block: the SETUP_HELP shape plus the repeated global flags. */
function help(doc: HelpDoc): string {
  const { flags, ...rest } = doc;
  const body: Record<string, unknown> = { ...rest, global_flags: GLOBAL_FLAGS };
  if (flags && Object.keys(flags).length > 0) body.flags = flags;
  return `${encode(body)}\n`;
}

const entityUsage = splitUsage(LIST_USAGE, GET_USAGE);
const serviceUsage = splitUsage(SERVICE_LIST_USAGE, CALL_USAGE);
const templateUsage = splitUsage(TEMPLATE_USAGE);
const historyUsage = splitUsage(HISTORY_USAGE);
const logbookUsage = splitUsage(LOGBOOK_USAGE);
const areaUsage = splitUsage(AREA_USAGE);
const deviceUsage = splitUsage(DEVICE_USAGE);
const statisticsUsage = splitUsage(STATISTICS_USAGE);

export const COMMAND_HELP: Record<string, string> = {
  ping: help({
    command: "ping",
    description: COMMAND_SUMMARY.ping,
    usage: "ha-axi ping [--ambient]",
    flags: {
      "--ambient": "Hook payload: one ambient line, never fails a session start",
    },
    examples: ["ha-axi ping", "ha-axi ping --ambient"],
  }),

  entity: help({
    command: "entity",
    description: COMMAND_SUMMARY.entity,
    usage: entityUsage.usage,
    subcommands: {
      list: "Inventory rows, optionally filtered by domain/area/query",
      get: "Detail for one entity, attributes included",
    },
    flags: {
      "--all": "Include non-curated (helper/diagnostic) entities on `list`",
      "--counts": "Summarize by domain instead of listing rows on `list`",
      "--full": "Do not truncate long attribute or state values",
      "--domain": "Filter `list` by domain, e.g. light",
      "--area": "Filter `list` by area name or id",
      "--query": "Filter `list` by entity id/name substring",
    },
    examples: [
      ...entityUsage.examples,
      "ha-axi entity list --domain light",
      "ha-axi entity list --area Kitchen --counts",
    ],
  }),

  service: help({
    command: "service",
    description: COMMAND_SUMMARY.service,
    usage: serviceUsage.usage,
    subcommands: {
      list: "Discover services, optionally narrowed to one domain",
      call: "Call a service behind the safety gates (dry-run first)",
    },
    flags: {
      "--domain": "Filter `service list` by domain",
      "--entity": "Target entities on `call` (comma-separated ids)",
      "--area": "Target every entity in an area on `call` (gated)",
      "--device": "Target every entity of a device on `call` (gated)",
      "--all": "Target every entity on `call` (gated)",
      "--i-mean-all": "Explicit override for area/device/all bulk targeting",
      "--dry-run": "Print the exact request on `call` without sending it",
    },
    examples: [...serviceUsage.examples, "ha-axi service list --domain light"],
  }),

  template: help({
    command: "template",
    description: COMMAND_SUMMARY.template,
    usage: templateUsage.usage,
    subcommands: {
      render: "Render a Jinja2 template server-side and print the result",
    },
    flags: {
      "--full": "Do not truncate the rendered result",
    },
    examples: [
      ...templateUsage.examples,
      'ha-axi template render "{{ now().isoformat() }}"',
    ],
  }),

  history: help({
    command: "history",
    description: COMMAND_SUMMARY.history,
    usage: historyUsage.usage,
    subcommands: {
      get: "Compact state timeline for one or more entities",
    },
    flags: {
      "--start": "Window start (ISO 8601, defaults to 24h ago)",
      "--end": "Window end (ISO 8601, defaults to now)",
      "--full": "Do not truncate state values",
    },
    examples: [
      ...historyUsage.examples,
      "ha-axi history get light.kitchen --start 2025-01-01T00:00:00Z",
    ],
  }),

  logbook: help({
    command: "logbook",
    description: COMMAND_SUMMARY.logbook,
    usage: logbookUsage.usage,
    subcommands: {
      get: "Chronological event rows, optionally for one entity",
    },
    flags: {
      "--start": "Window start (ISO 8601, defaults to 24h ago)",
      "--end": "Window end (ISO 8601, defaults to now)",
      "--full": "Do not truncate row values",
    },
    examples: [
      ...logbookUsage.examples,
      "ha-axi logbook get --start 2025-01-01T00:00:00Z",
    ],
  }),

  area: help({
    command: "area",
    description: COMMAND_SUMMARY.area,
    usage: areaUsage.usage,
    subcommands: {
      list: "Area registry entries with alias counts",
      get: "One area plus a preview of its entities",
    },
    examples: [...areaUsage.examples, "ha-axi area list"],
  }),

  device: help({
    command: "device",
    description: COMMAND_SUMMARY.device,
    usage: deviceUsage.usage,
    subcommands: {
      list: "Devices with their area, manufacturer, and entity counts",
    },
    flags: {
      "--area": "Filter by area name or id",
    },
    examples: [...deviceUsage.examples, "ha-axi device list"],
  }),

  statistics: help({
    command: "statistics",
    description: COMMAND_SUMMARY.statistics,
    usage: statisticsUsage.usage,
    subcommands: {
      ids: "List statistic ids available in the recorder",
      get: "Fetch summaries for statistic ids over a window",
    },
    flags: {
      "--start": "Window start (ISO 8601, defaults to 24h ago)",
      "--period": "Aggregation period: hour, day, or month",
      "--full": "Do not truncate summary values",
    },
    examples: [...statisticsUsage.examples, "ha-axi statistics ids"],
  }),

  setup: `${SETUP_HELP}\n`,
};
