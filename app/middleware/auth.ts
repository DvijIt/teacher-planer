export default defineNuxtRouteMiddleware((to) => {
  const user = useSupabaseUser();
  const publicRoutes = ['/'];

  if (publicRoutes.includes(to.path)) {
    return;
  }

  if (!user.value) {
    return navigateTo('/auth/login');
  }
});