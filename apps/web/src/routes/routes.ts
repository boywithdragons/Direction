import type { ViewId } from '../types';

export interface NavItem {
  id: ViewId;
  label: string;
  group: 'main';
}

export const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'main' },
  { id: 'all-jobs', label: 'All Jobs', group: 'main' },
  { id: 'add-job', label: 'Add Job', group: 'main' },
  { id: 'applied', label: 'Applied Jobs', group: 'main' },
  { id: 'responses', label: 'Responses', group: 'main' },
  { id: 'interviews', label: 'Interviews', group: 'main' },
  { id: 'followups', label: 'Follow-Ups', group: 'main' },
  { id: 'vault', label: 'Application Vault', group: 'main' },
  { id: 'spreadsheet', label: 'My Spreadsheet', group: 'main' },
  { id: 'settings', label: 'Settings', group: 'main' }
];
