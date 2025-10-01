import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
    ],
  },
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",       // 将 any 错误降级为警告
      "@typescript-eslint/no-unused-vars": "warn",        // 将未使用变量降级为警告
      "@typescript-eslint/no-require-imports": "warn",    // 将 require 导入降级为警告
      "react-hooks/exhaustive-deps": "warn",              // 将 hooks 依赖警告降级
      "@next/next/no-img-element": "warn",                // 将 img 标签警告降级
      "react/no-unescaped-entities": "warn",              // 将未转义字符降级
      "prefer-const": "warn",                             // 将 const 建议降级为警告
    },
  },
];

export default eslintConfig;
