import { useState } from 'react';
import { ImagePreview } from '@/components/image-preview';
const images = ['sales-1.png', 'sales-2.jpg', 'sales-3.png'].map((id, index) => ({
  id,
  title: '示例头像 ' + (index + 1),
  src: import.meta.env.BASE_URL + 'avatars/' + id
}));
export default function Pictures() {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  return (
    <div className='flex flex-wrap gap-3'>
      {images.map((item, i) => (
        <button
          type='button'
          key={item.id}
          onClick={() => {
            setIndex(i);
            setOpen(true);
          }}
        >
          <img className='size-16 rounded-lg object-cover' src={item.src} alt={item.title} />
        </button>
      ))}
      <ImagePreview
        images={images}
        open={open}
        onOpenChange={setOpen}
        index={index}
        onIndexChange={setIndex}
      />
    </div>
  );
}
