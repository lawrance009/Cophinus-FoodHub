const path = require("node:path");

// Explicit config path: PostCSS may run with the repo root as cwd.
module.exports = {
  plugins: {
    tailwindcss: { config: path.join(__dirname, "tailwind.config.ts") },
    autoprefixer: {},
  },
};
