import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: "#F8F5F0",
        cream: "#EDE5DA",
        charcoal: "#191919",
        "charcoal-soft": "#302C28",
        forest: "#3A332B",
        "forest-light": "#5C5145",
        gold: "#B69A70",
        "gold-soft": "#D8C4A4",
        burgundy: "#6D4C45",
        "burgundy-soft": "#9A7468",
        red: "#8B5E52",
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
