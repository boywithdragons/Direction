import type { ViewId } from '../types';

export interface NavItem {
  id: ViewId;
  label: string;
  group: 'main' | 'workflow' | 'system';
}

export const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'main' },
  { id: 'discover', label: 'Discover Jobs', group: 'main' },
  { id: 'saved', label: 'Saved Jobs', group: 'main' },
  { id: 'vault', label: 'Application Vault', group: 'main' },
  { id: 'review', label: 'Ready for Review', group: 'workflow' },
  { id: 'queue', label: 'Application Queue', group: 'workflow' },
  { id: 'interviews', label: 'Interviews', group: 'workflow' },
  { id: 'followups', label: 'Follow-ups', group: 'workflow' },
  { id: 'resume', label: 'Resume Studio', group: 'workflow' },
  { id: 'answers', label: 'Answer Library', group: 'workflow' },
  { id: 'activity', label: 'Activity & Notifications', group: 'system' },
  { id: 'integrations', label: 'Integrations', group: 'system' },
  { id: 'settings', label: 'Settings', group: 'system' },
  { id: 'health', label: 'System Health', group: 'system' }
];
