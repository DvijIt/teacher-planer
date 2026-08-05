export function usePagination(initialPage = 1, initialLimit = 10) {
  const page = ref(initialPage)
  const limit = ref(initialLimit)
  
  function nextPage() {
    page.value++
  }
  
  function prevPage() {
    if (page.value > 1) {
      page.value--
    }
  }
  
  function goToPage(p: number) {
    page.value = p
  }
  
  function setLimit(l: number) {
    limit.value = l
    page.value = 1 // Reset to first page
  }
  
  return {
    page,
    limit,
    nextPage,
    prevPage,
    goToPage,
    setLimit,
  }
}