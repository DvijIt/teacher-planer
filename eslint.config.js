import antfu from '@antfu/eslint-config'

export default antfu(
  {
    vue: true,
    typescript: true,
    // Форматування бере на себе цей конфіг — Prettier у проєкті не потрібен.
    stylistic: {
      indent: 2,
      quotes: 'single',
      semi: false,
    },
    ignores: [
      'www/.nuxt',
      'www/.output',
      // Генерується `scripts/build-registry.mjs` — правити руками нічого.
      'registry.json',
      'www/public/r',
      'docs/',
      '**/*.md',
      '**/*.mjs',
      'nuxt.config.ts',
      '**/01.nuxt-query.ts',
      '**/config.toml',
    ],
  },
  {
    rules: {
      'vue/custom-event-name-casing': ['error', 'kebab-case', { ignores: ['update:modelValue'] }],
      'vue/max-attributes-per-line': ['error', {
        singleline: { max: 3 },
        multiline: { max: 1 },
      }],
      'style/object-property-newline': ['error', {
        allowAllPropertiesOnSameLine: true,
      }],
      'style/function-call-argument-newline': ['error', 'consistent'],
      'pnpm/yaml-enforce-settings': 'off',
    },
  },
)
