/**
 * Prompt 列表导航纯函数（两栏布局用）
 */

/**
 * 取相邻条目 id。不循环；current 不在列表中时，向下返回第一条、向上返回最后一条。
 */
export function getAdjacentPromptId(
  ids: readonly string[],
  currentId: string | null,
  direction: 1 | -1
): string | null {
  if (ids.length === 0) return null;
  const index = currentId === null ? -1 : ids.indexOf(currentId);
  if (index === -1) {
    return direction === 1 ? ids[0] : ids[ids.length - 1];
  }
  const nextIndex = Math.min(Math.max(index + direction, 0), ids.length - 1);
  return ids[nextIndex];
}

/**
 * 删除某条后应选中的邻居：优先下一条，没有则上一条；列表删空返回 null。
 */
export function pickNeighborAfterRemoval(
  ids: readonly string[],
  removedId: string
): string | null {
  const index = ids.indexOf(removedId);
  if (index === -1) return ids[0] ?? null;
  return ids[index + 1] ?? ids[index - 1] ?? null;
}
