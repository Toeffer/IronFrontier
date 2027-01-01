import ts from 'typescript-eslint'
export default [
  // Drawing code taken over from the design lab, kept in its own form (D-114).
  { ignores: ['src/rendering/planet/*.js'] },
  ...ts.configs.recommended,
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] } },
]
