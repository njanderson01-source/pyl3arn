import { defineConfig } from "vitest/config";
import { resolve } from "node:path";
process.env.VITE_CONFIG_NATIVE_IGNORE_WARNING = "true";
export default defineConfig({
  resolve: { alias: { "@": resolve(import.meta.dirname, "src"), "@content": resolve(import.meta.dirname, "content"), "server-only": resolve(import.meta.dirname, "tests/helpers/empty.ts") } },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx", "tests/integration/**/*.test.ts", "tests/audit/**/*.test.ts"],
    testTimeout: 60000,
    hookTimeout: 60000,
    pool: "forks",
    env: { NODE_ENV: "test" },
  },
});
