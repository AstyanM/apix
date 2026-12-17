import { useRuntimeConfig } from "../../../app/providers/RuntimeConfigProvider";
import { Badge } from "../../../shared/components/Badge";
import type { ActiveConfig, UrgencyLevel, UserRole } from "../../../shared/types/api";

interface RuntimeConfigVisualizerProps {
  activeConfig: ActiveConfig;
}

const ROLE_ORDER: UserRole[] = ["intern", "employee", "expert", "manager", "director", "admin"];
const ROLE_LABELS: Record<UserRole, string> = {
  intern: "Intern",
  employee: "Employee",
  expert: "Expert",
  manager: "Manager",
  director: "Director",
  admin: "Administrator",
};
const URGENCY_LABELS: Record<UrgencyLevel, string> = {
  normal: "Normal",
  high: "Priority",
  critical: "Critical",
};

interface ParsedRoleUrgencyRule {
  allowedLevels: UrgencyLevel[];
  maxTargetHierarchyDelta: number | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readNumber(obj: Record<string, unknown> | null, key: string, fallback: number): number {
  const raw = obj?.[key];
  return typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
}

function formatWeightPercent(weight: number): string {
  return `${Math.round(weight * 100)}%`;
}

function parseRoleUrgencyRules(
  runtime: Record<string, unknown>,
): Record<UserRole, ParsedRoleUrgencyRule> {
  const urgency = asRecord(runtime.urgency);
  const roleRules = asRecord(urgency?.role_rules);
  const result = {} as Record<UserRole, ParsedRoleUrgencyRule>;

  for (const role of ROLE_ORDER) {
    const entry = asRecord(roleRules?.[role]);
    const rawLevels = entry?.allowed_levels;
    const allowedLevels = Array.isArray(rawLevels)
      ? rawLevels.filter(
          (lvl): lvl is UrgencyLevel => lvl === "normal" || lvl === "high" || lvl === "critical",
        )
      : [];
    const rawDelta = entry?.max_target_hierarchy_delta;
    result[role] = {
      allowedLevels,
      maxTargetHierarchyDelta:
        typeof rawDelta === "number" && Number.isFinite(rawDelta) ? rawDelta : null,
    };
  }
  return result;
}

/**
 * Synthèse lisible de la configuration active (100 % compatible CSP stricte).
 */
export function RuntimeConfigVisualizer({ activeConfig }: RuntimeConfigVisualizerProps) {
  const config = useRuntimeConfig();

  const focusCaps = config.focus_max_duration_days_by_role;
  const maxFocus = Math.max(...Object.values(focusCaps), 1);

  const urgencyLevels: UrgencyLevel[] =
    config.urgency_levels.length > 0 ? config.urgency_levels : ["normal", "high", "critical"];
  const roleRules = parseRoleUrgencyRules(activeConfig.runtime);

  const scoring = asRecord(activeConfig.runtime.scoring);
  const hybrid = asRecord(scoring?.hybrid_weights);
  const sources = asRecord(scoring?.source_weights);
  const vectorWeight = readNumber(hybrid, "vector", 0.65);
  const lexicalWeight = readNumber(hybrid, "lexical", 0.35);
  const initiativesWeight = readNumber(sources, "initiatives", 0.5);
  const skillsWeight = readNumber(sources, "skills", 0.35);
  const jobWeight = readNumber(sources, "job_description", 0.15);

  const compliance = asRecord(activeConfig.runtime.compliance);
  const exposeIndividualRankings = compliance?.expose_individual_rankings === true;

  return (
    <div className="stack">
      {/* Quick summary */}
      <div className="gov-tiles">
        <div className="gov-tile">
          <span className="gov-tile-label">Authentication</span>
          <span className="gov-tile-value">{config.auth_mode}</span>
        </div>
        <div className="gov-tile">
          <span className="gov-tile-label">Idea approval</span>
          <span className="gov-tile-value">
            <Badge tone={config.manager_validation_required ? "ok" : "neutral"}>
              {config.manager_validation_required ? "Manager approval" : "Direct"}
            </Badge>
          </span>
        </div>
        <div className="gov-tile">
          <span className="gov-tile-label">Nominative retention</span>
          <span className="gov-tile-value">{config.solicitation_nominative_ttl_days} days</span>
        </div>
        <div className="gov-tile">
          <span className="gov-tile-label">Focus cooldown</span>
          <span className="gov-tile-value">
            {config.focus_cooldown_days > 0 ? `${config.focus_cooldown_days} days` : "None"}
          </span>
        </div>
        <div className="gov-tile">
          <span className="gov-tile-label">Individual rankings</span>
          <span className="gov-tile-value">
            <Badge tone={exposeIndividualRankings ? "warn" : "ok"}>
              {exposeIndividualRankings ? "Enabled" : "Disabled"}
            </Badge>
          </span>
        </div>
      </div>

      {/* Collapsible governance details */}
      <details>
        <summary>Urgency permissions, Focus mode &amp; search weights</summary>
        <div className="stack mt-3">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Role</th>
                  {urgencyLevels.map((u) => (
                    <th key={u} className="text-center">
                      {URGENCY_LABELS[u]}
                    </th>
                  ))}
                  <th className="text-center">Max delta</th>
                  <th>Max Focus duration</th>
                </tr>
              </thead>
              <tbody>
                {ROLE_ORDER.map((role) => {
                  const rule = roleRules[role];
                  const days = focusCaps[role] ?? 0;
                  return (
                    <tr key={role}>
                      <td>{ROLE_LABELS[role]}</td>
                      {urgencyLevels.map((u) => {
                        const allowed = rule.allowedLevels.includes(u);
                        return (
                          <td key={u} className="text-center">
                            {allowed ? (
                              <span className="matrix-ok" aria-label="Allowed">
                                ✓
                              </span>
                            ) : (
                              <span className="matrix-deny" aria-label="Denied">
                                ✕
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="mono text-center">
                        {rule.maxTargetHierarchyDelta !== null
                          ? `+${rule.maxTargetHierarchyDelta}`
                          : "-"}
                      </td>
                      <td>
                        <div className="progress-inline-cell">
                          <progress className="apix-progress" value={days} max={maxFocus} />
                          <span className="mono">{days}d</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid-2">
            <div className="card-muted stack-xs">
              <strong>Hybrid search</strong>
              <div className="bar-row">
                <span className="bar-row-label">Semantic</span>
                <progress
                  className="apix-progress"
                  value={Math.round(vectorWeight * 100)}
                  max={100}
                />
                <span className="bar-value">{formatWeightPercent(vectorWeight)}</span>
              </div>
              <div className="bar-row">
                <span className="bar-row-label">Lexical</span>
                <progress
                  className="apix-progress apix-progress-amber"
                  value={Math.round(lexicalWeight * 100)}
                  max={100}
                />
                <span className="bar-value">{formatWeightPercent(lexicalWeight)}</span>
              </div>
            </div>

            <div className="card-muted stack-xs">
              <strong>Profile sources</strong>
              <div className="bar-row">
                <span className="bar-row-label">Projects</span>
                <progress
                  className="apix-progress"
                  value={Math.round(initiativesWeight * 100)}
                  max={100}
                />
                <span className="bar-value">{formatWeightPercent(initiativesWeight)}</span>
              </div>
              <div className="bar-row">
                <span className="bar-row-label">Skills</span>
                <progress
                  className="apix-progress apix-progress-amber"
                  value={Math.round(skillsWeight * 100)}
                  max={100}
                />
                <span className="bar-value">{formatWeightPercent(skillsWeight)}</span>
              </div>
              <div className="bar-row">
                <span className="bar-row-label">Job description</span>
                <progress
                  className="apix-progress apix-progress-slate"
                  value={Math.round(jobWeight * 100)}
                  max={100}
                />
                <span className="bar-value">{formatWeightPercent(jobWeight)}</span>
              </div>
            </div>
          </div>
        </div>
      </details>

      {/* Collapsible technical JSON export */}
      <details>
        <summary>Full technical parameters (JSON)</summary>
        <small className="mono muted">Fingerprint: {activeConfig.runtime_config_hash}</small>
        <pre className="code-block mt-2">
          {JSON.stringify({ runtime: activeConfig.runtime, build: activeConfig.build }, null, 2)}
        </pre>
      </details>
    </div>
  );
}
