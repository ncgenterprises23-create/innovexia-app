import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_BATCH = 40;
/** Lists at or below this size render fully (no chunking). */
const SHOW_ALL_THRESHOLD = 500;

function nearBottom(el: HTMLElement) {
  return el.scrollHeight - el.scrollTop - el.clientHeight < 200;
}

function sentinelNearViewport(sentinel: HTMLElement) {
  const rect = sentinel.getBoundingClientRect();
  return rect.top <= window.innerHeight + 280;
}

/** Grow visible rows when the user scrolls (panel or page) until all items are shown. */
export function useInfiniteScrollList<T>(
  items: T[],
  resetKey: string,
  batchSize = DEFAULT_BATCH
) {
  const fullList = items.length <= SHOW_ALL_THRESHOLD;
  const [visibleCount, setVisibleCount] = useState(() =>
    fullList ? items.length : Math.min(batchSize, items.length)
  );
  const scrollRootRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLTableRowElement>(null);
  const itemsLengthRef = useRef(items.length);
  itemsLengthRef.current = items.length;

  useEffect(() => {
    const total = items.length;
    if (total <= SHOW_ALL_THRESHOLD) {
      setVisibleCount(total);
    } else {
      setVisibleCount(Math.min(batchSize, total));
    }
  }, [resetKey, batchSize, items.length]);

  const loadMore = useCallback(() => {
    setVisibleCount((c) => {
      const total = itemsLengthRef.current;
      if (c >= total) return c;
      return Math.min(c + batchSize, total);
    });
  }, [batchSize]);

  const tryLoadMore = useCallback(() => {
    if (itemsLengthRef.current <= SHOW_ALL_THRESHOLD) return;
    const el = scrollRootRef.current;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    if (el && nearBottom(el)) {
      loadMore();
      return;
    }
    if (sentinelNearViewport(sentinel)) loadMore();
  }, [loadMore]);

  useEffect(() => {
    if (fullList || items.length === 0) return;

    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { root: null, rootMargin: '320px', threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fullList, items.length, resetKey, loadMore]);

  useEffect(() => {
    if (fullList || items.length === 0) return;

    const el = scrollRootRef.current;
    const onScroll = () => tryLoadMore();
    el?.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    const t = window.setInterval(tryLoadMore, 400);
    return () => {
      el?.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.clearInterval(t);
    };
  }, [fullList, items.length, resetKey, tryLoadMore]);

  useEffect(() => {
    if (fullList || items.length === 0) return;
    const id = window.requestAnimationFrame(() => tryLoadMore());
    return () => window.cancelAnimationFrame(id);
  }, [visibleCount, fullList, items.length, tryLoadMore]);

  const visibleItems = items.slice(0, visibleCount);
  const hasMore = !fullList && visibleCount < items.length;

  return {
    visibleItems,
    scrollRootRef,
    sentinelRef,
    hasMore,
    visibleCount,
    totalCount: items.length,
    fullList,
  };
}