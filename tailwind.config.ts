import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#050B14",
          900: "#081221",
          850: "#0C192C",
          800: "#10213A",
          700: "#183052",
          600: "#24436E",
        },
        teal: {
          300: "#5EEAD4",
          400: "#2DD4BF",
          500: "#14B8A6",
          600: "#0D9488",
        },
        editorial: {
          paper: "#FAF8F4",
          linen: "#F2EFE8",
          rule: "#DDD7CB",
          ink: "#14233C",
          body: "#2D3744",
          muted: "#626A73",
          teal: "#1F6F78",
          tealHover: "#18575E",
          amber: "#94631E",
          rust: "#9A3931",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        display: ["var(--font-newsreader)", "Georgia", "Cambria", "serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      backgroundImage: {
        "grid-pattern":
          "linear-gradient(to right, rgba(45, 212, 191, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(45, 212, 191, 0.05) 1px, transparent 1px)",
        "hero-radial":
          "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(20, 184, 166, 0.18), rgba(14, 165, 233, 0.08) 45%, transparent 75%)",
      },
      backgroundSize: {
        "grid-sm": "40px 40px",
      },
      animation: {
        "fade-in": "fadeIn 0.35s ease-out",
        "slide-up": "slideUp 0.4s ease-out",
        "pulse-slow": "pulse 3.2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
