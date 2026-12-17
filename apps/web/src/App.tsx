import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useLocalApi } from './api/LocalApiProvider';
import type { LocalApplication, LocalJob, Profile, ProfileIndex } from './api/client';
import { toLocalJobRecord } from './features/jobs/localJobAdapter';

export function App() {
  const { activeView, selectedJobId, selectJob, setActiveView } = useUIStore();
  const api = useLocalApi();
  const [localJobs, setLocalJobs] = useState<LocalJob[]>([]);
  const [localApplications, setLocalApplications] = useState<LocalApplication[]>([]);
  const [profiles, setProfiles] = useState<Array<{ id: string; profile: Profile }>>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const isLocalData =
    api.isPaired && api.phase !== 'checking' && api.phase !== 'offline';

  useEffect(() => {
    let active = true;
    if (!api.isPaired) {
      setLocalJobs([]);
      setLocalApplications([]);
      setProfiles([]);
      setSelectedProfileId(null);
      setDataError(null);
      return () => {
        active = false;
      };
    }
    if (api.phase === 'checking' || api.phase === 'offline') {
      return () => {
        active = false;
      };
    }

    const loadLocalData = async () => {
      try {
        const jobs = await api.getJobs();
        let applications: LocalApplication[] = [];
        let loadedProfiles: Array<{ id: string; profile: Profile }> = [];
        if (api.phase === 'unlocked') {
          const [applicationRows, profileIndexes] = await Promise.all([
            api.getApplications(),
            api.getProfiles(),
          ]);
          applications = applicationRows;
          loadedProfiles = await Promise.all(
            profileIndexes.map(async (profile: ProfileIndex) => ({
              id: profile.id,
              profile: await api.getProfile(profile.id),
            })),
          );
        }
        if (!active) return;
        setLocalJobs(jobs);
        setLocalApplications(applications);
        setProfiles(loadedProfiles);
        setSelectedProfileId((current) => {
          if (current && loadedProfiles.some((profile) => profile.id === current)) {
            return current;
          }
          return loadedProfiles.length === 1 ? loadedProfiles[0].id : null;
        });
        setDataError(null);
      } catch (error) {
        if (active) {
          setDataError(
            error instanceof Error
              ? error.message
              : 'Local data could not be loaded.',
          );
        }
      }
    };

    void loadLocalData();
    return () => {
      active = false;
    };
  }, [
    api.isPaired,
    api.phase,
    api.getJobs,
    api.getApplications,
    api.getProfiles,
    api.getProfile,
    activeView,
  ]);

  const handleCreateJob = useCallback(async (job: Parameters<typeof api.saveJob>[0]) => {
    await api.saveJob(job);
    setLocalJobs(await api.getJobs());
  }, [api.saveJob, api.getJobs]);

  const handleArchiveJob = useCallback(async (jobId: string) => {
    await api.archiveJob(jobId);
    setLocalJobs(await api.getJobs());
  }, [api.archiveJob, api.getJobs]);

  const handleSaveJob = useCallback(async (jobId: string) => {
    if (!selectedProfileId) {
      throw new Error('Choose a local profile before saving an application.');
    }
    const applicationId = await api.saveApplication(selectedProfileId, jobId);
    await api.setApplicationStatus(applicationId, 'SAVED');
    setLocalApplications(await api.getApplications());
  }, [
    api.saveApplication,
    api.setApplicationStatus,
    api.getApplications,
    selectedProfileId,
  ]);

  const jobs = useMemo(
    () =>
      isLocalData
        ? localJobs.map((job) =>
            toLocalJobRecord(
              job,
              localApplications.find(
                (application) =>
                  application.jobId === job.id &&
                  application.profileId === selectedProfileId,
              ),
            ),
          )
        : sampleJobs,
    [isLocalData, localJobs, localApplications, selectedProfileId],
  );
  const selectedJob: JobRecord | undefined = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) ?? jobs[0],
    [jobs, selectedJobId]
  );

  const content = (() => {
    switch (activeView) {
      case 'dashboard':
        return <DashboardPage jobs={jobs} isLocalData={isLocalData} onOpenJob={(id) => { selectJob(id); setActiveView('discover'); }} />;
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
        return (
          <JobWorkspace
            jobs={jobs}
            selectedJob={selectedJob}
            isLocalData={isLocalData}
            vaultUnlocked={api.phase === 'unlocked'}
            profiles={profiles.map(({ id, profile }) => ({
              id,
              displayName: profile.displayName,
            }))}
            selectedProfileId={selectedProfileId}
            onSelectProfile={setSelectedProfileId}
            onCreateJob={isLocalData ? handleCreateJob : undefined}
            onSaveJob={isLocalData ? handleSaveJob : undefined}
            onArchiveJob={isLocalData ? handleArchiveJob : undefined}
            dataError={dataError}
          />
        );
    }
  })();

  return (
    <div className="h-full bg-canvas text-text">
      <WorkspaceLayout
        left={<VaultSidebar jobs={jobs} isLocalData={isLocalData} />}
        header={<WorkspaceHeader />}
        center={content}
        right={<ContextPanel job={selectedJob} isLocalData={isLocalData} />}
      />
      <CommandPalette />
    </div>
  );
}
