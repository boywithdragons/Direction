import { useEffect, useState, type FormEvent } from "react";
import { StatusPill } from "../components/common/StatusPill";
import { useLocalApi } from "../api/LocalApiProvider";
import type { LocalJob, Profile } from "../api/client";

const workModeOptions = [
  ["remote", "Remote"],
  ["hybrid", "Hybrid"],
  ["on_site", "On-site"],
  ["unknown", "Not specified"],
] as const;

function messageFrom(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "The request could not be completed.";
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function SettingsPage() {
  const api = useLocalApi();
  const [pairingCode, setPairingCode] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");
  const [preferredTitles, setPreferredTitles] = useState("");
  const [preferredLocations, setPreferredLocations] = useState("");
  const [workModes, setWorkModes] = useState<Profile["workModes"]>(["remote"]);
  const [profiles, setProfiles] = useState<
    Array<{ id: string; profile: Profile }>
  >([]);
  const [archivedJobs, setArchivedJobs] = useState<LocalJob[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (api.phase !== "unlocked") {
      setProfiles([]);
      setArchivedJobs([]);
      return () => {
        active = false;
      };
    }

    void Promise.all([api.getProfiles(), api.getArchivedJobs()])
      .then(async ([profileIndexes, savedArchivedJobs]) => ({
        profiles: await Promise.all(
          profileIndexes.map(async ({ id }) => ({
            id,
            profile: await api.getProfile(id),
          })),
        ),
        archivedJobs: savedArchivedJobs,
      }))
      .then(({ profiles: loadedProfiles, archivedJobs: savedArchivedJobs }) => {
        if (active) {
          setProfiles(loadedProfiles);
          setArchivedJobs(savedArchivedJobs);
        }
      })
      .catch((error: unknown) => {
        if (active) setFeedback(messageFrom(error));
      });

    return () => {
      active = false;
    };
  }, [api.phase, api.getProfiles, api.getProfile, api.getArchivedJobs]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setFeedback(null);
    try {
      await action();
    } catch (error) {
      setFeedback(messageFrom(error));
    } finally {
      setBusy(false);
    }
  };

  const submitPairing = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(async () => {
      await api.pair(pairingCode);
      setPairingCode("");
      setFeedback("This browser is paired with the local API.");
    });
  };

  const submitVault = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (passphrase !== confirmation) {
      setFeedback("The passphrases do not match.");
      return;
    }
    void run(async () => {
      await api.setup(passphrase);
      setPassphrase("");
      setConfirmation("");
      setFeedback("Local vault configured and unlocked for this API session.");
    });
  };

  const submitUnlock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(async () => {
      await api.unlock(passphrase);
      setPassphrase("");
      setFeedback("Local vault unlocked.");
    });
  };

  const submitProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(async () => {
      const profile: Profile = {
        displayName,
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(location.trim() ? { location: location.trim() } : {}),
        preferredTitles: splitList(preferredTitles),
        preferredLocations: splitList(preferredLocations),
        workModes,
      };
      await api.saveProfile(profile);
      await api.refreshConnection();
      setDisplayName("");
      setEmail("");
      setLocation("");
      setPreferredTitles("");
      setPreferredLocations("");
      setFeedback("Profile encrypted and saved to the local vault.");
    });
  };

  const toggleWorkMode = (mode: Profile["workModes"][number]) => {
    setWorkModes((current) =>
      current.includes(mode)
        ? current.filter((entry) => entry !== mode)
        : [...current, mode],
    );
  };

  return (
    <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
      <div className="mb-4 flex items-center gap-2">
        <h2 className="text-xl font-semibold text-text">Settings</h2>
        <StatusPill
          tone={
            api.phase === "unlocked"
              ? "positive"
              : api.phase === "offline"
                ? "danger"
                : "neutral"
          }
        >
          {api.phase.replaceAll("-", " ")}
        </StatusPill>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface/40 p-4">
          <h3 className="text-sm font-semibold text-text">Local data vault</h3>
          <p className="mt-1 text-xs leading-5 text-muted">
            DIRECTION connects only to a loopback API. Private profile fields
            are encrypted with AES-256-GCM using a key derived from your
            passphrase. The passphrase is not stored; the key remains in API
            process memory until you lock the vault or stop the API.
          </p>

          {api.phase === "checking" && (
            <p className="mt-4 text-sm text-muted" role="status">
              Checking the local API…
            </p>
          )}

          {api.phase === "offline" && (
            <div className="mt-4 rounded-lg border border-warning/30 bg-warning/5 p-3">
              <p className="text-sm font-medium text-text">
                Local API is not available
              </p>
              <p className="mt-1 text-xs leading-5 text-muted">
                Start it in a second terminal with{" "}
                <code className="text-text">
                  pnpm --filter @direction/api dev
                </code>
                . The one-time pairing code appears in that terminal.
              </p>
              {api.message && (
                <p className="mt-2 text-xs text-warning">{api.message}</p>
              )}
              <button
                onClick={() => void api.refreshConnection()}
                className="mt-3 rounded-md border border-border bg-surface px-3 py-2 text-xs text-text hover:bg-hover"
              >
                Retry connection
              </button>
            </div>
          )}

          {api.phase === "unpaired" && (
            <form onSubmit={submitPairing} className="mt-4 space-y-3">
              <p className="text-xs leading-5 text-muted">
                Pair this browser with the code printed by the local API. The
                code can be used once and expires after 10 minutes.
              </p>
              <label className="block text-xs text-muted">
                One-time pairing code
                <input
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={8}
                  pattern="[0-9]{8}"
                  required
                  value={pairingCode}
                  onChange={(event) =>
                    setPairingCode(event.currentTarget.value.replace(/\D/g, ""))
                  }
                  className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm tracking-[0.3em] text-text"
                  aria-label="Eight digit local API pairing code"
                />
              </label>
              <button
                disabled={busy}
                className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-black hover:brightness-110 disabled:opacity-50"
              >
                {busy ? "Pairing…" : "Pair browser"}
              </button>
            </form>
          )}

          {api.phase === "vault-setup" && (
            <form onSubmit={submitVault} className="mt-4 space-y-3">
              <p className="text-xs leading-5 text-muted">
                Choose a strong passphrase you can keep safe. There is no
                recovery service; losing it means encrypted profile data cannot
                be unlocked.
              </p>
              <label className="block text-xs text-muted">
                New vault passphrase
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={1024}
                  required
                  value={passphrase}
                  onChange={(event) => setPassphrase(event.currentTarget.value)}
                  className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
                />
              </label>
              <label className="block text-xs text-muted">
                Confirm passphrase
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={1024}
                  required
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.currentTarget.value)}
                  className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
                />
              </label>
              <button
                disabled={busy}
                className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-black hover:brightness-110 disabled:opacity-50"
              >
                {busy ? "Creating vault…" : "Create local vault"}
              </button>
            </form>
          )}

          {api.phase === "locked" && (
            <form onSubmit={submitUnlock} className="mt-4 space-y-3">
              <label className="block text-xs text-muted">
                Vault passphrase
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={passphrase}
                  onChange={(event) => setPassphrase(event.currentTarget.value)}
                  className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
                />
              </label>
              <button
                disabled={busy}
                className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-black hover:brightness-110 disabled:opacity-50"
              >
                {busy ? "Unlocking…" : "Unlock vault"}
              </button>
            </form>
          )}

          {api.phase === "unlocked" && (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-positive/20 bg-positive/5 p-3">
                <p className="text-xs text-positive">
                  Vault unlocked for this API process.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => void api.refreshConnection()}
                    className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-text hover:bg-hover"
                  >
                    Refresh
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await api.lock();
                        setFeedback("The local vault is locked.");
                      })
                    }
                    className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-text hover:bg-hover disabled:opacity-50"
                  >
                    Lock vault
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await api.unpair();
                        setFeedback("This browser has been unpaired.");
                      })
                    }
                    className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-text hover:bg-hover"
                  >
                    Unpair browser
                  </button>
                </div>
              </div>

              <form onSubmit={submitProfile} className="space-y-3">
                <h4 className="text-sm font-medium text-text">
                  Create a local career profile
                </h4>
                <p className="text-xs text-muted">
                  Preferences are user-provided; DIRECTION does not treat them
                  as verified skills or qualifications.
                </p>
                <label className="block text-xs text-muted">
                  Display name
                  <input
                    required
                    maxLength={120}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.currentTarget.value)}
                    className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
                  />
                </label>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="block text-xs text-muted">
                    Email (optional)
                    <input
                      type="email"
                      maxLength={254}
                      value={email}
                      onChange={(event) => setEmail(event.currentTarget.value)}
                      className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
                    />
                  </label>
                  <label className="block text-xs text-muted">
                    Location (optional)
                    <input
                      maxLength={160}
                      value={location}
                      onChange={(event) => setLocation(event.currentTarget.value)}
                      className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
                    />
                  </label>
                </div>
                <label className="block text-xs text-muted">
                  Preferred job titles (comma-separated)
                  <input
                    value={preferredTitles}
                    onChange={(event) =>
                      setPreferredTitles(event.currentTarget.value)
                    }
                    className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
                  />
                </label>
                <label className="block text-xs text-muted">
                  Preferred locations (comma-separated)
                  <input
                    value={preferredLocations}
                    onChange={(event) =>
                      setPreferredLocations(event.currentTarget.value)
                    }
                    className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
                  />
                </label>
                <fieldset>
                  <legend className="text-xs text-muted">
                    Preferred work modes
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-3">
                    {workModeOptions.map(([value, label]) => (
                      <label
                        key={value}
                        className="flex items-center gap-2 text-xs text-text"
                      >
                        <input
                          type="checkbox"
                          checked={workModes.includes(value)}
                          onChange={() => toggleWorkMode(value)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <button
                  disabled={busy}
                  className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-black hover:brightness-110 disabled:opacity-50"
                >
                  {busy ? "Saving profile…" : "Save encrypted profile"}
                </button>
              </form>

              <div className="border-t border-border pt-3">
                <h4 className="text-sm font-medium text-text">
                  Stored profiles ({profiles.length})
                </h4>
                {profiles.length === 0 ? (
                  <p className="mt-2 text-xs text-muted">
                    No profile has been saved in this local vault.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {profiles.map(({ id, profile }) => (
                      <li
                        key={id}
                        className="rounded-lg border border-border bg-canvas/40 p-3"
                      >
                        <p className="text-sm text-text">{profile.displayName}</p>
                        <p className="mt-1 text-xs text-muted">
                          {profile.email ?? "No email"} · {profile.location ?? "No location"}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border-t border-border pt-3">
                <h4 className="text-sm font-medium text-text">
                  Archived listings ({archivedJobs.length})
                </h4>
                {archivedJobs.length === 0 ? (
                  <p className="mt-2 text-xs text-muted">
                    No job listings have been archived.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {archivedJobs.map((job) => (
                      <li
                        key={job.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border bg-canvas/40 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm text-text">{job.title}</p>
                          <p className="truncate text-xs text-muted">{job.company}</p>
                        </div>
                        <button
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await api.restoreJob(job.id);
                              setArchivedJobs(await api.getArchivedJobs());
                              setFeedback("Listing restored to the active job list.");
                            })
                          }
                          className="shrink-0 rounded-md border border-border bg-surface px-3 py-2 text-xs text-text hover:bg-hover disabled:opacity-50"
                        >
                          Restore
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {feedback && (
            <p className="mt-3 text-xs text-warning" role="status">
              {feedback}
            </p>
          )}
        </section>

        <section className="rounded-xl border border-border bg-surface/40 p-4">
          <h3 className="text-sm font-semibold text-text">
            Integrations & automation
          </h3>
          <div className="mt-3 space-y-2 text-sm">
            {[
              [
                "Job sources",
                "MANUAL ENTRY",
                "The local API can store jobs you enter. No external job board connector is enabled.",
              ],
              [
                "Google OAuth / Sheets / Gmail",
                "PLANNED",
                "No OAuth client or synchronization code is active.",
              ],
              [
                "Telegram Bot",
                "PLANNED",
                "No notification integration is active.",
              ],
              [
                "Local or hosted AI",
                "PLANNED",
                "No AI provider receives profile or job data.",
              ],
              [
                "Browser extension and agent",
                "PLANNED",
                "No form filling or application submission is active.",
              ],
            ].map(([name, status, note]) => (
              <div
                key={name}
                className="rounded-lg border border-border bg-canvas/30 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-text">{name}</span>
                  <StatusPill tone={status === "PLANNED" ? "neutral" : "accent"}>
                    {status}
                  </StatusPill>
                </div>
                <p className="mt-1 text-xs text-muted">{note}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg border border-danger/20 bg-danger/5 p-3 text-xs text-muted">
            <span className="font-medium text-danger">Approval boundary:</span>{" "}
            application status transitions cannot mark an application approved
            or submitted. No communication or application is sent by this build.
          </div>
        </section>
      </div>
    </div>
  );
}
