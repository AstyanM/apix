import { useMemo } from "react";
import { ComboboxMulti } from "../../../shared/components/ComboboxMulti";
import { visibilityLabel } from "../../../shared/services/formatters";
import type {
  Department,
  SecurityGroup,
  Skill,
  UserDirectoryItem,
  VisibilityLevel,
} from "../../../shared/types/api";

interface InitiativeFormProps {
  allowedVisibilities: VisibilityLevel[];
  managerValidationRequired: boolean;
  isManagerOrAdmin: boolean;
  userGroupIds: string[];
  departments: Department[];
  groups: SecurityGroup[];
  skills: Skill[];
  directory: UserDirectoryItem[];
  title: string;
  onTitleChange: (v: string) => void;
  publicSummary: string;
  onPublicSummaryChange: (v: string) => void;
  fullDescription: string;
  onFullDescriptionChange: (v: string) => void;
  visibility: VisibilityLevel;
  onVisibilityChange: (v: VisibilityLevel) => void;
  selectedGroupIds: string[];
  onSelectedGroupIdsChange: (ids: string[]) => void;
  initialStatus: "idea" | "scoping" | "in_progress" | "deployed";
  onInitialStatusChange: (s: "idea" | "scoping" | "in_progress" | "deployed") => void;
  departmentId: string;
  onDepartmentIdChange: (v: string) => void;
  selectedSkillIds: string[];
  onSelectedSkillIdsChange: (ids: string[]) => void;
  selectedMemberIds: string[];
  onSelectedMemberIdsChange: (ids: string[]) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

function toggleId(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function InitiativeForm({
  allowedVisibilities,
  managerValidationRequired,
  isManagerOrAdmin,
  userGroupIds,
  departments,
  groups,
  skills,
  directory,
  title,
  onTitleChange,
  publicSummary,
  onPublicSummaryChange,
  fullDescription,
  onFullDescriptionChange,
  visibility,
  onVisibilityChange,
  selectedGroupIds,
  onSelectedGroupIdsChange,
  initialStatus,
  onInitialStatusChange,
  departmentId,
  onDepartmentIdChange,
  selectedSkillIds,
  onSelectedSkillIdsChange,
  selectedMemberIds,
  onSelectedMemberIdsChange,
  onSubmit,
  onCancel,
}: InitiativeFormProps) {
  const skillOptions = useMemo(
    () =>
      skills.map((sk) => ({
        id: sk.id,
        label: sk.name,
        meta: sk.category,
        keywords: sk.synonyms.join(" "),
      })),
    [skills],
  );

  const memberOptions = useMemo(
    () =>
      directory.map((u) => ({
        id: u.id,
        label: u.full_name,
        meta: u.department_name,
        keywords: `${u.email} ${u.job_title ?? ""}`,
      })),
    [directory],
  );

  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="stack-xs">
        <h2>Submit an idea or project</h2>
        <small className="muted">
          Your proposal is timestamped upon submission.{" "}
          {managerValidationRequired && !isManagerOrAdmin
            ? "It will be routed to your manager for approval."
            : "It will be visible immediately."}
        </small>
      </div>

      {/* Block 1: Essentials */}
      <div className="form-section">
        <span className="form-section-title">1. Essentials</span>
        <label className="field">
          <span>Title *</span>
          <input
            type="text"
            required
            minLength={4}
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="e.g. Offline CycloneDX SBOM generator for Docker images"
          />
        </label>

        <label className="field">
          <span>Neutral public summary * (publicly indexed unless Restricted)</span>
          <textarea
            required
            minLength={10}
            value={publicSummary}
            onChange={(e) => onPublicSummaryChange(e.target.value)}
            placeholder="Describe the goal in a few sentences without classified details if using Summary only mode."
          />
        </label>

        <label className="field">
          <span>
            Detailed description (optional, hidden from non-members when access is limited)
          </span>
          <textarea
            rows={4}
            value={fullDescription}
            onChange={(e) => onFullDescriptionChange(e.target.value)}
            placeholder="Technical details, context, constraints…"
          />
        </label>
      </div>

      {/* Block 2: Confidentiality */}
      <div className="form-section">
        <span className="form-section-title">2. Visibility &amp; team</span>
        <div className="grid-2">
          <label className="field">
            <span>Visibility</span>
            <select
              value={visibility}
              onChange={(e) => onVisibilityChange(e.target.value as VisibilityLevel)}
            >
              {allowedVisibilities.map((v) => (
                <option key={v} value={v}>
                  {visibilityLabel(v)}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Owner department</span>
            <select value={departmentId} onChange={(e) => onDepartmentIdChange(e.target.value)}>
              <option value="">My department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Initial status</span>
            <select
              value={initialStatus}
              onChange={(e) =>
                onInitialStatusChange(
                  e.target.value as "idea" | "scoping" | "in_progress" | "deployed",
                )
              }
            >
              <option value="idea">Idea</option>
              {isManagerOrAdmin ? (
                <>
                  <option value="scoping">Scoping</option>
                  <option value="in_progress">In progress</option>
                  <option value="deployed">Deployed</option>
                </>
              ) : null}
            </select>
          </label>
        </div>

        {visibility !== "public" ? (
          <fieldset>
            <legend>Authorized security groups * (required)</legend>
            <div className="row-md mt-1">
              {groups.map((g) => {
                const memberOf = userGroupIds.includes(g.id);
                return (
                  <label key={g.id} className="inline-check">
                    <input
                      type="checkbox"
                      checked={selectedGroupIds.includes(g.id)}
                      onChange={() => onSelectedGroupIdsChange(toggleId(selectedGroupIds, g.id))}
                    />
                    <span>
                      <span className="mono">{g.code}</span>: {g.name}
                      {memberOf ? " (cleared)" : ""}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ) : null}
      </div>

      {/* Block 3: Team & skills */}
      <div className="form-section">
        <span className="form-section-title">3. Team &amp; skills</span>
        <ComboboxMulti
          label="Related skills"
          placeholder="Search a skill or acronym (e.g. PKI, SBOM, DO-178C)…"
          options={skillOptions}
          selectedIds={selectedSkillIds}
          onChange={onSelectedSkillIdsChange}
          emptyText="No matching skills."
        />
        <ComboboxMulti
          label="Involved colleagues"
          placeholder="Search by name, department, or role…"
          options={memberOptions}
          selectedIds={selectedMemberIds}
          onChange={onSelectedMemberIdsChange}
          emptyText="No matching colleagues."
        />
      </div>

      <div className="row">
        <button type="submit" className="primary">
          Save initiative
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
