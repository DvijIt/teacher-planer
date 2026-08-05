import { MutationCache, QueryCache, QueryClient } from '@tanstack/vue-query';

export default defineNuxtPlugin({
  name: 'nuxt-query',
  enforce: 'pre',
  setup(nuxtApp) {
    nuxtApp.hook('nuxt-query:configure', (getPluginOptions) => {
      const clientOptions = useRuntimeConfig().public.nuxtQuery?.queryClientOptions || {};

      const queryClient = new QueryClient({
        ...clientOptions,
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 хвилина за замовчуванням
            gcTime: 5 * 60 * 1000, // 5 хвилин (колишній cacheTime)
            retry: 1,
            refetchOnWindowFocus: false,
            ...clientOptions.defaultOptions?.queries,
          },
          mutations: {
            retry: 0,
            ...clientOptions.defaultOptions?.mutations,
          },
        },
        queryCache: new QueryCache({
          onError: (error, query) => {
            // Глобальна обробка помилок queries
            console.error('Query error:', error, 'Query key:', query.queryKey);
          },
          onSuccess: (data, query) => {
            if (import.meta.dev) {
              console.log('Query success:', query.queryKey);
            }
          },
        }),
        mutationCache: new MutationCache({
          onError: (error, variables, context, mutation) => {
            // Глобальна обробка помилок mutations
            console.error('Mutation error:', error);
          },
          onSuccess: (data, variables, context, mutation) => {
            if (import.meta.dev) {
              console.log('Mutation success');
            }
          },
        }),
      });

      getPluginOptions(queryClient);
    })
  },
})