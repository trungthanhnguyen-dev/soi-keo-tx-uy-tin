export interface TeamColorEntry {
  primary: string;
  secondary?: string;
  darkCrest?: boolean;
}

export const DEFAULT_HOME_BAR_COLOR = "#E03A4D";
export const DEFAULT_AWAY_BAR_COLOR = "#2D66E8";
export const DEFAULT_DRAW_BAR_COLOR = "#B2B5C4";

export const LIGHT_HOME_BAR_COLOR = "#D62F44";
export const LIGHT_AWAY_BAR_COLOR = "#2259D6";

const TEAM_COLOR_RULES: ReadonlyArray<{
  aliases: readonly string[];
  color: TeamColorEntry;
}> = [
  // Premier League
  { aliases: ["arsenal"], color: { primary: "#EF0107", secondary: "#F4F4F6" } },
  { aliases: ["aston villa"], color: { primary: "#95BFE5", secondary: "#8B1D3B" } },
  { aliases: ["bournemouth"], color: { primary: "#DA291C", secondary: "#6C7080" } },
  { aliases: ["brentford"], color: { primary: "#E30613", secondary: "#F4F4F6" } },
  { aliases: ["brighton"], color: { primary: "#0057B8", secondary: "#F4F4F6" } },
  { aliases: ["burnley"], color: { primary: "#8B1D4A", secondary: "#99D6EA" } },
  { aliases: ["chelsea"], color: { primary: "#1E56D9", secondary: "#F4F4F6" } },
  { aliases: ["crystal palace"], color: { primary: "#1B458F", secondary: "#C4122E" } },
  { aliases: ["everton"], color: { primary: "#1C4FD1", secondary: "#F4F4F6" } },
  { aliases: ["fulham"], color: { primary: "#E4E6EE", secondary: "#7C8094", darkCrest: true } },
  { aliases: ["ipswich"], color: { primary: "#3A64A3", secondary: "#F4F4F6" } },
  { aliases: ["leeds"], color: { primary: "#F0C808", secondary: "#3B6ED5" } },
  { aliases: ["leicester"], color: { primary: "#1D56C4", secondary: "#FDBE11" } },
  { aliases: ["liverpool"], color: { primary: "#C8102E", secondary: "#00B2A9" } },
  { aliases: ["manchester city", "man city"], color: { primary: "#6CABDD", secondary: "#2A5DA8" } },
  { aliases: ["manchester united", "man united", "man utd"], color: { primary: "#DA291C", secondary: "#FBE122" } },
  { aliases: ["newcastle"], color: { primary: "#D8DBE6", secondary: "#41B6E6", darkCrest: true } },
  { aliases: ["nottingham forest", "nott'm forest"], color: { primary: "#DD0000", secondary: "#F4F4F6" } },
  { aliases: ["southampton"], color: { primary: "#D71920", secondary: "#F4F4F6" } },
  { aliases: ["sunderland"], color: { primary: "#EB172B", secondary: "#F4F4F6" } },
  { aliases: ["tottenham", "spurs"], color: { primary: "#E8EAF2", secondary: "#6E85D2", darkCrest: true } },
  { aliases: ["west ham"], color: { primary: "#8C2643", secondary: "#1BB1E7" } },
  { aliases: ["wolverhampton", "wolves"], color: { primary: "#FDB913", secondary: "#727688", darkCrest: true } },

  // La Liga
  { aliases: ["alaves", "alavés"], color: { primary: "#1B66C9", secondary: "#F4F4F6" } },
  { aliases: ["athletic club", "athletic bilbao", "athletic"], color: { primary: "#EE2523", secondary: "#F4F4F6" } },
  { aliases: ["atletico", "atlético"], color: { primary: "#CB3524", secondary: "#2A5DAA" } },
  { aliases: ["barcelona", "barça"], color: { primary: "#A50044", secondary: "#004D98" } },
  { aliases: ["celta"], color: { primary: "#8AC3EE", secondary: "#E03A4D" } },
  { aliases: ["elche"], color: { primary: "#1E8449", secondary: "#F4F4F6" } },
  { aliases: ["espanyol"], color: { primary: "#1C74CC", secondary: "#F4F4F6" } },
  { aliases: ["getafe"], color: { primary: "#1D5FB8", secondary: "#F4F4F6" } },
  { aliases: ["girona"], color: { primary: "#D92332", secondary: "#F4F4F6" } },
  { aliases: ["las palmas"], color: { primary: "#F2C922", secondary: "#1E66C4" } },
  { aliases: ["leganes", "leganés"], color: { primary: "#1E66C4", secondary: "#F4F4F6" } },
  { aliases: ["levante"], color: { primary: "#0F4D92", secondary: "#B8293D" } },
  { aliases: ["mallorca"], color: { primary: "#E20613", secondary: "#6E7385" } },
  { aliases: ["osasuna"], color: { primary: "#B81D32", secondary: "#2D52A0" } },
  { aliases: ["oviedo"], color: { primary: "#1F58C9", secondary: "#F5C400" } },
  { aliases: ["rayo vallecano", "rayo"], color: { primary: "#E52421", secondary: "#F4F4F6" } },
  { aliases: ["real betis", "betis"], color: { primary: "#0BB363", secondary: "#F4F4F6" } },
  { aliases: ["real madrid"], color: { primary: "#F0C84C", secondary: "#E8EAF2" } },
  { aliases: ["real sociedad"], color: { primary: "#1E67C8", secondary: "#F4F4F6" } },
  { aliases: ["sevilla"], color: { primary: "#D41F2C", secondary: "#F4F4F6" } },
  { aliases: ["valencia"], color: { primary: "#F77F1E", secondary: "#E6E8F0" } },
  { aliases: ["valladolid"], color: { primary: "#7E3AF2", secondary: "#F4F4F6" } },
  { aliases: ["villarreal"], color: { primary: "#FFE114", secondary: "#2D66E8" } },

  // Serie A
  { aliases: ["milan"], color: { primary: "#FB090B", secondary: "#727688", darkCrest: true } },
  { aliases: ["inter"], color: { primary: "#0166B8", secondary: "#727688", darkCrest: true } },
  { aliases: ["atalanta"], color: { primary: "#1E71B8", secondary: "#707487", darkCrest: true } },
  { aliases: ["bologna"], color: { primary: "#9E1F32", secondary: "#26559C" } },
  { aliases: ["cagliari"], color: { primary: "#A81C32", secondary: "#214D91" } },
  { aliases: ["como"], color: { primary: "#1D68D1", secondary: "#F4F4F6" } },
  { aliases: ["empoli"], color: { primary: "#1E68C8", secondary: "#F4F4F6" } },
  { aliases: ["fiorentina"], color: { primary: "#6B38B8", secondary: "#F4F4F6" } },
  { aliases: ["genoa"], color: { primary: "#B01E2E", secondary: "#254B8F" } },
  { aliases: ["hellas verona", "verona"], color: { primary: "#F2C811", secondary: "#1D56B8" } },
  { aliases: ["juventus"], color: { primary: "#E5E7F0", secondary: "#727688", darkCrest: true } },
  { aliases: ["lazio"], color: { primary: "#87D8F7", secondary: "#2E64B5" } },
  { aliases: ["lecce"], color: { primary: "#F2C922", secondary: "#D1262F" } },
  { aliases: ["monza"], color: { primary: "#E0262A", secondary: "#F4F4F6" } },
  { aliases: ["napoli"], color: { primary: "#12A0D7", secondary: "#2059A8" } },
  { aliases: ["parma"], color: { primary: "#F5C400", secondary: "#1E56B3" } },
  { aliases: ["roma"], color: { primary: "#D42A32", secondary: "#F0BC42" } },
  { aliases: ["sassuolo"], color: { primary: "#00A752", secondary: "#6E7385" } },
  { aliases: ["torino"], color: { primary: "#9B2335", secondary: "#E5E7F0" } },
  { aliases: ["udinese"], color: { primary: "#DFE2EE", secondary: "#F5B800", darkCrest: true } },
  { aliases: ["venezia"], color: { primary: "#F27D16", secondary: "#0B9A5F" } },

  // Bundesliga
  { aliases: ["augsburg"], color: { primary: "#BA3733", secondary: "#0E8543" } },
  { aliases: ["bayern"], color: { primary: "#DC052D", secondary: "#0066B2" } },
  { aliases: ["bochum"], color: { primary: "#1F63C4", secondary: "#F4F4F6" } },
  { aliases: ["bremen", "werder"], color: { primary: "#1D9053", secondary: "#F4F4F6" } },
  { aliases: ["dortmund"], color: { primary: "#FDE100", secondary: "#707487", darkCrest: true } },
  { aliases: ["eintracht", "frankfurt"], color: { primary: "#E1000F", secondary: "#707487", darkCrest: true } },
  { aliases: ["freiburg"], color: { primary: "#E2001A", secondary: "#707487", darkCrest: true } },
  { aliases: ["gladbach", "monchengladbach", "mönchengladbach"], color: { primary: "#00A859", secondary: "#E4E6EE", darkCrest: true } },
  { aliases: ["heidenheim"], color: { primary: "#E30613", secondary: "#2252A3" } },
  { aliases: ["hoffenheim"], color: { primary: "#1961B5", secondary: "#F4F4F6" } },
  { aliases: ["kiel"], color: { primary: "#1866C2", secondary: "#DF2929" } },
  { aliases: ["koln", "köln", "cologne"], color: { primary: "#ED1C24", secondary: "#F4F4F6" } },
  { aliases: ["leipzig"], color: { primary: "#DD0741", secondary: "#F4F4F6" } },
  { aliases: ["leverkusen"], color: { primary: "#E32221", secondary: "#707487", darkCrest: true } },
  { aliases: ["mainz"], color: { primary: "#C3141E", secondary: "#F4F4F6" } },
  { aliases: ["pauli", "st. pauli"], color: { primary: "#A07452", secondary: "#F4F4F6", darkCrest: true } },
  { aliases: ["stuttgart"], color: { primary: "#E32219", secondary: "#F4F4F6" } },
  { aliases: ["union berlin"], color: { primary: "#D4011D", secondary: "#F4F4F6" } },
  { aliases: ["wolfsburg"], color: { primary: "#65B32E", secondary: "#F4F4F6" } },

  // Ligue 1
  { aliases: ["angers"], color: { primary: "#E4E6EE", secondary: "#707487", darkCrest: true } },
  { aliases: ["auxerre"], color: { primary: "#1E66C9", secondary: "#F4F4F6" } },
  { aliases: ["brest"], color: { primary: "#E2001A", secondary: "#F4F4F6" } },
  { aliases: ["le havre"], color: { primary: "#77B5FE", secondary: "#2352A3" } },
  { aliases: ["lens"], color: { primary: "#F2C922", secondary: "#DA291C" } },
  { aliases: ["lille", "losc"], color: { primary: "#E01E26", secondary: "#2B56A8" } },
  { aliases: ["lyon", "olympique lyonnais"], color: { primary: "#1B5FC7", secondary: "#D91C2A" } },
  { aliases: ["marseille", "olympique de marseille"], color: { primary: "#2FAEE0", secondary: "#F4F4F6" } },
  { aliases: ["metz"], color: { primary: "#9B1D3B", secondary: "#F4F4F6" } },
  { aliases: ["monaco"], color: { primary: "#E51B22", secondary: "#F4F4F6" } },
  { aliases: ["montpellier"], color: { primary: "#E86A17", secondary: "#1D4E9E" } },
  { aliases: ["nantes"], color: { primary: "#F7DC28", secondary: "#0D9B52" } },
  { aliases: ["nice"], color: { primary: "#D91E2A", secondary: "#707487", darkCrest: true } },
  { aliases: ["paris saint-germain", "psg", "paris sg"], color: { primary: "#2457A6", secondary: "#DA291C" } },
  { aliases: ["reims"], color: { primary: "#D71920", secondary: "#F4F4F6" } },
  { aliases: ["rennes"], color: { primary: "#E2001A", secondary: "#707487", darkCrest: true } },
  { aliases: ["saint-etienne", "saint-étienne"], color: { primary: "#009944", secondary: "#F4F4F6" } },
  { aliases: ["strasbourg"], color: { primary: "#009EE0", secondary: "#F4F4F6" } },
  { aliases: ["toulouse"], color: { primary: "#6C3EB8", secondary: "#F4F4F6" } },

  // NBA
  { aliases: ["atlanta hawks", "hawks"], color: { primary: "#E03A3E", secondary: "#FDB927" } },
  { aliases: ["boston celtics", "celtics"], color: { primary: "#009E56", secondary: "#E5C158" } },
  { aliases: ["brooklyn nets", "nets"], color: { primary: "#DFE2EE", secondary: "#707487", darkCrest: true } },
  { aliases: ["charlotte hornets", "hornets"], color: { primary: "#0099B5", secondary: "#6E54C8" } },
  { aliases: ["chicago bulls", "bulls"], color: { primary: "#CE1141", secondary: "#707487" } },
  { aliases: ["cleveland cavaliers", "cavaliers", "cavs"], color: { primary: "#9B2242", secondary: "#FDBB30" } },
  { aliases: ["dallas mavericks", "mavericks", "mavs"], color: { primary: "#007DC5", secondary: "#C4CED4" } },
  { aliases: ["denver nuggets", "nuggets"], color: { primary: "#FEC524", secondary: "#2A5CAA" } },
  { aliases: ["detroit pistons", "pistons"], color: { primary: "#1D42BA", secondary: "#C8102E" } },
  { aliases: ["golden state warriors", "warriors"], color: { primary: "#1D428A", secondary: "#FFC72C" } },
  { aliases: ["houston rockets", "rockets"], color: { primary: "#CE1141", secondary: "#C4CED4" } },
  { aliases: ["indiana pacers", "pacers"], color: { primary: "#FDBB30", secondary: "#1D4C9E" } },
  { aliases: ["clippers"], color: { primary: "#C8102E", secondary: "#1D428A" } },
  { aliases: ["los angeles lakers", "lakers"], color: { primary: "#9158D6", secondary: "#FDB927" } },
  { aliases: ["memphis grizzlies", "grizzlies"], color: { primary: "#5D76A9", secondary: "#F5B112" } },
  { aliases: ["miami heat", "heat"], color: { primary: "#C41E3A", secondary: "#F9A01B" } },
  { aliases: ["milwaukee bucks", "bucks"], color: { primary: "#008744", secondary: "#EEE1C6" } },
  { aliases: ["minnesota timberwolves", "timberwolves"], color: { primary: "#236192", secondary: "#78BE20" } },
  { aliases: ["new orleans pelicans", "pelicans"], color: { primary: "#C8102E", secondary: "#B4975A" } },
  { aliases: ["new york knicks", "knicks"], color: { primary: "#006BB6", secondary: "#F58426" } },
  { aliases: ["oklahoma city thunder", "thunder"], color: { primary: "#007AC1", secondary: "#EF3B24" } },
  { aliases: ["orlando magic", "magic"], color: { primary: "#0077C0", secondary: "#C4CED4" } },
  { aliases: ["philadelphia 76ers", "76ers", "sixers"], color: { primary: "#006BB6", secondary: "#ED174C" } },
  { aliases: ["phoenix suns", "suns"], color: { primary: "#E56020", secondary: "#7B52B8" } },
  { aliases: ["portland trail blazers", "blazers"], color: { primary: "#E03A3E", secondary: "#C4CED4" } },
  { aliases: ["sacramento kings", "kings"], color: { primary: "#7A45C4", secondary: "#C4CED4" } },
  { aliases: ["san antonio spurs", "spurs"], color: { primary: "#C4CED4", secondary: "#707487", darkCrest: true } },
  { aliases: ["toronto raptors", "raptors"], color: { primary: "#CE1141", secondary: "#707487" } },
  { aliases: ["utah jazz", "jazz"], color: { primary: "#8358C7", secondary: "#F9A01B" } },
  { aliases: ["washington wizards", "wizards"], color: { primary: "#005EB8", secondary: "#E31837" } },
];

function normalizeTeamName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function aliasMatchesTeam(normalizedName: string, alias: string): boolean {
  if (normalizedName === alias) return true;
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(alias)}($|[^a-z0-9])`, "i");
  return pattern.test(normalizedName);
}

function findTeamEntry(name: string | null | undefined): TeamColorEntry | null {
  if (!name) return null;
  const normalized = normalizeTeamName(name);
  if (!normalized) return null;

  for (const rule of TEAM_COLOR_RULES) {
    for (const alias of rule.aliases) {
      if (aliasMatchesTeam(normalized, alias)) {
        return rule.color;
      }
    }
  }
  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace("#", "").trim();
  const value =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : cleaned;
  const parsed = Number.parseInt(value, 16);
  if (Number.isNaN(parsed)) {
    return [128, 128, 128];
  }
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255];
}

/**
 * Redmean weighted Euclidean RGB distance (~0..765).
 * Values under ~125 tend to look too close side-by-side in a thin probability bar.
 */
export function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const rMean = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  );
}

const MIN_TEAM_COLOR_DISTANCE = 135;

export function resolveMatchBarColors(
  homeTeamName: string,
  awayTeamName: string
): { home: string; draw: string; away: string } {
  const homeEntry = findTeamEntry(homeTeamName);
  const awayEntry = findTeamEntry(awayTeamName);

  if (!homeEntry && !awayEntry) {
    return {
      home: DEFAULT_HOME_BAR_COLOR,
      draw: DEFAULT_DRAW_BAR_COLOR,
      away: DEFAULT_AWAY_BAR_COLOR,
    };
  }

  let home = homeEntry?.primary ?? DEFAULT_HOME_BAR_COLOR;
  let away = awayEntry?.primary ?? DEFAULT_AWAY_BAR_COLOR;

  if (colorDistance(home, away) < MIN_TEAM_COLOR_DISTANCE) {
    if (
      awayEntry?.secondary &&
      colorDistance(home, awayEntry.secondary) >= MIN_TEAM_COLOR_DISTANCE
    ) {
      away = awayEntry.secondary;
    } else if (
      homeEntry?.secondary &&
      colorDistance(homeEntry.secondary, away) >= MIN_TEAM_COLOR_DISTANCE
    ) {
      home = homeEntry.secondary;
    } else {
      home = DEFAULT_HOME_BAR_COLOR;
      away = DEFAULT_AWAY_BAR_COLOR;
    }
  }

  return {
    home,
    draw: DEFAULT_DRAW_BAR_COLOR,
    away,
  };
}

export function needsDarkCrestBacking(teamName: string | null | undefined): boolean {
  return findTeamEntry(teamName)?.darkCrest === true;
}
