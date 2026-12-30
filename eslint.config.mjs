// ESLint 설정: 공통 규칙은 @daracl/lint-config 에서 관리한다.
// 코드 포맷도 ESLint(@stylistic) 가 맡는다(Prettier 미사용). (2칸 · 작은따옴표 · 세미콜론 · 여러 줄 끝 쉼표)
import daracl from '@daracl/lint-config/eslint';

export default daracl(
  {
    vue: false,
    html: false,
    autoImport: false,
    ignores: ['docs/**', 'docCss/**', 'public/**', 'uitest/**', 'example/**', 'style/**', 'test-results/**', '.claude/**'],
    node: ['*.{js,mjs,cjs,ts,mts,cts}', 'tests/**', 'test/**', 'scripts/**'],
    // 2칸, 작은따옴표, 세미콜론
    format: {
      quotes: 'single',
      commaDangle: 'always-multiline',
      arrowParens: true,
      quoteProps: 'as-needed',
    },
  },
  // 작은따옴표가 들어 있는 문자열은 큰따옴표로 쓴다
  {
    rules: { '@stylistic/quotes': ['error', 'single', { avoidEscape: true }] },
  },
  // 기존 코드에 남아 있는 항목: 동작이나 공개 타입이 바뀔 수 있어 자동으로 고치지 않고 경고로 둔다. 고친 뒤 이 블록을 지운다
  {
    files: ['src/**/*.ts'],
    rules: {
      eqeqeq: ['warn', 'smart'],
      'unused-imports/no-unused-vars': ['warn', { args: 'after-used', argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true }],
      'no-prototype-builtins': 'warn',
      'prefer-const': 'warn',
      '@typescript-eslint/no-unused-expressions': 'warn',
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/no-unsafe-function-type': 'warn',
    },
  },
);
