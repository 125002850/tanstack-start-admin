import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

export const Route = createFileRoute('/elements/empty-states')({
  head: () => ({
    meta: [{ title: '缺省图预览' }]
  }),
  component: lazyRouteComponent(() => import('@/features/elements/components/empty-states-page'))
});
