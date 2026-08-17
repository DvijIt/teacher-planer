export interface BreadcrumbItem {
  label: string
  href?: string
}

const PAGE_LABELS: Record<string, string> = {
  dashboard: 'Дашборд',
  groups: 'Групи',
  students: 'Учні',
  schedule: 'Розклад',
  homework: 'Домашні завдання',
  billing: 'Підписка',
  settings: 'Налаштування',
}

export function useBreadcrumbs() {
  const route = useRoute()

  const breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const segments = route.path.split('/').filter(Boolean)
    if (segments.length === 0)
      return [{ label: 'Головна', href: '/' }]

    const [section, ...rest] = segments
    const label = PAGE_LABELS[section!] ?? section!

    if (rest.length === 0) {
      return [{ label }]
    }

    return [{ label, href: `/${section}` }, { label: rest.join('/') }]
  })

  return {
    breadcrumbs,
  }
}
