import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ApiClientError,
  archiveJob,
  checkLocalApi,
  createApplication,
  createJob,
  createProfile,
  getProfile,
  getVaultStatus,
  hasLocalApiToken,
  listApplications,
  listJobs,
  listProfiles,
  lockVault,
  pairLocalApi,
  revokeLocalApiSession,
  restoreJob,
  setupVault,
  unlockVault,
  updateApplicationStatus,
  type LocalApplication,
  type LocalJob,
  type Profile,
  type ProfileIndex,
} from "./client";
import type { ApplicationStatus } from "@direction/schemas";

export type LocalConnectionPhase =
  | "checking"
  | "offline"
  | "unpaired"
  | "vault-setup"
  | "locked"
  | "unlocked";

interface LocalApiContextValue {
  readonly phase: LocalConnectionPhase;
  readonly isPaired: boolean;
  readonly message: string | null;
  refreshConnection(): Promise<void>;
  pair(code: string): Promise<void>;
  setup(passphrase: string): Promise<void>;
  unlock(passphrase: string): Promise<void>;
  lock(): Promise<void>;
  unpair(): Promise<void>;
  getProfiles(): Promise<ProfileIndex[]>;
  getProfile(profileId: string): Promise<Profile>;
  saveProfile(profile: Profile): Promise<string>;
  getJobs(search?: string): Promise<LocalJob[]>;
  getArchivedJobs(): Promise<LocalJob[]>;
  saveJob(job: Parameters<typeof createJob>[0]): Promise<string>;
  archiveJob(jobId: string): Promise<void>;
  restoreJob(jobId: string): Promise<void>;
  getApplications(): Promise<LocalApplication[]>;
  saveApplication(profileId: string, jobId: string): Promise<string>;
  setApplicationStatus(
    applicationId: string,
    status: ApplicationStatus,
  ): Promise<ApplicationStatus>;
}

const LocalApiContext = createContext<LocalApiContextValue | null>(null);

function isAuthenticationError(error: unknown): boolean {
  return error instanceof ApiClientError && error.code === "unauthorized";
}

export function LocalApiProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<LocalConnectionPhase>("checking");
  const [isPaired, setIsPaired] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refreshConnection = useCallback(async () => {
    setPhase("checking");
    setMessage(null);
    try {
      const paired = hasLocalApiToken();
      setIsPaired(paired);
      await checkLocalApi();
      if (!paired) {
        setPhase("unpaired");
        return;
      }
      const status = await getVaultStatus();
      setPhase(
        !status.configured
          ? "vault-setup"
          : status.unlocked
            ? "unlocked"
            : "locked",
      );
    } catch (error) {
      if (isAuthenticationError(error)) {
        setIsPaired(false);
        setPhase("unpaired");
        setMessage("The local API session expired. Pair this browser again.");
      } else {
        setPhase("offline");
        setMessage(
          error instanceof Error
            ? error.message
            : "The local DIRECTION API could not be reached.",
        );
      }
    }
  }, []);

  useEffect(() => {
    void refreshConnection();
  }, [refreshConnection]);

  const pair = useCallback(
    async (code: string) => {
      await pairLocalApi(code);
      setIsPaired(true);
      await refreshConnection();
    },
    [refreshConnection],
  );

  const setup = useCallback(
    async (passphrase: string) => {
      await setupVault(passphrase);
      await refreshConnection();
    },
    [refreshConnection],
  );

  const unlock = useCallback(
    async (passphrase: string) => {
      await unlockVault(passphrase);
      await refreshConnection();
    },
    [refreshConnection],
  );

  const lock = useCallback(async () => {
    await lockVault();
    await refreshConnection();
  }, [refreshConnection]);

  const unpair = useCallback(async () => {
    await revokeLocalApiSession();
    setIsPaired(false);
    setPhase("unpaired");
    setMessage(null);
  }, []);

  const value = useMemo<LocalApiContextValue>(
    () => ({
      phase,
      isPaired,
      message,
      refreshConnection,
      pair,
      setup,
      unlock,
      lock,
      unpair,
      getProfiles: listProfiles,
      getProfile,
      saveProfile: createProfile,
      getJobs: listJobs,
      getArchivedJobs: () => listJobs("", true),
      saveJob: createJob,
      archiveJob,
      restoreJob,
      getApplications: listApplications,
      saveApplication: createApplication,
      setApplicationStatus: updateApplicationStatus,
    }),
    [
      phase,
      isPaired,
      message,
      refreshConnection,
      pair,
      setup,
      unlock,
      lock,
      unpair,
    ],
  );

  return (
    <LocalApiContext.Provider value={value}>{children}</LocalApiContext.Provider>
  );
}

export function useLocalApi(): LocalApiContextValue {
  const context = useContext(LocalApiContext);
  if (!context) {
    throw new Error("useLocalApi must be used inside LocalApiProvider");
  }
  return context;
}
