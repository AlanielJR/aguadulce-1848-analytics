import { siDiscord, siInstagram, siLinktree, siTiktok, siTwitch, siYoutube, type SimpleIcon } from "simple-icons";

export interface Social {
  key: string;
  name: string;
  handle: string;
  url: string;
  cta: string;
  icon: SimpleIcon;
  /** Color de marca para el hover (TikTok es negro en su marca; se usa su rosa). */
  color: string;
}

// Fuente: https://linktr.ee/aguadulce1848fc
export const SOCIALS: Social[] = [
  { key: "instagram", name: "Instagram", handle: "@aguadulce1848fc", url: "https://instagram.com/aguadulce1848fc", cta: "Seguir", icon: siInstagram, color: "#FF0069" },
  { key: "tiktok", name: "TikTok", handle: "@aguadulce1848fc", url: "https://tiktok.com/@aguadulce1848fc", cta: "Seguir", icon: siTiktok, color: "#FF0050" },
  { key: "youtube", name: "YouTube", handle: "@Aguadulce1848FC", url: "https://www.youtube.com/@Aguadulce1848FC", cta: "Suscribirse", icon: siYoutube, color: "#FF0000" },
  { key: "twitch", name: "Twitch", handle: "aguadulce1848", url: "https://www.twitch.tv/aguadulce1848", cta: "Ver en directo", icon: siTwitch, color: "#9146FF" },
  { key: "discord", name: "Discord", handle: "Comunidad oficial", url: "https://discord.gg/tjUYxJgTw", cta: "Unirse", icon: siDiscord, color: "#5865F2" },
];

export const LINKTREE = { url: "https://linktr.ee/aguadulce1848fc", icon: siLinktree };
