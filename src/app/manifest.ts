import type { MetadataRoute } from "next";

/** Installable web app ("Add to Home screen" on Android Chrome / "Install" on desktop Chrome). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Python for AI Tutor",
    short_name: "PyTutor",
    description: "Learn practical Python for AI work with real code, hints and projects. Progress is saved on this device.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
