import type { Config } from "tailwindcss";

/**
 * Tokens live in CSS variables (src/styles/tokens.css). Wrapping them in
 * color-mix lets Tailwind's opacity modifiers work, e.g. `bg-forest-950/45`.
 */
const token = (name: string): string =>
  `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`;

const config = {
  // `relative: true` resolves globs from this file, not process.cwd(), so the
  // build works whether it's started from the repo root or the frontend folder.
  content: { relative: true, files: ["./index.html", "./src/**/*.{ts,tsx}"] },
  theme: {
    extend: {
      colors: {
        forest: {
          950: token("forest-950"),
          900: token("forest-900"),
          800: token("forest-800"),
          700: token("forest-700"),
        },
        leaf: {
          500: token("leaf-500"),
          300: token("leaf-300"),
          100: token("leaf-100"),
          50: token("leaf-50"),
        },
        basket: {
          600: token("basket-600"),
          500: token("basket-500"),
          100: token("basket-100"),
        },
        pepper: { 400: token("pepper-400"), 100: token("pepper-100") },
        tomato: { 600: token("tomato-600"), 100: token("tomato-100") },
        ink: {
          900: token("ink-900"),
          600: token("ink-600"),
          400: token("ink-400"),
        },
        line: token("line"),
        // Legacy namespace kept so un-migrated pages compile.
        chopdrop: {
          green: "var(--green-primary)",
          greenSecondary: "var(--green-secondary)",
          greenAccent: "var(--green-accent)",
          greenLight: "var(--green-light)",
          gold: "var(--gold-primary)",
          goldSecondary: "var(--gold-secondary)",
          goldLight: "var(--gold-light)",
          dark: "var(--dark)",
          muted: "var(--text-secondary)",
        },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ['"Figtree Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      fontSize: {
        // Modular scale (~1.25) with display steps for scene headlines.
        "display-xl": ["clamp(2.75rem, 6.4vw, 5.75rem)", { lineHeight: "0.95", letterSpacing: "-0.035em" }],
        "display-lg": ["clamp(2.125rem, 4.2vw, 3.75rem)", { lineHeight: "1", letterSpacing: "-0.03em" }],
        "display-md": ["clamp(1.625rem, 2.6vw, 2.25rem)", { lineHeight: "1.08", letterSpacing: "-0.02em" }],
      },
      borderRadius: {
        tag: "var(--radius-tag)",
        control: "var(--radius-control)",
        card: "var(--radius-card)",
        stage: "var(--radius-stage)",
        chopdrop: "var(--radius-control)",
      },
      boxShadow: {
        lift: "var(--shadow-lift)",
        float: "var(--shadow-float)",
        chopdrop: "var(--shadow-lift)",
      },
      transitionTimingFunction: {
        "out-expo": "var(--ease-out-expo)",
      },
    },
  },
  plugins: [],
} satisfies Config;

export default config;
