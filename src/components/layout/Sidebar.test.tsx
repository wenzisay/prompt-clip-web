import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentTool } from '@/types/skill';
import { useSkillStore } from '@/stores/skillStore';
import { useUIStore } from '@/stores/uiStore';
import { useUpdaterStore } from '@/stores/updaterStore';
import { Sidebar } from './Sidebar';

const runtime = vi.hoisted(() => ({ isDesktop: true }));

vi.mock('@/services/fileRepository/tauriFileRepository', () => ({
  isTauriRuntime: () => runtime.isDesktop,
}));

vi.mock('@/components/tag/TagTree', () => ({
  TagTree: () => <div>Prompt tag tree</div>,
}));

describe('Sidebar section navigation', () => {
  beforeEach(() => {
    runtime.isDesktop = true;
    useUIStore.setState({ appSection: 'prompts', modalType: null });
    useUpdaterStore.getState().reset();
  });

  afterEach(cleanup);

  it('switches between Prompt and Skill sections in the desktop client', () => {
    render(<Sidebar />);

    expect(screen.getByRole('button', { name: 'Prompts' }).getAttribute('aria-current'))
      .toBe('page');
    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));

    expect(useUIStore.getState().appSection).toBe('skills');
  });

  it('does not expose Skill navigation in the web app', () => {
    runtime.isDesktop = false;

    render(<Sidebar />);

    expect(screen.queryByRole('button', { name: 'Prompts' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Skills' })).toBeNull();
  });

  it('keeps Prompt-only resources and settings in the Prompt section', () => {
    render(<Sidebar />);

    expect(screen.getByText('Prompt tag tree')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Recycle Bin' })).toBeTruthy();
    expect(screen.getByText('Data is stored locally')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Open settings' }));

    expect(useUIStore.getState().modalType).toBe('settings');
  });

  it('hides Prompt resources and opens Skill settings in the Skill section', () => {
    const onSkillSettings = vi.fn();
    useUIStore.setState({ appSection: 'skills' });

    render(<Sidebar onSkillSettings={onSkillSettings} />);

    expect(screen.queryByText('Prompt tag tree')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Recycle Bin' })).toBeNull();
    expect(screen.queryByText('Data is stored locally')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));

    expect(onSkillSettings).toHaveBeenCalledOnce();
  });

  it('delegates section selection to onSelectSection when provided', () => {
    const onSelectSection = vi.fn();
    render(<Sidebar onSelectSection={onSelectSection} />);

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));

    // 走外部处理器（用于未保存修改确认），而非直接改 store
    expect(onSelectSection).toHaveBeenCalledWith('skills');
    expect(useUIStore.getState().appSection).toBe('prompts');
  });

  it('shows a subtle update dot on the settings icon in desktop mode when an update is available', () => {
    useUpdaterStore.setState({
      status: 'available',
      availableUpdate: { version: '1.2.0', currentVersion: '1.1.12' },
    });

    const { rerender } = render(<Sidebar />);
    expect(screen.getByTestId('settings-update-dot')).toBeTruthy();

    runtime.isDesktop = false;
    rerender(<Sidebar />);
    expect(screen.queryByTestId('settings-update-dot')).toBeNull();
  });
});

describe('Sidebar Skills agents list', () => {
  const codex: AgentTool = {
    id: 'codex',
    name: 'Codex',
    installed: true,
    detectionReasons: ['config'],
    configPath: '/home/.codex',
    skillsPath: '/home/.codex/skills',
    targetGroupId: 'shared',
    syncMode: 'inherit',
    effectiveSyncMode: 'copy',
    copyOnly: false,
    iconId: 'codex',
    source: 'builtin',
    enabled: true,
  };
  const cursor: AgentTool = { ...codex, id: 'cursor', name: 'Cursor', iconId: 'cursor' };
  const notInstalled: AgentTool = { ...codex, id: 'windsurf', name: 'Windsurf', installed: false };

  beforeEach(() => {
    runtime.isDesktop = true;
    useUIStore.setState({ appSection: 'skills', modalType: null });
    useSkillStore.getState().reset();
  });

  afterEach(cleanup);

  it('lists only installed agents in the Skills section', () => {
    useSkillStore.setState({ tools: [codex, cursor, notInstalled] });

    render(<Sidebar />);

    expect(screen.getByRole('button', { name: 'Codex' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cursor' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Windsurf' })).toBeNull();
  });

  it('selects an agent and highlights it, then clears on second click', () => {
    useSkillStore.setState({ tools: [codex] });

    render(<Sidebar />);

    fireEvent.click(screen.getByRole('button', { name: 'Codex' }));
    expect(useSkillStore.getState().filter.agentToolId).toBe('codex');
    expect(screen.getByRole('button', { name: 'Codex' }).getAttribute('aria-pressed')).toBe(
      'true'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Codex' }));
    expect(useSkillStore.getState().filter.agentToolId).toBeNull();
  });

  it('shows an empty hint when no agent is installed', () => {
    useSkillStore.setState({ tools: [notInstalled] });

    render(<Sidebar />);

    expect(screen.getByText('No installed agents detected')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Windsurf' })).toBeNull();
  });

  it('shows the enabled skill count for each installed agent', () => {
    useSkillStore.setState({
      tools: [codex, cursor],
      skills: [
        {
          id: 's1',
          name: 's1',
          description: 'd1',
          relativePath: 's1',
          contentHash: 'h1',
          favoritedAt: null,
          categoryIds: [],
          toolStates: {
            codex: { toolId: 'codex', targetGroupId: 'shared', status: 'enabled', actualMode: 'symlink', message: null },
            cursor: { toolId: 'cursor', targetGroupId: 'cursor', status: 'disabled', actualMode: null, message: null },
          },
        },
        {
          id: 's2',
          name: 's2',
          description: 'd2',
          relativePath: 's2',
          contentHash: 'h2',
          favoritedAt: null,
          categoryIds: [],
          toolStates: {
            codex: { toolId: 'codex', targetGroupId: 'shared', status: 'stale', actualMode: 'copy', message: null },
            cursor: { toolId: 'cursor', targetGroupId: 'cursor', status: 'broken', actualMode: 'symlink', message: null },
          },
        },
      ],
    });

    render(<Sidebar />);

    expect(screen.getByTestId('agent-count-codex').textContent).toBe('2');
    expect(screen.getByTestId('agent-count-cursor').textContent).toBe('0');
  });

  it('aggregates shared agents-skills counts for compatible agents and exposes breakdown in tooltip', () => {
    const compatCodex: AgentTool = {
      ...codex,
      targetGroupId: 'group:codex',
      readsSharedAgentsSkills: true,
    };
    const claude: AgentTool = {
      ...codex,
      id: 'claude-code',
      name: 'Claude Code',
      iconId: 'claude-code',
      targetGroupId: 'group:claude',
      readsSharedAgentsSkills: false,
    };
    const agents: AgentTool = {
      ...codex,
      id: 'agents-skills',
      name: 'Agents Skills',
      iconId: 'agents-skills',
      targetGroupId: 'group:agents',
      readsSharedAgentsSkills: false,
    };

    useSkillStore.setState({
      tools: [claude, compatCodex, agents],
      skills: [
        {
          id: 'shared-only',
          name: 'shared-only',
          description: 'd1',
          relativePath: 'shared-only',
          contentHash: 'h1',
          favoritedAt: null,
          categoryIds: [],
          toolStates: {
            codex: { toolId: 'codex', targetGroupId: 'group:codex', status: 'disabled', actualMode: null, message: null },
            'claude-code': { toolId: 'claude-code', targetGroupId: 'group:claude', status: 'disabled', actualMode: null, message: null },
            'agents-skills': { toolId: 'agents-skills', targetGroupId: 'group:agents', status: 'enabled', actualMode: 'symlink', message: null },
          },
        },
        {
          id: 'both-enabled',
          name: 'both-enabled',
          description: 'd2',
          relativePath: 'both-enabled',
          contentHash: 'h2',
          favoritedAt: null,
          categoryIds: [],
          toolStates: {
            codex: { toolId: 'codex', targetGroupId: 'group:codex', status: 'enabled', actualMode: 'symlink', message: null },
            'claude-code': { toolId: 'claude-code', targetGroupId: 'group:claude', status: 'disabled', actualMode: null, message: null },
            'agents-skills': { toolId: 'agents-skills', targetGroupId: 'group:agents', status: 'enabled', actualMode: 'symlink', message: null },
          },
        },
      ],
    });

    render(<Sidebar />);

    // Codex：both-enabled（直连）+ shared-only（来自 Agents Skills）去重后共 2 个
    expect(screen.getByTestId('agent-count-codex').textContent).toBe('2');
    expect(screen.getByRole('button', { name: 'Codex' }).getAttribute('title')).toContain('1 via Agents Skills');
    // Claude Code 不读取 ~/.agents/skills，计数为 0
    expect(screen.getByTestId('agent-count-claude-code').textContent).toBe('0');
    expect(screen.getByRole('button', { name: 'Claude Code' }).getAttribute('title')).toBe('Claude Code');
    // Agents Skills 自身计数为 2
    expect(screen.getByTestId('agent-count-agents-skills').textContent).toBe('2');
  });
});

describe('Sidebar unsaved-changes guard', () => {
  beforeEach(() => {
    runtime.isDesktop = true;
    useUIStore.setState({
      appSection: 'prompts',
      modalType: null,
      isDetailOpen: true,
      selectedPromptId: 'a',
      detailMode: 'edit',
      isEditorDirty: true,
      pendingLeaveAction: null,
    });
  });

  afterEach(() => {
    cleanup();
    useUIStore.setState({ detailMode: 'view', isEditorDirty: false, pendingLeaveAction: null });
  });

  it('asks before switching folders while editing with unsaved changes', () => {
    render(<Sidebar />);

    fireEvent.click(screen.getByRole('button', { name: 'Expand data folder details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Switch folder' }));

    expect(useUIStore.getState().pendingLeaveAction).not.toBeNull();
    expect(useUIStore.getState().isDetailOpen).toBe(true);
  });
});
