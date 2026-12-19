import hooks from 'eslint-plugin-react-hooks'
import tsParser from '@typescript-eslint/parser'

export default [
  { ignores: ['dist/**', '**/data/**', 'public/**', '.local/**'] },
  {
    files: ['**/*.{js,mjs,jsx,ts,tsx}'],
    plugins: { 'react-hooks': hooks },
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      'react-hooks/exhaustive-deps': 'warn',
      'no-debugger': 'error',
      'no-unreachable': 'error',
      'no-dupe-keys': 'error',
      'no-dupe-args': 'error',
      'no-dupe-else-if': 'error',
      'no-duplicate-case': 'error',
      'no-const-assign': 'error',
      'no-fallthrough': 'error',
      'no-unsafe-finally': 'error',
      'no-async-promise-executor': 'error',
    },
  },
  {
    files: ['test/**/*.mjs', 'src/*.mjs', 'agents/**/*.mjs'],
    rules: { 'no-unused-vars': 'error' },
  },
]
