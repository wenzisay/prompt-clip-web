/**
 * 测量元素宽度，宽度变化时通过 ResizeObserver 实时更新。
 */

import { useEffect, useState } from 'react';

export function useElementWidth<T extends HTMLElement>(): {
  ref: (node: T | null) => void;
  width: number;
} {
  const [width, setWidth] = useState(0);
  const [node, setNode] = useState<T | null>(null);

  useEffect(() => {
    if (!node) return;
    setWidth(node.clientWidth);
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setWidth(entry.contentRect.width);
      }
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [node]);

  return { ref: setNode, width };
}
