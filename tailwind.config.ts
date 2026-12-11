import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Core dark surfaces
        background: "#0E0E10",
        card: {
          DEFAULT: "#1C1C1F",
          hover: "#26262B",
        },
        border: "#2A2A30",

        // Primary yellow CTA button
        accent: {
          DEFAULT: "#F5C842",
          hover: "#E4B632",
          foreground: "#0E0E10",
        },

        // Warm header gradient stops
        header: {
          from: "#C2410C",
          to: "#7F1D1D",
        },

        // 5 Priority level colors
        priority: {
          "need-it-badly": "#EF4444", // 🔥 Fiery red
          "want-so-bad": "#F97316",   // 😍 Warm orange
          "would-be-nice": "#F5C842", // 🙂 Yellow
          "just-a-wish": "#38BDF8",   // ✨ Sky blue
          "dream-big": "#EC6B8B",     // 🌸 Warm rose
        },
      },
      backgroundImage: {
        "header-gradient": "linear-gradient(135deg, #C2410C 0%, #7F1D1D 100%)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-anton)", "Impact", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
