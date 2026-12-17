import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ViewId } from '../types';

export type GroupMode = 'date' | 'employer' | 'title' | 'status';
export type AppGroup = 'applied' | 'not_applied';

interface UIState {
  activeView: ViewId;
  selectedJobId: string | null;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  leftPanelWidth: number;
  rightPanelWidth: number;
  search: string;
  statusFilter: 'all' | 'saved' | 'submitted' | 'ready_for_review' | 'discovered';
  minMatch: number;
  workModeFilter: 'all' | 'Remote' | 'Hybrid' | 'On-site';
  dateFilter: 'all' | 'today' | '7d' | '30d' | 'unknown';
  expandedView: AppGroup;
  vaultGroupBy: GroupMode;
  expandedVaultKeys: string[];
  commandPaletteOpen: boolean;
  setActiveView: (view: ViewId) => void;
  selectJob: (jobId: string) => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  setLeftPanelWidth: (width: number) => void;
  setRightPanelWidth: (width: number) => void;
  setSearch: (value: string) => void;
  setStatusFilter: (value: UIState['statusFilter']) => void;
  setMinMatch: (value: number) => void;
  setWorkModeFilter: (value: UIState['workModeFilter']) => void;
  setDateFilter: (value: UIState['dateFilter']) => void;
  setExpandedView: (group: AppGroup) => void;
  setVaultGroupBy: (value: GroupMode) => void;
  toggleVaultKey: (key: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      activeView: 'dashboard',
      selectedJobId: 'job_1001',
      leftPanelOpen: true,
      rightPanelOpen: true,
      leftPanelWidth: 260,
      rightPanelWidth: 360,
      search: '',
      statusFilter: 'all',
      minMatch: 0,
      workModeFilter: 'all',
      dateFilter: 'all',
      expandedView: 'not_applied',
      vaultGroupBy: 'date',
      expandedVaultKeys: [],
      commandPaletteOpen: false,
      setActiveView: (activeView) => set({ activeView }),
      selectJob: (selectedJobId) => set({ selectedJobId }),
      toggleLeftPanel: () => set((s) => ({ leftPanelOpen: !s.leftPanelOpen })),
      toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
      setLeftPanelWidth: (leftPanelWidth) => set({ leftPanelWidth: Math.min(420, Math.max(200, leftPanelWidth)) }),
      setRightPanelWidth: (rightPanelWidth) => set({ rightPanelWidth: Math.min(560, Math.max(320, rightPanelWidth)) }),
      setSearch: (search) => set({ search }),
      setStatusFilter: (statusFilter) => set({ statusFilter }),
      setMinMatch: (minMatch) => set({ minMatch }),
      setWorkModeFilter: (workModeFilter) => set({ workModeFilter }),
      setDateFilter: (dateFilter) => set({ dateFilter }),
      setExpandedView: (expandedView) => set({ expandedView }),
      setVaultGroupBy: (vaultGroupBy) => set({ vaultGroupBy }),
      toggleVaultKey: (key) =>
        set((s) => ({
          expandedVaultKeys: s.expandedVaultKeys.includes(key)
            ? s.expandedVaultKeys.filter((k) => k !== key)
            : [...s.expandedVaultKeys, key]
        })),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen })
    }),
    {
      name: 'direction-ui-state-v1',
      partialize: (s) => ({
        activeView: s.activeView,
        selectedJobId: s.selectedJobId,
        leftPanelOpen: s.leftPanelOpen,
        rightPanelOpen: s.rightPanelOpen,
        leftPanelWidth: s.leftPanelWidth,
        rightPanelWidth: s.rightPanelWidth,
        vaultGroupBy: s.vaultGroupBy,
        expandedVaultKeys: s.expandedVaultKeys
      })
    }
  )
);
