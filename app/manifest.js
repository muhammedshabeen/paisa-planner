export default function manifest() {
  return {
    name: "Paisa · Every rupee, planned.",
    short_name: "Paisa",
    description: "Your monthly budget, savings and daily spend limit.",
    start_url: "/",
    display: "standalone",
    background_color: "#0E1230",
    theme_color: "#0E1230",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
