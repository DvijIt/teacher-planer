export default defineNuxtRouteMiddleware((to) => {
  const user = useSupabaseUser();
  const publicRoutes = ['/', '/calendar-full-vue', '/calendar-test'];

  if (publicRoutes.includes(to.path)) {
    return;
  }

  if (!user.value) {
    return navigateTo('/auth/login');
  }
});