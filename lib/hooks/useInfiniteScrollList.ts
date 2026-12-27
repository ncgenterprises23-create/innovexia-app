import { useEffect, useRef, useState } from 'react';

const DEFAULT_BATCH = 25;

/** Slice a list and grow visible rows when the sentinel enters the scroll root (infinite scroll). */
export function useInfiniteScrollList<T>(
  items: T[],
  resetKey: string,
  batchSize = DEFAULT_BATCH
) {
  const [visibleCount, setVisibleCount] = useState(batchSize);
  const scrollRootRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisibleCount(batchSize);
  }, [resetKey, batchSize]);

  useEffect(() => {
    const root = scrollRootRef.current;
    const sentinel = sentinelRef.current;
    if (!sentinel || visibleCount >= items.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((c) => Math.min(c + batchSize, items.length));
        }
      },
      { root, rootMargin: '160px', threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [items.length, visibleCount, batchSize]);

  const visibleItems = items.slice(0, visibleCount);
  const hasMore = visibleCount < items.length;

  return { visibleItems, scrollRootRef, sentinelRef, hasMore };
}