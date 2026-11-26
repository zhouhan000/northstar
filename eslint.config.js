import { defineConfig, globalIgnores } from 'eslint/config';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const features = [
  'overview',
  'academic',
  'projects',
  'career',
  'income',
  'review',
  'tasks',
  'settings',
  'recover',
];

export default defineConfig(
  globalIgnores([
    'dist/',
    'coverage/',
    'test-results/',
    'playwright-report/',
    '.agents/',
    '.codex/',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommended],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    files: ['src/**/*.tsx'],
    extends: [jsxA11y.flatConfigs.recommended],
  },
  {
    files: ['src/**/*.{ts,tsx,js,jsx}'],
    ignores: ['src/data/storage/**'],
    languageOptions: { globals: { window: 'readonly', self: 'readonly' } },
    rules: {
      'no-restricted-globals': [
        'error',
        {
          globals: [
            {
              name: 'localStorage',
              message: 'Use the adapter in src/data/storage.',
            },
            {
              name: 'sessionStorage',
              message: 'Use the adapter in src/data/storage.',
            },
          ],
          checkGlobalObject: true,
        },
      ],
    },
  },
  features.map((feature) => {
    const otherFeatures = features.filter((name) => name !== feature).join('|');

    return {
      files: [`src/features/${feature}/**/*.{ts,tsx,js,jsx}`],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                regex: String.raw`^(?:@/features/|(?:\.\./)+(?:features/)?)(?:${otherFeatures})/(?!index(?:\.[jt]sx?)?$).+`,
                message: "Import from the other feature's public index.",
              },
            ],
          },
        ],
      },
    };
  }),
);
