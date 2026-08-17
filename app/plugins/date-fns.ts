import { setDefaultOptions } from 'date-fns'
import { uk } from 'date-fns/locale'

export default defineNuxtPlugin(() => {
  setDefaultOptions({
    locale: uk,
  })
})
