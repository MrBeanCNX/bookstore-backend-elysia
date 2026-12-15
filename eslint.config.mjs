import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import stylistic from '@stylistic/eslint-plugin'

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      '@stylistic': stylistic,
    },
    rules: {
      // No semicolons
      '@stylistic/semi': ['error', 'never'],
      // Single quotes
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
      // 2-space indentation
      '@stylistic/indent': ['error', 2],
      // No trailing spaces
      '@stylistic/no-trailing-spaces': 'error',
      // Always one newline at end of file
      '@stylistic/eol-last': ['error', 'always'],
      // No multiple empty lines
      '@stylistic/no-multiple-empty-lines': ['error', { max: 1, maxEOF: 0 }],
      // Space before function parens: none, except anonymous/async arrows
      '@stylistic/space-before-function-paren': ['error', 'always'],
      // Require === / !==
      eqeqeq: ['error', 'always'],
      // Prefer const over let when never reassigned
      'prefer-const': 'error',
      // Disallow var
      'no-var': 'error',
      // Error on unused vars, but allow _-prefixed args
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Explicit any is allowed but warned
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
  {
    ignores: ['node_modules', 'dist', 'build', '.claude'],
  }
)
