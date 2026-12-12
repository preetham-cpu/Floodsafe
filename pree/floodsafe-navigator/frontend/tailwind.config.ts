import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { flood: "#0b4963", safe: "#16a37a", danger: "#dc4c4c" } } },
  plugins: [],
};
export default config;
