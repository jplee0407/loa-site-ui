// 코드 검사(ESLint) 규칙. 실행: npm run lint
// - 오류(error): 안 쓰는 변수·불러오기, 없는 이름 쓰기 등 → 고쳐야 배포됨
// - 경고(warn): 너무 길거나 복잡한 함수 → 배포는 되지만, 새로 만들거나 고칠 때 나누는 것을 목표로
// 코드 모양(줄바꿈·들여쓰기)은 Prettier(npm run format)가 맡으므로 여기서 검사하지 않는다
import js from '@eslint/js';
import vue from 'eslint-plugin-vue';
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'dist-prod/**', 'dist-fresh/**', 'dist-dev/**', 'public/**', 'node_modules/**'] },
  js.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['src/**/*.{js,vue}', 'scripts/**/*.mjs', '*.{js,mjs}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      // ignoreRestSiblings: 비밀번호처럼 돌려주면 안 되는 칸을 빼려고 const { pwd_hash, ...나머지 } 로 쓰는 것은 허용
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      complexity: ['warn', 20],
      'max-lines-per-function': ['warn', { max: 80, skipBlankLines: true, skipComments: true }],
      'vue/multi-word-component-names': 'off'
    }
  },
  {
    files: ['**/*.test.js'],
    languageOptions: { globals: globals.vitest },
    rules: { 'max-lines-per-function': 'off' }
  }
];
