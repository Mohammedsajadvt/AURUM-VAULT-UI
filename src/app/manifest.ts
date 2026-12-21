import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aurum Vault — Savings, EMI & Expense Tracker",
    short_name: "Aurum Vault",
    description:
      "Personal wealth, salary, bank balance, EMI, bills, debt & daily expense management.",
    start_url: "/",
    display: "standalone",
    background_color: "#242D35",
    theme_color: "#0F1B26",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
