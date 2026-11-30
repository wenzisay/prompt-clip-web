import { describe, expect, it } from 'vitest';
import { getAdjacentPromptId, pickNeighborAfterRemoval } from './promptNavigation';

describe('getAdjacentPromptId', () => {
  const ids = ['a', 'b', 'c'];

  it('moves to the next and previous item', () => {
    expect(getAdjacentPromptId(ids, 'b', 1)).toBe('c');
    expect(getAdjacentPromptId(ids, 'b', -1)).toBe('a');
  });

  it('does not wrap at the ends', () => {
    expect(getAdjacentPromptId(ids, 'c', 1)).toBe('c');
    expect(getAdjacentPromptId(ids, 'a', -1)).toBe('a');
  });

  it('falls back to first/last when current is not in the list', () => {
    expect(getAdjacentPromptId(ids, 'x', 1)).toBe('a');
    expect(getAdjacentPromptId(ids, 'x', -1)).toBe('c');
    expect(getAdjacentPromptId(ids, null, 1)).toBe('a');
  });

  it('returns null for an empty list', () => {
    expect(getAdjacentPromptId([], 'a', 1)).toBeNull();
  });
});

describe('pickNeighborAfterRemoval', () => {
  it('prefers the next item, then the previous', () => {
    expect(pickNeighborAfterRemoval(['a', 'b', 'c'], 'b')).toBe('c');
    expect(pickNeighborAfterRemoval(['a', 'b', 'c'], 'c')).toBe('b');
  });

  it('returns null when the list becomes empty', () => {
    expect(pickNeighborAfterRemoval(['a'], 'a')).toBeNull();
    expect(pickNeighborAfterRemoval([], 'a')).toBeNull();
  });

  it('returns the first item when the removed id is not in the list', () => {
    expect(pickNeighborAfterRemoval(['a', 'b'], 'x')).toBe('a');
  });
});
