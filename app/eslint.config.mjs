import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    // React Compiler advisory rules. The flagged spots are the deliberate "latest value in a ref" pattern and
    // one-shot state resets on prop change; they are reviewed (see AUDIT-REPORT.md) and kept as warnings.
    rules: { "react-hooks/refs": "warn", "react-hooks/set-state-in-effect": "warn" },
  },
  { ignores: [".next/**", "node_modules/**", "public/pyodide/**", "test-results/**", "playwright-report/**", "next-env.d.ts"] },
];
export default config;
