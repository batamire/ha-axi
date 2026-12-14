import { describe, expect, it } from "vitest";
import { runCli } from "./helpers.js";

// Help is answered before credentials or config resolution, so these runs
// deliberately carry no HASS_URL/HASS_TOKEN.
const NO_CREDS = { env: { HASS_URL: undefined, HASS_TOKEN: undefined } };

const FAMILIES = [
  "ping",
  "entity",
  "service",
  "template",
  "history",
  "logbook",
  "area",
  "device",
  "statistics",
  "setup",
] as const;

// Command flags each family's parser accepts (global flags are checked apart).
const FLAGS: Record<(typeof FAMILIES)[number], string[]> = {
  ping: ["--ambient"],
  entity: ["--all", "--counts", "--full", "--domain", "--area", "--query"],
  service: ["--domain", "--entity", "--area", "--device", "--all", "--i-mean-all", "--dry-run"],
  template: ["--full"],
  history: ["--start", "--end", "--full"],
  logbook: ["--start", "--end", "--full"],
  area: [],
  device: ["--area"],
  statistics: ["--start", "--period", "--full"],
  setup: ["--check"],
};

describe("<command> --help", () => {
  for (const family of FAMILIES) {
    it(`prints offline TOON help for ${family}`, async () => {
      const res = await runCli([family, "--help"], NO_CREDS);
      expect(res.status).toBe(0);
      expect(res.stdout).toContain(`command: ${family}`);
      expect(res.stdout).toMatch(/^usage/m);
      expect(res.stdout).toMatch(/(^|\n)global_flags:/);
      expect(res.stdout.endsWith("\n")).toBe(true);
      if (FLAGS[family].length > 0) expect(res.stdout).toMatch(/(^|\n)flags:/);
      else expect(res.stdout).not.toMatch(/(^|\n)flags:/);
      for (const flag of FLAGS[family]) expect(res.stdout).toContain(flag);
    });
  }

  it("lets help win over positional junk", async () => {
    const res = await runCli(["entity", "--help", "extra"], NO_CREDS);
    expect(res.status).toBe(0);
    expect(res.stdout).toContain("command: entity");
    expect(res.stdout).not.toContain("Unknown entity command");
  });

  it("prints help for ping without an error envelope", async () => {
    const res = await runCli(["ping", "--help"], NO_CREDS);
    expect(res.status).toBe(0);
    expect(res.stdout).toContain("command: ping");
    expect(res.stdout).not.toMatch(/(^|\n)error:/);
  });
});

describe("-h", () => {
  it("shows top-level help", async () => {
    const res = await runCli(["-h"], NO_CREDS);
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('usage: "ha-axi <command');
    expect(res.stdout).toContain("commands:");
  });

  for (const family of ["entity", "setup"]) {
    it(`shows ${family} help`, async () => {
      const res = await runCli([family, "-h"], NO_CREDS);
      expect(res.status).toBe(0);
      expect(res.stdout).toContain(`command: ${family}`);
    });
  }
});

describe("top-level --help", () => {
  it("still lists commands and the built-in update section", async () => {
    const res = await runCli(["--help"], NO_CREDS);
    expect(res.status).toBe(0);
    expect(res.stdout).toContain("commands:");
    expect(res.stdout).toContain("ping");
    expect(res.stdout).toContain("built-in");
    expect(res.stdout).toContain("update");
  });
});

describe("unknown flags", () => {
  it("rejects an unknown flag with exit 2", async () => {
    const res = await runCli(["entity", "--nope"], NO_CREDS);
    expect(res.status).toBe(2);
    expect(res.stdout).toContain("VALIDATION_ERROR");
  });
});
