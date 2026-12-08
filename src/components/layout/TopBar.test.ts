import { createElement } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useFileStore } from '@/stores/fileStore';
import { TopBar, getCommandPaletteShortcutKeyParts } from './TopBar';

describe('TopBar command palette shortcut label', () => {
  it('uses the Command symbol on macOS', () => {
    expect(getCommandPaletteShortcutKeyParts('MacIntel')).toEqual({
      modifier: '⌘',
      key: 'K',
      shortcut: 'Command K',
    });
  });

  it('uses Ctrl on Windows', () => {
    expect(getCommandPaletteShortcutKeyParts('Win32')).toEqual({
      modifier: 'Ctrl',
      key: 'K',
      shortcut: 'Ctrl K',
    });
  });
});

describe('TopBar layout', () => {
  beforeEach(() => {
    useFileStore.setState({ workspaceName: 'R-AI-Prompts' });
  });

  afterEach(cleanup);

  it('focuses on search and actions without duplicating the workspace folder label', () => {
    render(createElement(TopBar));

    expect(screen.queryByText('R-AI-Prompts')).toBeNull();
    expect(screen.getByPlaceholderText('Quick search')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Export prompts' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New prompt (Cmd+N)' })).toBeTruthy();
  });
});
