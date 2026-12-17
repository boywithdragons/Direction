import { useState, type FormEvent } from "react";
import type { JobInput } from "@direction/schemas";

export function NewJobForm({
  onCreate,
  onCancel,
}: {
  onCreate(job: JobInput): Promise<void>;
  onCancel(): void;
}) {
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [workMode, setWorkMode] = useState<
    NonNullable<JobInput["workMode"]>
  >("unknown");
  const [sourceUrl, setSourceUrl] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onCreate({
        title,
        company,
        ...(location.trim() ? { location: location.trim() } : {}),
        workMode,
        sourceUrl,
        ...(description.trim() ? { description: description.trim() } : {}),
      });
      onCancel();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "The job could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="mb-3 rounded-xl border border-accent/30 bg-surface/70 p-4"
    >
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-text">Add a job listing</h3>
        <p className="mt-1 text-xs text-muted">
          Saves only the details you enter to the local database. No job-board
          connector runs.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="block text-xs text-muted">
          Job title
          <input
            required
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.currentTarget.value)}
            className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
          />
        </label>
        <label className="block text-xs text-muted">
          Company
          <input
            required
            maxLength={200}
            value={company}
            onChange={(event) => setCompany(event.currentTarget.value)}
            className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
          />
        </label>
        <label className="block text-xs text-muted">
          Location
          <input
            maxLength={200}
            value={location}
            onChange={(event) => setLocation(event.currentTarget.value)}
            className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
          />
        </label>
        <label className="block text-xs text-muted">
          Work mode
          <select
            value={workMode}
            onChange={(event) =>
              setWorkMode(
                event.currentTarget.value as NonNullable<JobInput["workMode"]>,
              )
            }
            className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
          >
            <option value="unknown">Not specified</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="on_site">On-site</option>
          </select>
        </label>
        <label className="block text-xs text-muted md:col-span-2">
          Listing URL
          <input
            type="url"
            required
            maxLength={2048}
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.currentTarget.value)}
            placeholder="https://company.example/jobs/role"
            className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
          />
        </label>
        <label className="block text-xs text-muted md:col-span-2">
          Description
          <textarea
            maxLength={50000}
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
            className="mt-1 w-full resize-y rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text"
          />
        </label>
      </div>
      {error && (
        <p className="mt-3 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-border bg-canvas px-3 py-2 text-xs text-text hover:bg-hover"
        >
          Cancel
        </button>
        <button
          disabled={saving}
          className="rounded-md bg-accent px-3 py-2 text-xs font-medium text-black hover:brightness-110 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save listing"}
        </button>
      </div>
    </form>
  );
}
