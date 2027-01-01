import { describe, expect, it } from "vitest";
import {
  DEFAULT_AWAY_BAR_COLOR,
  DEFAULT_DRAW_BAR_COLOR,
  DEFAULT_HOME_BAR_COLOR,
  colorDistance,
  needsDarkCrestBacking,
  resolveMatchBarColors,
} from "@/lib/team-colors";

describe("resolveMatchBarColors", () => {
  it("uses distinctive primary brand colors for contrasting clubs", () => {
    const colors = resolveMatchBarColors("Arsenal FC", "Chelsea FC");
    expect(colors.home).toBe("#EF0107");
    expect(colors.away).toBe("#1E56D9");
    expect(colors.draw).toBe(DEFAULT_DRAW_BAR_COLOR);
  });

  it("switches to secondary or fallback colors when two teams share similar colors", () => {
    const colors = resolveMatchBarColors("Arsenal FC", "Liverpool FC");
    expect(colorDistance(colors.home, colors.away)).toBeGreaterThanOrEqual(135);
  });

  it("falls back to distinct default colors when team names are unknown", () => {
    const colors = resolveMatchBarColors("Unknown United", "Mystery City");
    expect(colors).toEqual({
      home: DEFAULT_HOME_BAR_COLOR,
      draw: DEFAULT_DRAW_BAR_COLOR,
      away: DEFAULT_AWAY_BAR_COLOR,
    });
  });

  it("flags dark crests and avoids substring collisions like hornets vs nets", () => {
    expect(needsDarkCrestBacking("Tottenham Hotspur FC")).toBe(true);
    expect(needsDarkCrestBacking("Newcastle United FC")).toBe(true);
    expect(needsDarkCrestBacking("Brooklyn Nets")).toBe(true);
    expect(needsDarkCrestBacking("Charlotte Hornets")).toBe(false);
    expect(needsDarkCrestBacking("Arsenal FC")).toBe(false);
    expect(needsDarkCrestBacking(null)).toBe(false);
  });
});
