import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/tailwind.css'],
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: [
        '@lucide/vue',
        '@tanstack/vue-query',
        '@tanstack/vue-table',
        '@vee-validate/zod',
        '@vue/devtools-core',
        '@vue/devtools-kit',
        'class-variance-authority',
        'clsx',
        'reka-ui',
        'tailwind-merge',
        'vee-validate',
        'vue-sonner',
        'zod',
      ],
    },
  },
  modules: [
    'shadcn-nuxt',
    '@vueuse/nuxt',
    '@peterbud/nuxt-query',
    '@nuxtjs/supabase',
    '@nuxtjs/color-mode',
  ],
  components: [
    { path: '~/components/shared', prefix: '' },
  ],
  colorMode: {
    classPrefix: '',
    preference: 'light',
    fallback: 'light',
  },
  supabase: {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_KEY,
    types: '~~/types/supabase.ts',
    redirectOptions: {
      login: '/auth/login',
      callback: '/auth/callback',
      exclude: ['/', '/auth/*', '/calendar-test', '/calendar-full-vue'],
    },
    cookieOptions: {
      maxAge: 60 * 60 * 24 * 7, // 7 days
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  },
  runtimeConfig: {
    supabaseServiceKey: process.env.SUPABASE_SECRET_KEY,
    wayforpayMerchantAccount: process.env.WAYFORPAY_MERCHANT_ACCOUNT,
    wayforpaySecretKey: process.env.WAYFORPAY_MERCHANT_SECRET,
    subscriptionPriceMonthly: process.env.SUBSCRIPTION_PRICE_MONTHLY || '299',
    subscriptionPriceYearly: process.env.SUBSCRIPTION_PRICE_YEARLY || '2990',
    public: {
      supabaseUrl: process.env.SUPABASE_URL,
      supabaseKey: process.env.SUPABASE_KEY,
      appUrl: process.env.NUXT_PUBLIC_APP_URL || 'http://localhost:3000',
    },
  },
  shadcn: {
    prefix: '',
    componentDir: '@/components/ui',
  },
  nuxtQuery: {
    autoImports: true,
    devtools: true,
  },
  imports: {
    dirs: [
      'composables/**',
    ],
  },
})
