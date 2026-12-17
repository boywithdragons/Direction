import type { LocalApplication, LocalJob } from "../../api/client";
import type { JobRecord } from "../../types";

function mapStatus(status?: LocalApplication["status"]): JobRecord["status"] {
  switch (status) {
    case "SAVED":
      return "saved";
    case "PREPARING":
      return "prepared";
    case "NEEDS_INFORMATION":
      return "needs_info";
    case "READY_FOR_REVIEW":
      return "ready_for_review";
    case "REJECTED_BY_USER":
    case "CANCELLED":
      return "rejected";
    case "SUBMITTED":
    case "CONFIRMED":
      return "submitted";
    default:
      return "discovered";
  }
}

function mapWorkMode(mode: LocalJob["workMode"]): JobRecord["workMode"] {
  switch (mode) {
    case "remote":
      return "Remote";
    case "hybrid":
      return "Hybrid";
    case "on_site":
      return "On-site";
    default:
      return "Not specified";
  }
}

export function toLocalJobRecord(
  job: LocalJob,
  application?: LocalApplication,
): JobRecord {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location ?? "Not specified",
    workMode: mapWorkMode(job.workMode),
    employmentType: job.employmentType ?? "Not specified",
    ...(job.salaryMin !== null || job.salaryMax !== null
      ? {
          salary: `${job.salaryMin ?? "—"} – ${job.salaryMax ?? "—"} ${job.salaryCurrency ?? ""}`.trim(),
        }
      : {}),
    ...(job.postedAt ? { postedAt: job.postedAt } : {}),
    postedLabel: job.postedAt
      ? `Posted ${new Date(job.postedAt).toLocaleDateString()}`
      : "Posting date unknown",
    source: "User-entered",
    ...(job.sourceUrl ? { sourceUrl: job.sourceUrl } : {}),
    ...(job.verifiedEmployerUrl
      ? { verifiedEmployerUrl: job.verifiedEmployerUrl }
      : {}),
    status: mapStatus(application?.status),
    description: job.description ?? "No description was saved.",
    requirements: [],
    responsibilities: [],
    skills: [],
    communication: {
      required: false,
      evidence: "Communication requirements have not been analyzed.",
    },
    evidence: {
      matched: [],
      missingMandatory: [],
      missingPreferred: [],
    },
    confidence: "Low",
  };
}
