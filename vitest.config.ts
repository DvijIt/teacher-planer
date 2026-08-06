import { defineVitestConfig } from '@nuxt/test-utils/config'

export default defineVitestConfig({
  test: {
    environment: 'happy-dom',
    env: {
      // Pin timezone so date-fns local-time formatting of UTC ("Z") ISO
      // strings is deterministic across dev machines and CI.
      TZ: 'UTC',
    },
    exclude: ['tests/e2e/**', 'node_modules/**'],
  },
})
