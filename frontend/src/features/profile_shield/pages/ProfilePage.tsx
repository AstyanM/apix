import { useEffect } from "react";
import { Alert } from "../../../shared/components/Alert";
import { AvatarHex } from "../../../shared/components/AvatarHex";
import { Badge } from "../../../shared/components/Badge";
import { Icon } from "../../../shared/components/Icon";
import { SkeletonList } from "../../../shared/components/Skeleton";
import { useToast } from "../../../shared/components/ToastProvider";
import {
  addDaysDateInput,
  formatDate,
  roleLabel,
} from "../../../shared/services/formatters";
import type { AvailabilityStatus } from "../../../shared/types/api";
import { useProfile } from "../hooks/useProfile";

function LevelDots({ level }: { level: number }) {
  return (
    <span className="level-dots" role="img" aria-label={`Level ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={`level-dot ${n <= level ? "level-dot-filled" : ""}`.trim()}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

export function ProfilePage() {
  const vm = useProfile();
  const { push } = useToast();

  useEffect(() => {
    if (vm.notice) {
      push(vm.notice, "ok");
    }
  }, [vm.notice, push]);

  if (vm.loading) return <SkeletonList count={3} label="Loading your profile…" />;
  if (!vm.profile) {
    return <Alert tone="error">{vm.error ?? "Unable to load your profile."}</Alert>;
  }

  const p = vm.profile;
  const maxFocusDate = addDaysDateInput(p.max_focus_days_for_role);
  const isFocusInCooldown =
    Boolean(p.focus_cooldown_until) &&
    new Date(p.focus_cooldown_until ?? 0).getTime() > Date.now() &&
    p.availability_status !== "focus";

  const pendingSkills = p.skills.filter((s) => !s.is_validated_by_user && !s.is_hidden_by_user);
  const activeSkills = p.skills.filter((s) => s.is_validated_by_user && !s.is_hidden_by_user);
  const hiddenSkills = p.skills.filter((s) => s.is_hidden_by_user);

  const segmentTotal = Math.max(1, Math.min(12, p.weekly_quota_max));
  const filledSegments = Math.min(
    segmentTotal,
    Math.round((p.shield.load_7d / Math.max(1, p.weekly_quota_max)) * segmentTotal),
  );
  const isProtected = p.shield.combined_multiplier < 0.99;

  const quickFocusPresets = Array.from(
    new Set(
      [2, p.default_focus_days, p.max_focus_days_for_role].filter(
        (d) => d >= 1 && d <= p.max_focus_days_for_role,
      ),
    ),
  ).sort((a, b) => a - b);

  const availabilityOptions: {
    value: AvailabilityStatus;
    title: string;
    description: string;
    dotClass: string;
    disabled?: boolean;
  }[] = [
    {
      value: "open",
      title: "Available",
      description: "You can receive requests on your topics.",
      dotClass: "status-dot-open",
    },
    {
      value: "urgent_only",
      title: "Urgent only",
      description: "You are only suggested for urgent requests.",
      dotClass: "status-dot-urgent_only",
    },
    {
      value: "focus",
      title: "Focus mode",
      description: isFocusInCooldown
        ? `Available again starting ${formatDate(p.focus_cooldown_until)}.`
        : `Temporary pause (up to ${p.max_focus_days_for_role} days), with automatic return.`,
      dotClass: "status-dot-focus",
      disabled: isFocusInCooldown,
    },
  ];

  return (
    <div className="stack">
      <header className="page-header">
        <div className="row-md">
          <AvatarHex name={p.full_name} size="lg" />
          <div className="stack-xs">
            <h1>My profile</h1>
            <p className="page-subtitle">
              Set your availability and choose the topics you are willing to help colleagues with.
            </p>
            <small className="muted">
              {p.full_name} · {roleLabel(p.role)}
              {p.job_title ? ` · ${p.job_title}` : ""} · {p.department_name}
            </small>
          </div>
        </div>
        <div className="row">
          {p.shield.badges.map((b) => (
            <Badge
              key={b}
              tone={
                b.includes("Heavily solicited") || b.includes("Très sollicité")
                  ? "amber"
                  : b === "Available" || b === "Disponible"
                    ? "ok"
                    : "info"
              }
            >
              {b}
            </Badge>
          ))}
          {p.departure_date ? (
            <Badge tone="warn">Planned departure on {formatDate(p.departure_date)}</Badge>
          ) : null}
        </div>
      </header>

      {vm.error ? <Alert tone="error">{vm.error}</Alert> : null}

      {/* Pending suggested skills */}
      {pendingSkills.length > 0 ? (
        <section className="card-amber stack-sm" aria-labelledby="pending-skills-heading">
          <div className="row-between">
            <h2 id="pending-skills-heading">
              Suggested skills to confirm ({pendingSkills.length})
            </h2>
            <Badge tone="amber">Hidden until confirmed</Badge>
          </div>
          <small className="text-secondary">
            These topics are suggested based on your activity. They remain invisible to colleagues
            unless you validate them.
          </small>
          <div className="stack-sm">
            {pendingSkills.map((s) => (
              <div key={s.skill_id} className="card card-compact row-between">
                <div className="stack-xs">
                  <strong>{s.skill_name}</strong>
                  <small className="muted">
                    {s.category} · Level {s.proficiency_level}/5
                  </small>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="ok btn-sm"
                    onClick={() => void vm.toggleValidateSkill(s.skill_id, true)}
                  >
                    <Icon name="check" size={14} />
                    <span>Validate</span>
                  </button>
                  <button
                    type="button"
                    className="btn-sm"
                    onClick={() => void vm.toggleHideSkill(s.skill_id, true)}
                  >
                    <Icon name="x" size={14} />
                    <span>Hide</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Weekly activity */}
      <section className="card stack-sm" aria-label="Requests received this week">
        <div className="row-between">
          <h2>Requests received this week</h2>
          <span className="mono">
            <strong>{p.shield.load_7d}</strong> of {p.weekly_quota_max}
          </span>
        </div>
        <div
          className="load-segments"
          role="img"
          aria-label={`${p.shield.load_7d} of ${p.weekly_quota_max} requests received this week`}
        >
          {Array.from({ length: segmentTotal }, (_, idx) => (
            <span
              key={idx}
              className={`load-segment ${
                idx < filledSegments
                  ? p.shield.is_heavily_solicited
                    ? "load-segment-warn"
                    : "load-segment-ok"
                  : ""
              }`.trim()}
            />
          ))}
        </div>
        <small className="text-secondary">
          {isProtected
            ? "To protect your focus time, you are suggested less often this week."
            : "Looking good: you are recommended normally to colleagues seeking help."}
        </small>
      </section>

      {/* Availability & preferences */}
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          void vm.saveAvailability();
        }}
      >
        <h2>Availability</h2>

        {isFocusInCooldown && p.focus_cooldown_until ? (
          <Alert tone="warn">
            You recently finished a Focus period. You can re-enable Focus mode starting{" "}
            <strong>{formatDate(p.focus_cooldown_until)}</strong>.
          </Alert>
        ) : null}

        <div className="radio-cards" role="radiogroup" aria-label="Availability status">
          {availabilityOptions.map((opt) => {
            const active = vm.availability === opt.value;
            return (
              <label
                key={opt.value}
                className={`radio-card ${active ? "radio-card-active" : ""} ${
                  opt.disabled ? "radio-card-disabled" : ""
                }`.trim()}
              >
                <input
                  type="radio"
                  name="availability"
                  className="radio-card-input"
                  value={opt.value}
                  checked={active}
                  disabled={opt.disabled}
                  onChange={() => vm.setAvailability(opt.value)}
                />
                <span className="row">
                  <span className={`status-dot ${opt.dotClass}`} aria-hidden="true" />
                  <strong>{opt.title}</strong>
                </span>
                <small className="text-secondary">{opt.description}</small>
              </label>
            );
          })}
        </div>

        {vm.availability === "focus" ? (
          <div className="card-muted stack-sm">
            <div className="row-between">
              <small>
                <strong>Quick duration</strong> (max {p.max_focus_days_for_role} days)
              </small>
              <div className="row">
                {quickFocusPresets.map((days) => (
                  <button
                    key={days}
                    type="button"
                    className="btn-sm"
                    onClick={() => vm.setFocusUntilDate(addDaysDateInput(days))}
                  >
                    {days} d{days === p.default_focus_days ? " (recommended)" : ""}
                    {days === p.max_focus_days_for_role && days !== p.default_focus_days
                      ? " (max)"
                      : ""}
                  </button>
                ))}
              </div>
            </div>
            <label className="field">
              <span>Focus mode end date</span>
              <input
                type="date"
                required
                min={addDaysDateInput(1)}
                max={maxFocusDate}
                value={vm.focusUntilDate}
                onChange={(e) => vm.setFocusUntilDate(e.target.value)}
              />
            </label>
          </div>
        ) : null}

        <div className="grid-2">
          <label className="field">
            <span>Maximum weekly requests ({vm.weeklyQuota})</span>
            <input
              type="number"
              min={1}
              max={50}
              value={vm.weeklyQuota}
              onChange={(e) => vm.setWeeklyQuota(Number(e.target.value))}
            />
          </label>
          {p.focus_cooldown_days > 0 ? (
            <div className="card-muted row">
              <Icon name="clock" size={16} className="muted" />
              <small className="muted">
                A <strong>{p.focus_cooldown_days}-day cooldown</strong> applies between two Focus
                periods.
              </small>
            </div>
          ) : null}
        </div>

        <label className="inline-check">
          <input
            type="checkbox"
            checked={vm.isVolunteer}
            onChange={(e) => vm.setIsVolunteer(e.target.checked)}
          />
          <span>
            I volunteer to provide external peer reviews for other teams&apos; projects
          </span>
        </label>

        <div>
          <button type="submit" className="primary">
            Save my preferences
          </button>
        </div>
      </form>

      {/* My skills */}
      <section className="card stack">
        <div className="stack-xs">
          <h2>My skills ({activeSkills.length})</h2>
          <small className="muted">
            Your skills stay decoupled from classified projects: you can be discovered for your
            expertise without ever exposing a restricted project.
          </small>
        </div>

        {activeSkills.length === 0 ? (
          <p className="muted">No skills registered yet.</p>
        ) : (
          <div className="skill-cards-grid">
            {activeSkills.map((s) => (
              <div key={s.skill_id} className="skill-card">
                <div className="stack-xs">
                  <div className="row-between-top">
                    <strong>{s.skill_name}</strong>
                    <LevelDots level={s.proficiency_level} />
                  </div>
                  <small className="muted">{s.category}</small>
                  {s.synonyms.length > 0 ? (
                    <small className="muted">{s.synonyms.join(", ")}</small>
                  ) : null}
                </div>
                <div className="row-between">
                  <small className="muted">Visible</small>
                  <button
                    type="button"
                    className="btn-sm ghost"
                    onClick={() => void vm.toggleHideSkill(s.skill_id, true)}
                  >
                    Hide
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          className="card-muted row"
          onSubmit={(e) => {
            e.preventDefault();
            void vm.addSkill();
          }}
        >
          <select
            aria-label="Add a skill"
            className="grow"
            value={vm.newSkillId}
            onChange={(e) => vm.setNewSkillId(e.target.value)}
            required
          >
            <option value="">Add a skill…</option>
            {vm.availableToAdd.map((sk) => (
              <option key={sk.id} value={sk.id}>
                {sk.name} ({sk.category})
              </option>
            ))}
          </select>
          <select
            aria-label="Proficiency level"
            className="w-auto"
            value={vm.newSkillLevel}
            onChange={(e) => vm.setNewSkillLevel(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                Level {n}/5
              </option>
            ))}
          </select>
          <button type="submit" className="primary btn-sm">
            <Icon name="plus" size={14} />
            <span>Add</span>
          </button>
        </form>
      </section>

      {/* Hidden skills */}
      <section className="card card-compact">
        <details>
          <summary>
            {hiddenSkills.length} hidden skill{hiddenSkills.length === 1 ? "" : "s"} (excluded from
            search matching)
          </summary>
          <div className="stack-sm mt-3">
            {hiddenSkills.length === 0 ? (
              <p className="muted mb-0">No hidden skills.</p>
            ) : (
              hiddenSkills.map((s) => (
                <div key={s.skill_id} className="card-muted row-between">
                  <span className="row">
                    <span>{s.skill_name}</span>
                    <Badge>Hidden</Badge>
                  </span>
                  <button
                    type="button"
                    className="btn-sm"
                    onClick={() => void vm.toggleHideSkill(s.skill_id, false)}
                  >
                    Restore
                  </button>
                </div>
              ))
            )}
          </div>
        </details>
      </section>
    </div>
  );
}
