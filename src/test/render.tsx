import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ConfirmProvider } from '@/components/ui/ConfirmProvider'
import '@/i18n'

/** Monta un componente con los proveedores de la app y una caché vacía. */
export function renderApp(ui: ReactElement, ruta = '/') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[ruta]}>{ui}</MemoryRouter>
        </ConfirmProvider>
      </QueryClientProvider>,
    ),
  }
}
