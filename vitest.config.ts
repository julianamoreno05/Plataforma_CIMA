import { readFileSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    {
      name: "geojson-loader",
      transform(_code, id) {
        if (id.endsWith(".geojson")) {
          const json = readFileSync(id, "utf-8");
          return {
            code: `export default ${json};`,
            map: null,
          };
        }
        return null;
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
