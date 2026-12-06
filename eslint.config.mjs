import tseslint from 'typescript-eslint';
export default [
  {ignores:['**/dist/**','node_modules/**']},
  ...tseslint.configs.recommended,
  {files:['apps/web/src/**/*.{ts,tsx}'],rules:{'@typescript-eslint/no-explicit-any':'error'}}
];
