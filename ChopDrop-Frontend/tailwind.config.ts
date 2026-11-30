import type { Config } from "tailwindcss";

const config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        chopdrop: {
          green: "var(--green-primary)",
          greenSecondary: "var(--green-secondary)",
          greenAccent: "var(--green-accent)",
          greenLight: "var(--green-light)",
          gold: "var(--gold-primary)",
          goldSecondary: "var(--gold-secondary)",
          goldLight: "var(--gold-light)",
          dark: "var(--dark)",
          muted: "var(--text-secondary)"
        }
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      borderRadius: {
        chopdrop: "8px"
      },
      boxShadow: {
        chopdrop: "0 18px 45px rgb(27 94 32 / 10%)"
      }
    }
  },
  plugins: []
} satisfies Config;

export default config;
