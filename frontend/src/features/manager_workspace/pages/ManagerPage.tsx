import { useEffect, useMemo, useState } from "react";
import { useRuntimeConfig } from "../../../app/providers/RuntimeConfigProvider";
import { Alert } from "../../../shared/components/Alert";
import { AvatarHex } from "../../../shared/components/AvatarHex";
import { Badge } from "../../../shared/components/Badge";
import { ConfirmDialog } from "../../../shared/components/ConfirmDialog";
import { Drawer } from "../../../shared/components/Drawer";
import { Icon } from "../../../shared/components/Icon";
import { SkeletonList } from "../../../shared/components/Skeleton";
import { useToast } from "../../../shared/components/ToastProvider";
import { handleTablistKeyDown } from "../../../shared/hooks/useTablistKeys";
import {
  formatDate,
  formatPercent,
  roleLabel,
} from "../../../shared/services/formatters";
import type { Initiative, SimilarityCheckResponse, UserRole } from "../../../shared/types/api";
import { initiativesService } from "../../initiatives/services/initiativesService";
import { useManagerWorkspace, type ManagerTab } from "../hooks/useManagerWorkspace";

function daysUntilDate(iso: string | null): number | null {
  if (!iso) return null;
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return null;
  return Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
}

export function ManagerPage() {
  const config = useRuntimeConfig();
  const vm = useManagerWorkspace(config.manager_validation_required ? "ideas" : "jobs");
  const { push } = useToast();

  useEffect(() => {
    if (vm.notice) {
      push(vm.notice, "ok");
    }
  }, [vm.notice, push]);

  const [decisionComments, setDecisionComments] = useState<Record<string, string>>({});
  const [ideaSimById, setIdeaSimById] = useState<Record<string, SimilarityCheckResponse>>({});
  const [simCheckingId, setSimCheckingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Initiative | null>(null);

  // Tiroir fiche de poste
  const [jobDrawerOpen, setJobDrawerOpen] = useState(false);
  const [jdDept, setJdDept] = useState("");
  const [jdTitle, setJdTitle] = useState("");
  const [jdSummary, setJdSummary] = useState("");
  const [jdResp, setJdResp] = useState("");
  const [editingJobId, setEditingJobId] = useState<string | null>(null);

  // Tiroir onboarding & filtre tableau équipe
  const [onboardDrawerOpen, setOnboardDrawerOpen] = useState(false);
  const [teamSearch, setTeamSearch] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uName, setUName] = useState("");
  const [uRole, setURole] = useState<UserRole>("employee");
  const [uLevel, setULevel] = useState(2);
  const [uDept, setUDept] = useState("");
  const [uJob, setUJob] = useState("");
  const [uGroups, setUGroups] = useState<string[]>([]);
  const [uDepart, setUDepart] = useState("");

  const [departDrafts, setDepartDrafts] = useState<Record<string, string>>({});

  const showIdeasTab = config.manager_validation_required || vm.pendingIdeas.length > 0;
  const visibleTabs = useMemo<ManagerTab[]>(
    () => (showIdeasTab ? ["ideas", "jobs", "team", "handover"] : ["jobs", "team", "handover"]),
    [showIdeasTab],
  );

  const filteredUsers = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    if (!q) return vm.users;
    return vm.users.filter((u) =>
      `${u.full_name} ${u.email} ${u.department_name} ${u.job_title ?? ""} ${u.group_codes.join(" ")}`
        .toLowerCase()
        .includes(q),
    );
  }, [vm.users, teamSearch]);

  const checkIdeaDuplicates = async (idea: Initiative) => {
    setSimCheckingId(idea.id);
    try {
      const res = await initiativesService.checkSimilarity({
        title: idea.title,
        public_summary: idea.public_summary,
        exclude_initiative_id: idea.id,
      });
      setIdeaSimById((prev) => ({ ...prev, [idea.id]: res }));
    } catch {
      push("Unable to check duplicates for this idea.", "error");
    } finally {
      setSimCheckingId(null);
    }
  };

  const openNewJobDrawer = () => {
    setEditingJobId(null);
    setJdDept(vm.departments[0]?.id ?? "");
    setJdTitle("");
    setJdSummary("");
    setJdResp("");
    setJobDrawerOpen(true);
  };

  const openEditJobDrawer = (jd: {
    id: string;
    title: string;
    summary: string;
    responsibilities: string;
  }) => {
    setEditingJobId(jd.id);
    setJdTitle(jd.title);
    setJdSummary(jd.summary);
    setJdResp(jd.responsibilities);
    setJobDrawerOpen(true);
  };

  const rejectReason = rejectTarget ? (decisionComments[rejectTarget.id] ?? "").trim() : "";

  const sortedRecurringQuestions = useMemo(() => {
    if (!vm.handoverKit) return [];
    // Met en tête les questions sans compte-rendu à documenter avant départ
    return [...vm.handoverKit.recurring_questions].sort(
      (a, b) => Number(a.has_resolution_notes) - Number(b.has_resolution_notes),
    );
  }, [vm.handoverKit]);

  return (
    <div className="stack">
      <header className="page-header no-print">
        <div>
          <h1>Manager Workspace</h1>
          <p className="page-subtitle">
            Approve ideas, manage job descriptions, onboard team members, and prepare handovers.
          </p>
        </div>
      </header>

      <div
        className="tabs no-print"
        role="tablist"
        aria-label="Manager sections"
        onKeyDown={(e) => handleTablistKeyDown(e, visibleTabs, vm.tab, vm.setTab)}
      >
        {showIdeasTab ? (
          <button
            type="button"
            role="tab"
            aria-selected={vm.tab === "ideas"}
            onClick={() => vm.setTab("ideas")}
          >
            Approval queue ({vm.pendingIdeas.length})
          </button>
        ) : null}
        <button
          type="button"
          role="tab"
          aria-selected={vm.tab === "jobs"}
          onClick={() => vm.setTab("jobs")}
        >
          Job descriptions ({vm.jobs.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vm.tab === "team"}
          onClick={() => vm.setTab("team")}
        >
          Team &amp; Onboarding ({vm.users.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vm.tab === "handover"}
          onClick={() => vm.setTab("handover")}
        >
          Handover kit
        </button>
      </div>

      {vm.error ? <Alert tone="error">{vm.error}</Alert> : null}

      {vm.loading ? (
        <SkeletonList count={3} label="Loading manager workspace…" />
      ) : vm.tab === "ideas" ? (
        <section className="stack">
          <small className="muted">
            Runtime workflow:{" "}
            <strong>
              {config.manager_validation_required
                ? "Manager approval required"
                : "Open base (approval disabled)"}
            </strong>
          </small>
          {vm.pendingIdeas.length === 0 ? (
            <p className="card-muted muted">No ideas pending approval.</p>
          ) : (
            vm.pendingIdeas.map((idea) => {
              const sim = ideaSimById[idea.id];
              return (
                <article key={idea.id} className="card stack-sm">
                  <div className="row-between-top">
                    <div className="stack-xs">
                      <h3>{idea.title}</h3>
                      <small className="muted">
                        Initiator: <strong>{idea.created_by_name}</strong> ({idea.department_name}
                        ) · Submitted {formatDate(idea.created_at)}
                      </small>
                    </div>
                    <div className="row">
                      <Badge tone="warn">{idea.status_label}</Badge>
                      <button
                        type="button"
                        className="btn-sm"
                        disabled={simCheckingId === idea.id}
                        onClick={() => void checkIdeaDuplicates(idea)}
                      >
                        <Icon name="search" size={13} />
                        <span>
                          {simCheckingId === idea.id ? "Scanning…" : "Potential duplicates?"}
                        </span>
                      </button>
                    </div>
                  </div>
                  <p className="mb-0">{idea.public_summary}</p>
                  {idea.full_description ? (
                    <p className="muted mb-0">{idea.full_description}</p>
                  ) : null}

                  {sim ? (
                    <div className="card-muted stack-xs">
                      {sim.duplicates.length === 0 && sim.synergies.length === 0 ? (
                        <small className="text-ok">
                          No duplicates or strong synergies detected under your ACL permissions.
                        </small>
                      ) : (
                        <>
                          <div className="row">
                            {sim.duplicates.length > 0 ? (
                              <Badge tone="danger">
                                {sim.duplicates.length} probable duplicate(s)
                              </Badge>
                            ) : null}
                            {sim.synergies.length > 0 ? (
                              <Badge tone="warn">
                                {sim.synergies.length} potential synergy(ies)
                              </Badge>
                            ) : null}
                          </div>
                          {[...sim.duplicates, ...sim.synergies].slice(0, 3).map((m) => (
                            <small key={m.initiative_id} className="text-secondary">
                              • <strong>{m.title}</strong> ({formatPercent(m.similarity_score)} ·{" "}
                              {m.status_label})
                              {m.archive_reason ? ` · Reason: ${m.archive_reason}` : ""}
                            </small>
                          ))}
                        </>
                      )}
                    </div>
                  ) : null}

                  <input
                    type="text"
                    aria-label={`Comment or reason for ${idea.title}`}
                    placeholder="Approval comment (or required reason if rejecting/archiving)…"
                    value={decisionComments[idea.id] ?? ""}
                    onChange={(e) =>
                      setDecisionComments((prev) => ({ ...prev, [idea.id]: e.target.value }))
                    }
                  />
                  <div className="row">
                    <button
                      type="button"
                      className="primary btn-sm"
                      onClick={() =>
                        void vm.decideIdea(idea.id, "approve_idea", decisionComments[idea.id] ?? "")
                      }
                    >
                      <Icon name="check" size={14} />
                      <span>Approve as &ldquo;Idea&rdquo;</span>
                    </button>
                    <button
                      type="button"
                      className="btn-sm"
                      onClick={() =>
                        void vm.decideIdea(
                          idea.id,
                          "approve_scoping",
                          decisionComments[idea.id] ?? "",
                        )
                      }
                    >
                      Move to &ldquo;Scoping&rdquo;
                    </button>
                    <button
                      type="button"
                      className="danger btn-sm"
                      onClick={() => setRejectTarget(idea)}
                    >
                      <Icon name="x" size={14} />
                      <span>Reject &amp; Archive</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      ) : vm.tab === "jobs" ? (
        <div className="stack">
          <div className="row-between">
            <small className="muted">
              Every created or updated job description is automatically re-vectorized locally.
            </small>
            <button type="button" className="primary" onClick={openNewJobDrawer}>
              <Icon name="plus" size={15} />
              <span>New job description</span>
            </button>
          </div>

          <div className="card card-compact table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Department</th>
                  <th>Summary</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {vm.jobs.map((jd) => (
                  <tr key={jd.id}>
                    <td>
                      <strong>{jd.title}</strong>
                    </td>
                    <td>{jd.department_name}</td>
                    <td className="text-secondary">{jd.summary}</td>
                    <td>
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={() => openEditJobDrawer(jd)}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : vm.tab === "team" ? (
        <div className="stack">
          <div className="row-between">
            <div className="grow">
              <label htmlFor="team-search" className="sr-only">
                Search for a colleague
              </label>
              <input
                id="team-search"
                type="search"
                placeholder="Filter by name, email, department, role, or ACL group…"
                value={teamSearch}
                onChange={(e) => setTeamSearch(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="primary"
              onClick={() => setOnboardDrawerOpen(true)}
            >
              <Icon name="plus" size={15} />
              <span>Onboard colleague</span>
            </button>
          </div>

          <div className="card card-compact table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Colleague</th>
                  <th>Role</th>
                  <th>Department &amp; Job</th>
                  <th>ACL Groups</th>
                  <th>Departure / mobility date</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const val = departDrafts[u.id] ?? u.departure_date ?? "";
                  const daysLeft = daysUntilDate(u.departure_date);
                  const departingSoon = daysLeft !== null && daysLeft <= 60;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="user-cell">
                          <AvatarHex name={u.full_name} size="sm" />
                          <div className="user-cell-info">
                            <span className="user-cell-name">{u.full_name}</span>
                            <small className="user-cell-email mono">{u.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        {roleLabel(u.role)}{" "}
                        <small className="muted mono">(lvl {u.hierarchy_level})</small>
                      </td>
                      <td>
                        {u.department_name}
                        <br />
                        <small className="muted">{u.job_title ?? "-"}</small>
                      </td>
                      <td className="mono">{u.group_codes.join(", ") || "-"}</td>
                      <td>
                        <div className="stack-xs">
                          <div className="row-nowrap">
                            <input
                              type="date"
                              className="w-auto"
                              aria-label={`Departure date for ${u.full_name}`}
                              value={val}
                              onChange={(e) =>
                                setDepartDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="btn-sm"
                              onClick={() => void vm.setDepartureDate(u.id, val)}
                            >
                              Save
                            </button>
                          </div>
                          {departingSoon ? (
                            <div className="row">
                              <Badge tone="amber">
                                {daysLeft < 0
                                  ? "Past due"
                                  : `Departure in ${daysLeft}d`}
                              </Badge>
                              <button
                                type="button"
                                className="btn-sm ghost"
                                onClick={() => {
                                  vm.setSelectedHandoverUserId(u.id);
                                  vm.setTab("handover");
                                  void vm.generateHandover(u.id);
                                }}
                              >
                                Prepare handover →
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <section className="stack">
          <div className="card card-compact row no-print">
            <label className="field grow">
              <span>Select a colleague (departure, mobility, or internship end)</span>
              <select
                value={vm.selectedHandoverUserId}
                onChange={(e) => vm.setSelectedHandoverUserId(e.target.value)}
              >
                <option value="">Choose a colleague…</option>
                {vm.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.department_name})
                    {u.departure_date ? ` · Departure ${formatDate(u.departure_date)}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="primary"
              disabled={!vm.selectedHandoverUserId}
              onClick={() => void vm.generateHandover(vm.selectedHandoverUserId)}
            >
              Generate kit
            </button>
          </div>

          {vm.handoverKit ? (
            <article className="card stack">
              <div className="row-between-top">
                <div className="row-md">
                  <AvatarHex name={vm.handoverKit.full_name} size="lg" />
                  <div className="stack-xs">
                    <h2>Handover kit: {vm.handoverKit.full_name}</h2>
                    <small className="text-secondary">
                      {vm.handoverKit.job_title ? `${vm.handoverKit.job_title} · ` : ""}
                      {vm.handoverKit.department_name}
                      {vm.handoverKit.departure_date
                        ? ` · Planned departure ${formatDate(vm.handoverKit.departure_date)}`
                        : ""}
                    </small>
                    <small className="muted">
                      Generated {formatDate(vm.handoverKit.generated_at)} · Filtered by your ACL
                      permissions
                    </small>
                  </div>
                </div>
                <button
                  type="button"
                  className="no-print"
                  onClick={() => window.print()}
                >
                  <Icon name="printer" size={15} />
                  <span>Print / Export PDF</span>
                </button>
              </div>

              <div className="stack-xs">
                <strong>
                  Validated skills ({vm.handoverKit.validated_skills.length})
                </strong>
                <div className="row">
                  {vm.handoverKit.validated_skills.map((s) => (
                    <Badge key={s}>{s}</Badge>
                  ))}
                </div>
              </div>

              <div className="stack-xs">
                <strong>
                  Accessible active projects ({vm.handoverKit.initiatives.length})
                </strong>
                {vm.handoverKit.initiatives.length === 0 ? (
                  <p className="muted mb-0">No accessible active projects.</p>
                ) : (
                  <ul className="clean-list">
                    {vm.handoverKit.initiatives.map((it) => (
                      <li key={it.id}>
                        <strong>{it.title}</strong> · <Badge tone="info">{it.status}</Badge>{" "}
                        <small className="muted">({it.roles.join(", ")})</small>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="stack-xs">
                <strong>
                  Recurring questions ({sortedRecurringQuestions.length})
                </strong>
                <small className="muted">
                  Questions without a resolution summary are listed first so essential knowledge is
                  documented before departure.
                </small>
                {sortedRecurringQuestions.length === 0 ? (
                  <p className="muted mb-0">No recorded questions.</p>
                ) : (
                  <ul className="unstyled-list mt-1">
                    {sortedRecurringQuestions.map((q) => (
                      <li key={q.id} className="card-muted row-between">
                        <span>{q.question_text}</span>
                        <div className="row">
                          <Badge>Usefulness: {q.usefulness_score}</Badge>
                          {q.has_resolution_notes ? (
                            <Badge tone="ok">Documented</Badge>
                          ) : (
                            <Badge tone="amber">Document before departure</Badge>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="stack-xs">
                <strong>Suggested successors (skill overlap)</strong>
                {vm.handoverKit.suggested_successors.length === 0 ? (
                  <p className="muted mb-0">No successors identified.</p>
                ) : (
                  <div className="table-wrap mt-1">
                    <table>
                      <thead>
                        <tr>
                          <th>Colleague</th>
                          <th>Department</th>
                          <th>Overlap</th>
                          <th>Shared skills</th>
                        </tr>
                      </thead>
                      <tbody>
                        {vm.handoverKit.suggested_successors.map((s) => (
                          <tr key={s.user_id}>
                            <td>
                              <div className="user-cell">
                                <AvatarHex name={s.full_name} size="sm" />
                                <div className="user-cell-info">
                                  <span className="user-cell-name">{s.full_name}</span>
                                  <small className="user-cell-email">{s.job_title ?? "-"}</small>
                                </div>
                              </div>
                            </td>
                            <td>
                              {s.department_name}{" "}
                              {s.same_department ? <Badge tone="ok">Same dept</Badge> : null}
                            </td>
                            <td>
                              <div className="progress-inline-cell">
                                <progress
                                  className="apix-progress apix-progress-ok"
                                  value={Math.round(s.overlap_ratio * 100)}
                                  max={100}
                                />
                                <span className="mono">{formatPercent(s.overlap_ratio)}</span>
                              </div>
                            </td>
                            <td>{s.shared_skills.join(", ")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </article>
          ) : null}
        </section>
      )}

      {/* Job description drawer */}
      <Drawer
        open={jobDrawerOpen}
        title={editingJobId ? "Edit job description" : "New job description"}
        subtitle="The summary and responsibilities are vectorized locally."
        onClose={() => setJobDrawerOpen(false)}
      >
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (editingJobId) {
              void vm.updateJob(editingJobId, jdTitle, jdSummary, jdResp);
            } else {
              const targetDept = jdDept || vm.departments[0]?.id || "";
              void vm.createJob(targetDept, jdTitle, jdSummary, jdResp);
            }
            setJobDrawerOpen(false);
          }}
        >
          {!editingJobId ? (
            <label className="field">
              <span>Department *</span>
              <select
                required
                value={jdDept || vm.departments[0]?.id || ""}
                onChange={(e) => setJdDept(e.target.value)}
              >
                {vm.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="field">
            <span>Job title *</span>
            <input
              type="text"
              required
              value={jdTitle}
              onChange={(e) => setJdTitle(e.target.value)}
              placeholder="e.g. Safety & Reliability Engineer"
            />
          </label>
          <label className="field">
            <span>Summary (locally vectorized) *</span>
            <textarea
              required
              rows={4}
              value={jdSummary}
              onChange={(e) => setJdSummary(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Key responsibilities</span>
            <textarea rows={4} value={jdResp} onChange={(e) => setJdResp(e.target.value)} />
          </label>
          <div className="row">
            <button type="submit" className="primary">
              {editingJobId ? "Save & re-vectorize" : "Create & vectorize"}
            </button>
            <button type="button" onClick={() => setJobDrawerOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      </Drawer>

      {/* Onboarding drawer */}
      <Drawer
        open={onboardDrawerOpen}
        title="Onboard a colleague"
        subtitle="Org assignment, job description, and ACL security groups."
        onClose={() => setOnboardDrawerOpen(false)}
      >
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void vm.onboardUser({
              email: uEmail,
              full_name: uName,
              role: uRole,
              hierarchy_level: uLevel,
              department_id: uDept || vm.departments[0]?.id || "",
              job_description_id: uJob || null,
              group_ids: uGroups,
              departure_date: uDepart || null,
            });
            setUEmail("");
            setUName("");
            setUDepart("");
            setUGroups([]);
            setOnboardDrawerOpen(false);
          }}
        >
          <label className="field">
            <span>Full name *</span>
            <input
              type="text"
              required
              value={uName}
              onChange={(e) => setUName(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Internal email *</span>
            <input
              type="email"
              required
              value={uEmail}
              onChange={(e) => setUEmail(e.target.value)}
              placeholder="firstname.lastname@demo.local"
            />
          </label>
          <div className="grid-2">
            <label className="field">
              <span>Role</span>
              <select value={uRole} onChange={(e) => setURole(e.target.value as UserRole)}>
                <option value="intern">Intern</option>
                <option value="employee">Employee</option>
                <option value="expert">Expert</option>
                <option value="manager">Manager</option>
                <option value="director">Director</option>
              </select>
            </label>
            <label className="field">
              <span>Hierarchy level (1–6)</span>
              <input
                type="number"
                min={1}
                max={6}
                value={uLevel}
                onChange={(e) => setULevel(Number(e.target.value))}
              />
            </label>
          </div>
          <label className="field">
            <span>Department *</span>
            <select
              value={uDept || vm.departments[0]?.id || ""}
              onChange={(e) => setUDept(e.target.value)}
            >
              {vm.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Job description</span>
            <select value={uJob} onChange={(e) => setUJob(e.target.value)}>
              <option value="">Unassigned</option>
              {vm.jobs.map((jd) => (
                <option key={jd.id} value={jd.id}>
                  {jd.title} ({jd.department_name})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Departure / internship end date (optional)</span>
            <input
              type="date"
              value={uDepart}
              onChange={(e) => setUDepart(e.target.value)}
            />
          </label>
          <fieldset>
            <legend>Security groups (default GRP_ALL)</legend>
            <div className="row-md mt-1">
              {vm.groups.map((g) => (
                <label key={g.id} className="inline-check">
                  <input
                    type="checkbox"
                    checked={uGroups.includes(g.id)}
                    onChange={() =>
                      setUGroups((prev) =>
                        prev.includes(g.id) ? prev.filter((x) => x !== g.id) : [...prev, g.id],
                      )
                    }
                  />
                  <span className="mono">{g.code}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="row">
            <button type="submit" className="primary">
              Add colleague
            </button>
            <button type="button" onClick={() => setOnboardDrawerOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      </Drawer>

      {/* Destructive confirmation dialog for Reject & Archive */}
      <ConfirmDialog
        open={rejectTarget !== null}
        title="Reject and archive this idea?"
        tone="danger"
        confirmLabel="Confirm archive"
        confirmDisabled={config.require_archive_reason && rejectReason.length === 0}
        description={
          <>
            The idea <strong>&ldquo;{rejectTarget?.title}&rdquo;</strong> will be moved to{" "}
            <strong>Archived</strong> (retained for duplicate detection and institutional memory).
          </>
        }
        onCancel={() => setRejectTarget(null)}
        onConfirm={() => {
          if (!rejectTarget) return;
          void vm.decideIdea(
            rejectTarget.id,
            "reject_archive",
            decisionComments[rejectTarget.id] ?? "",
          );
          setRejectTarget(null);
        }}
      >
        {rejectTarget ? (
          <label className="field">
            <span>
              Archive reason{config.require_archive_reason ? " *" : " (optional)"}
            </span>
            <input
              type="text"
              required={config.require_archive_reason}
              placeholder="e.g. Duplicate of existing program / ITAR constraint…"
              value={decisionComments[rejectTarget.id] ?? ""}
              onChange={(e) =>
                setDecisionComments((prev) => ({
                  ...prev,
                  [rejectTarget.id]: e.target.value,
                }))
              }
            />
          </label>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
