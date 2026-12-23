import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
export default {
  base: "./",
  plugins: [tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(version) },
};
