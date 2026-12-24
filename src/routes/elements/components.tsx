import { createFileRoute, lazyRouteComponent, notFound } from '@tanstack/react-router';
import { gallerySearch } from '@/features/component-gallery/lib/gallery-search';

const Gallery = lazyRouteComponent(() => import('@/features/component-gallery/components/gallery'));

export const Route = createFileRoute('/elements/components')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  head: () => ({ meta: [{ title: '组件规范预览' }] }),
  validateSearch: gallerySearch,
  component: GalleryPreview
});

function GalleryPreview() {
  const { component, example } = Route.useSearch();
  return (
    <main className='p-4 md:p-6'>
      <Gallery galleryPath='/elements/components' component={component} example={example} />
    </main>
  );
}
