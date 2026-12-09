import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cocoa: "#2B1710",
        sand: "#EADBCB",
        turquoise: "#19D3C5",
        espresso: "#60483D",
        lagoon: "#075F59",
        parchment: "#F7F0E8",
        ivory: "#FEFAF5",
        cream: "#F4EAE5",
        charcoal: "#2B2323",
        "charcoal-soft": "#493C3B",
        rose: "#AC8887",
        "rose-deep": "#8F6E6D",
        coral: "#E07A5F",
        "coral-soft": "#F3B4A4",
        forest: "#AC8887",
        "forest-light": "#8F6E6D",
        gold: "#E07A5F",
        "gold-soft": "#F3B4A4",
        burgundy: "#AC8887",
        "burgundy-soft": "#C5A8A5",
        red: "#E07A5F",
        steel: "#EDEDED",
      },
      fontFamily: {
        display: ["var(--font-display)", "serif"],
        body: ["var(--font-body)", "sans-serif"],
      },
      letterSpacing: { widest2: "0.25em" },
      keyframes: {
        "fade-up": { "0%": { opacity: "0", transform: "translateY(16px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        "soft-in": { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        float: { "0%, 100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-8px)" } },
      },
      animation: { "fade-up": "fade-up 0.7s ease-out forwards", "soft-in": "soft-in 0.9s ease-out forwards", float: "float 5s ease-in-out infinite" },
    },
  },
  plugins: [],
};
export default config;
