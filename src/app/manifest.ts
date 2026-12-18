import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Life RPG",
    short_name: "Life RPG",
    description: "Квести, цілі та поступ щодня.",
    start_url: "/",
    display: "standalone",
    background_color: "#101418",
    theme_color: "#101418",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
