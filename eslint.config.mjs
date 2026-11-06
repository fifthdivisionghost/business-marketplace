import js from "@eslint/js";
import next from "@next/eslint-plugin-next";
import tseslint from "typescript-eslint";

export default [
  { ignores: [".next/**", "src/generated/**", "next-env.d.ts", "playwright-report/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ["src/app/**/*.{ts,tsx}"], plugins: { "@next/next": next }, rules: next.configs.recommended.rules },
];
