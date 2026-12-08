import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "StudyFlow — учебное пространство",
    short_name: "StudyFlow",
    description: "Планируй учёбу и следи за своими задачами.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8f9fc",
    theme_color: "#f8f9fc",
    lang: "ru",
    icons: [
      { src: "/logo/mark192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo/mark512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/logo/mark1024.png", sizes: "1024x1024", type: "image/png", purpose: "any" },
    ],
  };
}
