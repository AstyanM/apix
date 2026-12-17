import { useEffect } from "react";
import { useAuth } from "../../../app/providers/AuthProvider";
import { useRuntimeConfig } from "../../../app/providers/RuntimeConfigProvider";
import { Alert } from "../../../shared/components/Alert";
import { Badge, type BadgeTone } from "../../../shared/components/Badge";
import { Drawer } from "../../../shared/components/Drawer";
import { Icon, type IconName } from "../../../shared/components/Icon";
import { SkeletonList } from "../../../shared/components/Skeleton";
import { useToast } from "../../../shared/components/ToastProvider";
import { formatDate, visibilityLabel } from "../../../shared/services/formatters";
import type { InitiativeStatus, VisibilityLevel } from "../../../shared/types/api";
import { InitiativeDetailPanel } from "../components/InitiativeDetailPanel";
import { InitiativeForm } from "../components/InitiativeForm";
import { SimilarityRadar } from "../components/SimilarityRadar";
import { useInitiatives } from "../hooks/useInitiatives";

const ALL_STATUSES: InitiativeStatus[] = [
  "idea",
  "pending_validation",
  "scoping",
  "in_progress",
  "deployed",
  "archived",
];

function visibilityIcon(v: VisibilityLevel): IconName {
  if (v === "restricted") return "lock";
  if (v === "summary_only") return "lock-open";
  return "globe";
}

function visibilityTone(v: VisibilityLevel): BadgeTone {
  if (v === "restricted") return "danger";
  if (v === "summary_only") return "warn";
  return "ok";
}

function statusTone(st: InitiativeStatus): BadgeTone {
  if (st === "archived") return "danger";
  if (st === "pending_validation") return "warn";
  if (st === "deployed") return "ok";
  return "info";
}

export function InitiativesPage() {
  const { user } = useAuth();
  const config = useRuntimeConfig();
  const vm = useInitiatives();
  const { push } = useToast();

  useEffect(() => {
    if (vm.notice) {
      push(vm.notice, "ok");
    }
  }, [vm.notice, push]);

  if (!user) return null;

  const hasActiveFilters = Boolean(
    vm.searchFilter || vm.statusFilter || vm.departmentFilter || vm.visibilityFilter,
  );

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Projects &amp; Ideas</h1>
          <p className="page-subtitle">
            Discover ongoing projects, avoid duplicates, and submit your ideas.
          </p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => vm.setShowCreate((v) => !v)}
        >
          <Icon name={vm.showCreate ? "x" : "plus"} size={16} />
          <span>{vm.showCreate ? "Close form" : "Submit an idea / project"}</span>
        </button>
      </header>

      {vm.error ? <Alert tone="error">{vm.error}</Alert> : null}

      {vm.showCreate ? (
        <div className="split-layout">
          <InitiativeForm
            allowedVisibilities={config.allowed_visibility_levels}
            managerValidationRequired={config.manager_validation_required}
            isManagerOrAdmin={user.is_manager_or_admin}
            userGroupIds={user.group_ids}
            departments={vm.departments}
            groups={vm.groups}
            skills={vm.skills}
            directory={vm.directory}
            title={vm.title}
            onTitleChange={vm.setTitle}
            publicSummary={vm.publicSummary}
            onPublicSummaryChange={vm.setPublicSummary}
            fullDescription={vm.fullDescription}
            onFullDescriptionChange={vm.setFullDescription}
            visibility={vm.visibility}
            onVisibilityChange={vm.setVisibility}
            selectedGroupIds={vm.selectedGroupIds}
            onSelectedGroupIdsChange={vm.setSelectedGroupIds}
            initialStatus={vm.initialStatus}
            onInitialStatusChange={vm.setInitialStatus}
            departmentId={vm.departmentId}
            onDepartmentIdChange={vm.setDepartmentId}
            selectedSkillIds={vm.selectedSkillIds}
            onSelectedSkillIdsChange={vm.setSelectedSkillIds}
            selectedMemberIds={vm.selectedMemberIds}
            onSelectedMemberIdsChange={vm.setSelectedMemberIds}
            onSubmit={() => void vm.createInitiative()}
            onCancel={() => vm.setShowCreate(false)}
          />
          <SimilarityRadar
            similarity={vm.similarity}
            loading={vm.simLoading}
            duplicateThreshold={config.duplicate_threshold}
            synergyThreshold={config.synergy_threshold}
            onInspect={(id) => void vm.openDetail(id)}
          />
        </div>
      ) : null}

      {/* Compact URL-synced filter bar */}
      <section className="card card-compact filters-bar" aria-label="Catalog filters">
        <div className="filters-bar-row">
          <div className="grow">
            <label htmlFor="init-search" className="sr-only">
              Text search (ACL-aware)
            </label>
            <input
              id="init-search"
              type="search"
              placeholder="Search projects by title, keyword, or summary…"
              value={vm.searchFilter}
              onChange={(e) => vm.setSearchFilter(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter by department"
            className="filters-bar-select"
            value={vm.departmentFilter}
            onChange={(e) => vm.setDepartmentFilter(e.target.value)}
          >
            <option value="">All departments</option>
            {vm.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by visibility"
            className="filters-bar-select"
            value={vm.visibilityFilter}
            onChange={(e) => vm.setVisibilityFilter(e.target.value)}
          >
            <option value="">All visibilities</option>
            {config.allowed_visibility_levels.map((v) => (
              <option key={v} value={v}>
                {visibilityLabel(v)}
              </option>
            ))}
          </select>
          {hasActiveFilters ? (
            <button
              type="button"
              className="btn-sm ghost"
              onClick={() => {
                vm.setSearchFilter("");
                vm.setStatusFilter("");
                vm.setDepartmentFilter("");
                vm.setVisibilityFilter("");
              }}
            >
              Reset
            </button>
          ) : null}
        </div>

        <div className="filter-pills" role="group" aria-label="Filter by status">
          <button
            type="button"
            className="filter-pill"
            aria-pressed={vm.statusFilter === ""}
            onClick={() => vm.setStatusFilter("")}
          >
            All
          </button>
          {ALL_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className="filter-pill"
              aria-pressed={vm.statusFilter === st}
              onClick={() => vm.setStatusFilter(vm.statusFilter === st ? "" : st)}
            >
              {config.status_labels[st] ?? st}
            </button>
          ))}
        </div>
      </section>

      {vm.loading ? (
        <SkeletonList count={4} label="Loading initiatives catalog…" />
      ) : vm.items.length === 0 ? (
        <p className="card-muted muted">
          No visible initiatives match these filters.
        </p>
      ) : (
        <div className="stack-sm">
          <small className="muted" aria-live="polite">
            <span className="mono">{vm.items.length}</span> project(s) shown
          </small>
          <div className="grid-2">
            {vm.items.map((it) => {
              const visibleSkills = it.skills.slice(0, 3);
              const extraSkills = Math.max(0, it.skills.length - 3);
              return (
                <article key={it.id} className="card card-interactive initiative-card">
                  <div className="stack-sm">
                    <div className="row-between-top">
                      <div className="row">
                        <Badge tone={statusTone(it.status)}>{it.status_label}</Badge>
                        <Badge tone={visibilityTone(it.visibility)}>
                          <Icon name={visibilityIcon(it.visibility)} size={12} />
                          <span>{visibilityLabel(it.visibility)}</span>
                        </Badge>
                      </div>
                      {it.allowed_group_codes.length > 0 && !it.is_summary_redacted ? (
                        <small className="mono muted">{it.allowed_group_codes.join(", ")}</small>
                      ) : null}
                    </div>

                    <h3>{it.title}</h3>
                    <p className="text-secondary clamp-3 mb-0">{it.public_summary}</p>

                    {it.is_summary_redacted ? (
                      <small className="text-warn">
                        <Icon name="lock-open" size={12} /> Full description hidden
                        (clearance required).
                      </small>
                    ) : null}

                    {it.archive_reason ? (
                      <small className="text-danger">
                        Archive reason: {it.archive_reason}
                      </small>
                    ) : null}

                    {visibleSkills.length > 0 ? (
                      <div className="row">
                        {visibleSkills.map((sk) => (
                          <Badge key={sk}>{sk}</Badge>
                        ))}
                        {extraSkills > 0 ? <Badge tone="neutral">+{extraSkills}</Badge> : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="row-between initiative-card-footer">
                    <small className="muted">
                      By <strong>{it.created_by_name}</strong> · {formatDate(it.created_at)}
                      {it.co_initiators.length > 0
                        ? ` · +${it.co_initiators.length} co-init.`
                        : ""}
                      <br />
                      {it.department_name}
                    </small>
                    <button
                      type="button"
                      className="btn-sm"
                      onClick={() => void vm.openDetail(it.id)}
                    >
                      <span>View details</span>
                      <Icon name="arrow-right" size={13} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Tiroir latéral droit accessible (reste dans le contexte du catalogue, fermeture Échap) */}
      <Drawer
        open={vm.selectedDetail !== null}
        title={vm.selectedDetail?.title ?? "Project details"}
        subtitle={
          vm.selectedDetail
            ? `${vm.selectedDetail.department_name} · Proposed by ${vm.selectedDetail.created_by_name}`
            : undefined
        }
        headerActions={
          <button
            type="button"
            className="btn-sm ghost"
            onClick={() => window.print()}
            title="Print or export to PDF"
          >
            <Icon name="printer" size={15} />
            <span>Print</span>
          </button>
        }
        onClose={vm.closeDetail}
      >
        {vm.selectedDetail ? (
          <InitiativeDetailPanel
            key={vm.selectedDetail.id}
            detail={vm.selectedDetail}
            allInitiatives={vm.items}
            canEdit={vm.selectedDetail.created_by === user.id || user.is_manager_or_admin}
            criticalFriendEnabled={config.critical_friend_enabled}
            criticalFriends={vm.criticalFriends}
            onChangeStatus={(id, st, reason) => void vm.changeStatus(id, st, reason)}
            onMerge={(src, tgt, notes) => void vm.mergeInto(src, tgt, notes)}
            onLoadCriticalFriends={(id) => void vm.loadCriticalFriends(id)}
          />
        ) : null}
      </Drawer>
    </div>
  );
}
