import { useState } from 'react';
import type { DragEvent } from 'react';

export function useReorder(
  items: { id: string }[],
  disabled: boolean,
  onMove: (id: string, priority: number) => void,
) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const reset = () => {
    setDraggedId(null);
    setDropIndex(null);
  };

  const fromIndex = items.findIndex((item) => item.id === draggedId);
  const showDrop =
    dropIndex !== null &&
    fromIndex !== -1 &&
    dropIndex !== fromIndex &&
    dropIndex !== fromIndex + 1;

  const rowProps = (id: string, index: number) => ({
    draggable: !disabled,
    onDragStart: (e: DragEvent<HTMLLIElement>) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
      setDraggedId(id);
    },
    onDragOver: (e: DragEvent<HTMLLIElement>) => {
      if (!draggedId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const rect = e.currentTarget.getBoundingClientRect();
      const after = e.clientY > rect.top + rect.height / 2;
      setDropIndex(after ? index + 1 : index);
    },
    onDrop: (e: DragEvent<HTMLLIElement>) => {
      e.preventDefault();
      if (draggedId && fromIndex !== -1 && dropIndex !== null) {
        const target = dropIndex > fromIndex ? dropIndex - 1 : dropIndex;
        if (target !== fromIndex) onMove(draggedId, target + 1);
      }
      reset();
    },
    onDragEnd: reset,
  });

  const rowClass = (id: string, index: number) =>
    [
      draggedId === id ? 'opacity-40' : '',
      showDrop && dropIndex === index
        ? 'shadow-[inset_0_2px_0_0_#404040]'
        : showDrop && dropIndex === index + 1 && index === items.length - 1
          ? 'shadow-[inset_0_-2px_0_0_#404040]'
          : '',
      disabled ? '' : 'cursor-grab active:cursor-grabbing',
    ].join(' ');

  return { rowProps, rowClass };
}
