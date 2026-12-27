import { QueryClient } from '@tanstack/react-query';
import { shouldRetryQuery } from '@/utils/retry';

/** Creates the app QueryClient with the agreed retry/caching defaults. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        retry: shouldRetryQuery,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}

export const queryClient = createQueryClient();
