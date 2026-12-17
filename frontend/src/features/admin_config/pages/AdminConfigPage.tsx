import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../../app/providers/AuthProvider";
import { useRuntimeConfig } from "../../../app/providers/RuntimeConfigProvider";
import { Alert } from "../../../shared/components/Alert";
import { Badge } from "../../../shared/components/Badge";
import { ConfirmDialog } from "../../../shared/components/ConfirmDialog";
import { Icon } from "../../../shared/components/Icon";
import { SkeletonList } from "../../../shared/components/Skeleton";
import { useToast } from "../../../shared/components/ToastProvider";
import { HiveFlowGraph } from "../components/HiveFlowGraph";
import { RuntimeConfigVisualizer } from "../components/RuntimeConfigVisualizer";
import { useAdminConfig } from "../hooks/useAdminConfig";

type FlowSortKey = "period_week" | "source_department_name" | "solicitation_count" | "resolved_count";

export function AdminConfigPage() {
  const { user } = useAuth();
  const config = useRuntimeConfig();
  const vm = useAdminConfig();
  const { push } = useToast();

  const [purgeDialogOpen, setPurgeDialogOpen] = useState(false);
  const [sortKey, setSortKey] = useState<FlowSortKey>("solicitation_count");
  const [sortDesc, setSortDesc] = useState(true);

  useEffect(() => {
    if (vm.notice) {
      push(vm.notice, "ok");
    }
  }, [vm.notice, push]);

  const sortedFlows = useMemo(() => {
    const raw = vm.diagnostics?.recent_department_flows ?? [];
    return [...raw].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv), "en");
      return sortDesc ? -cmp : cmp;
    });
  }, [vm.diagnostics?.recent_department_flows, sortKey, sortDesc]);

  const maxFlowCount = useMemo(
    () => Math.max(1, ...sortedFlows.map((f) => f.solicitation_count)),
    [sortedFlows],
  );

  const toggleSort = (key: FlowSortKey) => {
    if (sortKey === key) setSortDesc((v) => !v);
    else {
      setSortKey(key);
      setSortDesc(key === "solicitation_count" || key === "resolved_count");
    }
  };

  if (vm.loading) return <SkeletonList count={4} label="Loading data…" />;

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Administration &amp; Compliance</h1>
          <p className="page-subtitle">
            Monitor anonymized cross-department exchanges, check platform health, and manage GDPR
            compliance.
          </p>
        </div>
        <button type="button" onClick={() => void vm.reload()}>
          Refresh
        </button>
      </header>

      {vm.error ? <Alert tone="error">{vm.error}</Alert> : null}

      {vm.diagnostics ? (
        <>
          {/* Simplified platform status */}
          <section className="grid-4" aria-label="Platform status">
            <div className="card-kpi">
              <span className="card-kpi-label">Database</span>
              <div className="mt-1">
                <Badge tone={vm.diagnostics.db_status === "ok" ? "ok" : "danger"}>
                  {vm.diagnostics.db_status === "ok" ? "Operational" : vm.diagnostics.db_status}
                </Badge>
              </div>
            </div>
            <div className="card-kpi">
              <span className="card-kpi-label">Local search engine</span>
              <div className="mt-1">
                {vm.diagnostics.embeddings && vm.diagnostics.pgvector_enabled ? (
                  <Badge tone="ok">Active (offline)</Badge>
                ) : (
                  <Badge tone="danger">Unavailable</Badge>
                )}
              </div>
            </div>
            <div className="card-kpi">
              <span className="card-kpi-label">Works Council safeguard</span>
              <div className="mt-1">
                <Badge tone={vm.diagnostics.individual_rankings_exposed ? "warn" : "info"}>
                  {vm.diagnostics.individual_rankings_exposed
                    ? "Rankings enabled"
                    : "No individual rankings"}
                </Badge>
              </div>
            </div>
            <div className="card-kpi">
              <span className="card-kpi-label">Nominative purge</span>
              <div className="mt-1">
                <Badge tone={vm.diagnostics.solicitations_pending_purge > 0 ? "warn" : "ok"}>
                  {vm.diagnostics.solicitations_pending_purge === 0
                    ? "Up to date"
                    : `${vm.diagnostics.solicitations_pending_purge} pending`}
                </Badge>
              </div>
            </div>
          </section>

          {/* The Exchange Hive */}
          <section className="card stack">
            <div className="stack-xs">
              <h2>The Exchange Hive</h2>
              <small className="muted">
                Anonymized view of cross-department collaboration (no personal names are displayed).
              </small>
            </div>
            {vm.diagnostics.recent_department_flows.length === 0 ? (
              <p className="muted mb-0">
                No aggregated exchanges yet. Run the statistics refresh below.
              </p>
            ) : (
              <HiveFlowGraph
                flows={vm.diagnostics.recent_department_flows}
                departmentNames={vm.departments.map((d) => d.name)}
              />
            )}
            {sortedFlows.length > 0 ? (
              <details>
                <summary>View detailed table ({sortedFlows.length} rows)</summary>
                <div className="table-wrap mt-2">
                  <table>
                    <thead>
                      <tr>
                        <th>
                          <button
                            type="button"
                            className="th-sort-btn"
                            onClick={() => toggleSort("period_week")}
                          >
                            Week {sortKey === "period_week" ? (sortDesc ? "↓" : "↑") : ""}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className="th-sort-btn"
                            onClick={() => toggleSort("source_department_name")}
                          >
                            Requesting dept{" "}
                            {sortKey === "source_department_name" ? (sortDesc ? "↓" : "↑") : ""}
                          </button>
                        </th>
                        <th>Helping dept</th>
                        <th>Topic</th>
                        <th>
                          <button
                            type="button"
                            className="th-sort-btn"
                            onClick={() => toggleSort("solicitation_count")}
                          >
                            Exchanges {sortKey === "solicitation_count" ? (sortDesc ? "↓" : "↑") : ""}
                          </button>
                        </th>
                        <th>
                          <button
                            type="button"
                            className="th-sort-btn"
                            onClick={() => toggleSort("resolved_count")}
                          >
                            Resolved {sortKey === "resolved_count" ? (sortDesc ? "↓" : "↑") : ""}
                          </button>
                        </th>
                        <th>Rerouted</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedFlows.map((f, idx) => (
                        <tr key={`${f.period_week}-${f.source_department_name}-${idx}`}>
                          <td className="mono">{f.period_week}</td>
                          <td>{f.source_department_name}</td>
                          <td>{f.target_department_name}</td>
                          <td>{f.skill_name ?? "-"}</td>
                          <td>
                            <div className="progress-inline-cell">
                              <progress
                                className="apix-progress"
                                value={f.solicitation_count}
                                max={maxFlowCount}
                              />
                              <span className="mono">{f.solicitation_count}</span>
                            </div>
                          </td>
                          <td className="mono">{f.resolved_count}</td>
                          <td className="mono">{f.rerouted_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ) : null}
          </section>

          {/* GDPR compliance & maintenance */}
          <section className="card stack-sm">
            <h2>GDPR Compliance &amp; Maintenance</h2>
            <div className="row-between">
              <div className="row-md">
                <span>
                  To anonymize (&gt; {config.solicitation_nominative_ttl_days} days):{" "}
                  <Badge
                    tone={vm.diagnostics.solicitations_pending_purge > 0 ? "warn" : "ok"}
                  >
                    {vm.diagnostics.solicitations_pending_purge}
                  </Badge>
                </span>
                <span>
                  Already anonymized:{" "}
                  <Badge tone="info">{vm.diagnostics.solicitations_anonymized}</Badge>
                </span>
              </div>
              {user?.is_admin ? (
                <div className="row">
                  <button
                    type="button"
                    className="danger btn-sm"
                    disabled={vm.busy}
                    onClick={() => setPurgeDialogOpen(true)}
                  >
                    <Icon name="shield" size={14} />
                    <span>Run GDPR purge</span>
                  </button>
                  <button
                    type="button"
                    className="btn-sm"
                    disabled={vm.busy}
                    onClick={() => void vm.triggerMaintenance()}
                  >
                    Refresh statistics
                  </button>
                </div>
              ) : (
                <small className="muted">Restricted to administrators.</small>
              )}
            </div>
          </section>
        </>
      ) : null}

      {/* Rules & technical parameters */}
      {vm.activeConfig ? (
        <section className="card stack">
          <h2>Active organization rules</h2>
          <RuntimeConfigVisualizer activeConfig={vm.activeConfig} />
          {vm.diagnostics ? (
            <details>
              <summary>
                Internal connectors ({vm.diagnostics.inbound_connectors.length})
              </summary>
              <div className="table-wrap mt-2">
                <table>
                  <thead>
                    <tr>
                      <th>Connector</th>
                      <th>Enabled</th>
                      <th>Schedule</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vm.diagnostics.inbound_connectors.map((c) => (
                      <tr key={c.name}>
                        <td className="mono">{c.name}</td>
                        <td>
                          <Badge tone={c.enabled ? "ok" : "neutral"}>
                            {c.enabled ? "Yes" : "No"}
                          </Badge>
                        </td>
                        <td className="mono">{c.schedule_cron}</td>
                        <td className="mono">{c.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ) : null}
        </section>
      ) : null}

      <ConfirmDialog
        open={purgeDialogOpen}
        title="Confirm GDPR purge?"
        tone="danger"
        confirmLabel="Run purge"
        confirmDisabled={vm.busy}
        description={
          <>
            This action permanently anonymizes personal names associated with solicitations older
            than <strong>{config.solicitation_nominative_ttl_days} days</strong>.
            <br />
            <br />
            Affected solicitations:{" "}
            <strong className="mono">
              {vm.diagnostics?.solicitations_pending_purge ?? 0}
            </strong>
            . Aggregated cross-department statistics are preserved.
          </>
        }
        onCancel={() => setPurgeDialogOpen(false)}
        onConfirm={() => {
          setPurgeDialogOpen(false);
          void vm.triggerPurge();
        }}
      />
    </div>
  );
}
