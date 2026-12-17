import { useMemo } from 'react';
import { useUIStore } from './stores/uiStore';
import { VaultSidebar } from './components/navigation/VaultSidebar';
import { WorkspaceLayout } from './layouts/WorkspaceLayout';
import { WorkspaceHeader } from './components/workspace/WorkspaceHeader';
import { JobWorkspace } from './components/workspace/JobWorkspace';
import { ContextPanel } from './components/context/ContextPanel';
import { DashboardPage } from './pages/DashboardPage';
import { SettingsPage } from './pages/SettingsPage';
import { sampleJobs } from './features/jobs/sampleJobs';
import type { JobRecord } from './types';
import { CommandPalette } from './components/common/CommandPalette';

export function App() {
  const { activeView, selectedJobId, selectJob, setActiveView } = useUIStore();
  const jobs = sampleJobs; // Phase 1: local sample data. Mutations stored as overrides in future slice.
  const selectedJob: JobRecord | undefined = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) ?? jobs[0],
    [jobs, selectedJobId]
  );

  const content = (() => {
    switch (activeView) {
      case 'dashboard':
        return <DashboardPage jobs={jobs} onOpenJob={(id) => { selectJob(id); setActiveView('discover'); }} />;
      case 'settings':
        return <SettingsPage />;
      case 'discover':
      case 'saved':
      case 'vault':
      case 'review':
      case 'queue':
      case 'interviews':
      case 'followups':
      case 'resume':
      case 'answers':
      case 'activity':
      case 'integrations':
      case 'health':
      default:
        return <JobWorkspace jobs={jobs} selectedJob={selectedJob} />;
    }
  })();

  return (
    <div className="h-full bg-canvas text-text">
      <WorkspaceLayout
        left={<VaultSidebar />}
        header={<WorkspaceHeader />}
        center={content}
        right={<ContextPanel job={selectedJob} />}
      />
      <CommandPalette />
    </div>
  );
}
