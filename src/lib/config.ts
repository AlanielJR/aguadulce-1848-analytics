export const CLUB = {
  id: process.env.EA_CLUB_ID ?? "1663625",
  platform: process.env.EA_PLATFORM ?? "common-gen5",
  name: "Aguadulce 1848",
  timeZone: "America/Panama",
  twitch: "https://www.twitch.tv/aguadulce1848",
};

export const EA_BASE_URL = "https://proclubs.ea.com/api/fc";

export const hasSupabase = () =>
  Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

export const hasAnthropic = () => Boolean(process.env.ANTHROPIC_API_KEY);

export const AI_MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";
