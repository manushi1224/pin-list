"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import WishCard from "@/components/wishes/WishCard";
import type { WishWithCategory } from "@/lib/wishes";

interface SortableWishCardProps {
  wish: WishWithCategory;
  isBusy: boolean;
  isDragEnabled: boolean;
  onToggleStatus: (wish: WishWithCategory) => void;
  onRequestDelete: (wish: WishWithCategory) => void;
}

/**
 * Wraps WishCard with dnd-kit sortable behavior so wishes can be dragged
 * smoothly to reorder within the same priority level.
 */
export default function SortableWishCard({
  wish,
  isBusy,
  isDragEnabled,
  onToggleStatus,
  onRequestDelete,
}: SortableWishCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: wish.id,
    disabled: !isDragEnabled,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} className="h-full">
      <WishCard
        wish={wish}
        isBusy={isBusy}
        onToggleStatus={onToggleStatus}
        onRequestDelete={onRequestDelete}
        dragHandleProps={
          isDragEnabled ? { ...attributes, ...listeners } : undefined
        }
        isDragging={isDragging}
      />
    </div>
  );
}
