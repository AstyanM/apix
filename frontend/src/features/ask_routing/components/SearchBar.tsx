import { useState } from "react";
import { ApixLogo } from "../../../shared/components/ApixLogo";
import { Icon } from "../../../shared/components/Icon";
import { urgencyLabel } from "../../../shared/services/formatters";
import type {
  Department,
  QuestionVisibility,
  SecurityGroup,
  UrgencyLevel,
} from "../../../shared/types/api";

interface SearchBarProps {
  appTitle: string;
  compact: boolean;
  query: string;
  onQueryChange: (val: string) => void;
  departmentId: string;
  onDepartmentChange: (val: string) => void;
  urgencyLevel: UrgencyLevel;
  onUrgencyChange: (val: UrgencyLevel) => void;
  urgencyLevels: UrgencyLevel[];
  urgencyEnabled: boolean;
  requireReasonForCritical: boolean;
  urgencyReason: string;
  onUrgencyReasonChange: (val: string) => void;
  isTemporary: boolean;
  onIsTemporaryChange: (val: boolean) => void;
  defaultTempDays: number;
  includeExpired: boolean;
  onIncludeExpiredChange: (val: boolean) => void;
  visibility: QuestionVisibility;
  onVisibilityChange: (val: QuestionVisibility) => void;
  restrictedAllowed: boolean;
  securityGroups: SecurityGroup[];
  allowedGroupIds: string[];
  onToggleAllowedGroupId: (gid: string) => void;
  isPrivateEphemeral: boolean;
  onIsPrivateEphemeralChange: (val: boolean) => void;
  departments: Department[];
  loading: boolean;
  onSubmit: (overrideQuery?: string) => void;
}

const SAMPLE_PROMPTS: { label: string; prompt: string }[] = [
  {
    label: "Security certificate",
    prompt: "How do I renew a security certificate (PKI / mTLS) on our servers?",
  },
  {
    label: "Data retention & GDPR",
    prompt: "What is the retention period for logs and personal data (GDPR / Works Council)?",
  },
  {
    label: "Docker deployment",
    prompt: "How do I deploy an application with Docker and Kubernetes?",
  },
  {
    label: "PostgreSQL search",
    prompt: "How can I optimize a PostgreSQL database to search across 500,000 documents?",
  },
];

/**
 * Barre de recherche aérée orientée humain :
 * - Espace généreux pour inviter à poser sa question
 * - Uniquement « Tous les services » + « Plus d'options » (qui regroupe priorité et confidentialité)
 * - 4 exemples concrets vérifiés retournant questions proches et collègues pertinents
 */
export function SearchBar({
  appTitle,
  compact,
  query,
  onQueryChange,
  departmentId,
  onDepartmentChange,
  urgencyLevel,
  onUrgencyChange,
  urgencyLevels,
  urgencyEnabled,
  requireReasonForCritical,
  urgencyReason,
  onUrgencyReasonChange,
  isTemporary,
  onIsTemporaryChange,
  defaultTempDays,
  includeExpired,
  onIncludeExpiredChange,
  visibility,
  onVisibilityChange,
  restrictedAllowed,
  securityGroups,
  allowedGroupIds,
  onToggleAllowedGroupId,
  isPrivateEphemeral,
  onIsPrivateEphemeralChange,
  departments,
  loading,
  onSubmit,
}: SearchBarProps) {
  const [showOptions, setShowOptions] = useState(false);

  const activeOptionsCount =
    (urgencyLevel !== "normal" ? 1 : 0) +
    (isTemporary ? 1 : 0) +
    (visibility === "restricted" ? 1 : 0) +
    (isPrivateEphemeral ? 1 : 0) +
    (!includeExpired ? 1 : 0);

  return (
    <section
      className={compact ? "ask-hero-compact stack" : "ask-hero-wrap honeycomb-bg"}
      aria-label="Search for colleagues and past questions"
    >
      {!compact ? (
        <div className="ask-hero-heading">
          <h1 className="ask-hero-title">
            <ApixLogo size={40} showWordmark={false} />
            <span>Who can help you today?</span>
          </h1>
          <p className="ask-hero-lead">
            Describe what you need: <strong>{appTitle}</strong> connects you with the right
            colleagues.
          </p>
        </div>
      ) : null}

      <form
        className="prompt-box"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <label htmlFor="ask-prompt-input" className="sr-only">
          Describe your question or need
        </label>
        <textarea
          id="ask-prompt-input"
          className={compact ? "prompt-textarea prompt-textarea-compact" : "prompt-textarea"}
          rows={compact ? 3 : 5}
          placeholder="e.g. Hi, I'm looking for someone who knows how to renew a PKI certificate, or knows our log retention policy…"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
        />

        {urgencyLevel === "critical" && requireReasonForCritical ? (
          <div className="mt-2 mb-0">
            <label className="field">
              <span>Why is this urgent? (required)</span>
              <input
                type="text"
                placeholder="e.g. Blocking a client delivery today"
                value={urgencyReason}
                onChange={(e) => onUrgencyReasonChange(e.target.value)}
              />
            </label>
          </div>
        ) : null}

        <div className="prompt-toolbar">
          <div className="prompt-chips">
            <select
              aria-label="Filter by department"
              className={`prompt-chip-select ${departmentId ? "prompt-chip-select-active" : ""}`.trim()}
              value={departmentId}
              onChange={(e) => onDepartmentChange(e.target.value)}
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="prompt-chip-toggle"
              aria-expanded={showOptions || visibility === "restricted" || urgencyLevel !== "normal"}
              aria-pressed={activeOptionsCount > 0}
              onClick={() => setShowOptions((v) => !v)}
            >
              <Icon name="filter" size={14} />
              <span>
                More options{activeOptionsCount > 0 ? ` (${activeOptionsCount})` : ""}
              </span>
            </button>
          </div>

          <button type="submit" className="btn-search-primary" disabled={loading}>
            <Icon name="search" size={16} />
            <span>{loading ? "Searching…" : "Search"}</span>
          </button>
        </div>

        {showOptions || visibility === "restricted" || urgencyLevel !== "normal" ? (
          <div className="prompt-advanced-panel">
            <div className="grid-2">
              {urgencyEnabled ? (
                <label className="field">
                  <span>Request priority</span>
                  <select
                    value={urgencyLevel}
                    onChange={(e) => onUrgencyChange(e.target.value as UrgencyLevel)}
                  >
                    {urgencyLevels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {urgencyLabel(lvl)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {restrictedAllowed ? (
                <label className="field">
                  <span>Who can view this question?</span>
                  <select
                    value={visibility}
                    onChange={(e) => onVisibilityChange(e.target.value as QuestionVisibility)}
                  >
                    <option value="public">Entire organization</option>
                    <option value="restricted" disabled={securityGroups.length === 0}>
                      Specific security groups only
                    </option>
                  </select>
                </label>
              ) : null}
            </div>

            {restrictedAllowed && visibility === "restricted" ? (
              <div className="stack-xs">
                <small>
                  <strong>Authorized groups (required):</strong>
                </small>
                <div className="row-md">
                  {securityGroups.map((g) => (
                    <label key={g.id} className="inline-check">
                      <input
                        type="checkbox"
                        checked={allowedGroupIds.includes(g.id)}
                        onChange={() => onToggleAllowedGroupId(g.id)}
                      />
                      <span>{g.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="row-md">
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={isTemporary}
                  onChange={(e) => onIsTemporaryChange(e.target.checked)}
                />
                <span>Temporary question (archived after {defaultTempDays} days)</span>
              </label>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={isPrivateEphemeral}
                  onChange={(e) => onIsPrivateEphemeralChange(e.target.checked)}
                />
                <span>Keep private (do not suggest to others)</span>
              </label>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={includeExpired}
                  onChange={(e) => onIncludeExpiredChange(e.target.checked)}
                />
                <span>Also show expired past questions</span>
              </label>
            </div>
          </div>
        ) : null}
      </form>

      <div
        className={`prompt-suggestions ${compact ? "prompt-suggestions-inline" : ""}`.trim()}
        aria-label="Sample questions"
      >
        <small className="muted">Try an example:</small>
        {SAMPLE_PROMPTS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            className="prompt-suggestion-pill"
            onClick={() => {
              onQueryChange(sample.prompt);
              onSubmit(sample.prompt);
            }}
          >
            {sample.label}
          </button>
        ))}
      </div>
    </section>
  );
}
