import { useEffect, useRef } from "react";
import { useAuth } from "../../../app/providers/AuthProvider";
import { useRuntimeConfig } from "../../../app/providers/RuntimeConfigProvider";
import { Alert } from "../../../shared/components/Alert";
import { Badge } from "../../../shared/components/Badge";
import { SkeletonList } from "../../../shared/components/Skeleton";
import { useToast } from "../../../shared/components/ToastProvider";
import { handleTablistKeyDown } from "../../../shared/hooks/useTablistKeys";
import {
  formatDate,
  questionStatusLabel,
  urgencyLabel,
} from "../../../shared/services/formatters";
import { QuestionFeedbackCard } from "../components/QuestionFeedbackCard";
import { useFeedback, type FeedbackTab } from "../hooks/useFeedback";

const FEEDBACK_TABS: readonly FeedbackTab[] = ["mine", "targeted", "solicitations"];

export function FeedbackPage() {
  const { user } = useAuth();
  const config = useRuntimeConfig();
  const fb = useFeedback();
  const { push } = useToast();
  const lastNoticeRef = useRef<string | null>(null);

  useEffect(() => {
    if (fb.notice && fb.notice !== lastNoticeRef.current) {
      lastNoticeRef.current = fb.notice;
      push(fb.notice, "ok");
    } else if (!fb.notice) {
      lastNoticeRef.current = null;
    }
  }, [fb.notice, push]);

  if (!user) return null;

  const openMineCount = fb.myQuestions.filter((q) => q.status === "open").length;
  const targetedCount = fb.targetedQuestions.length;
  const resolvedCount = new Set(
    [...fb.myQuestions, ...fb.targetedQuestions]
      .filter((q) => q.status === "resolved")
      .map((q) => q.id),
  ).size;

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>My exchanges</h1>
          <p className="page-subtitle">
            Track your questions, add a short summary once resolved, or reroute a colleague to the
            right person.
          </p>
        </div>
      </header>

      <section className="grid-3" aria-label="Personal exchange summary">
        <div className="card-kpi">
          <span className="card-kpi-label">Open to close</span>
          <span className="card-kpi-value">{openMineCount}</span>
        </div>
        <div className="card-kpi">
          <span className="card-kpi-label">Addressed to me</span>
          <span className="card-kpi-value">{targetedCount}</span>
        </div>
        <div className="card-kpi">
          <span className="card-kpi-label">Resolved</span>
          <span className="card-kpi-value">{resolvedCount}</span>
        </div>
      </section>

      <div
        className="tabs"
        role="tablist"
        aria-label="Exchange views"
        onKeyDown={(e) => handleTablistKeyDown(e, FEEDBACK_TABS, fb.tab, fb.setTab)}
      >
        <button
          type="button"
          role="tab"
          aria-selected={fb.tab === "mine"}
          onClick={() => fb.setTab("mine")}
        >
          My asked questions ({fb.myQuestions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={fb.tab === "targeted"}
          onClick={() => fb.setTab("targeted")}
        >
          Addressed to me ({fb.targetedQuestions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={fb.tab === "solicitations"}
          onClick={() => fb.setTab("solicitations")}
        >
          History ({fb.solicitations.length})
        </button>
      </div>

      {fb.error ? <Alert tone="error">{fb.error}</Alert> : null}

      {fb.loading ? (
        <SkeletonList count={3} label="Loading your exchanges…" />
      ) : fb.tab === "mine" ? (
        fb.myQuestions.length === 0 ? (
          <p className="card-muted muted">You have not asked any questions yet.</p>
        ) : (
          fb.myQuestions.map((q) => (
            <QuestionFeedbackCard
              key={q.id}
              question={q}
              detail={fb.detailsById[q.id]}
              isAuthor={q.author_id === user.id}
              canReroute={true}
              directory={fb.directory}
              onLoadDetail={(id) => void fb.loadDetail(id)}
              onVote={(id, val) => void fb.vote(id, val)}
              onResolve={(id, st, n, l, a) => void fb.resolve(id, st, n, l, a)}
              onReroute={(id, to, r) => void fb.reroute(id, to, r)}
            />
          ))
        )
      ) : fb.tab === "targeted" ? (
        fb.targetedQuestions.length === 0 ? (
          <p className="card-muted muted">No questions are currently assigned to you.</p>
        ) : (
          fb.targetedQuestions.map((q) => (
            <QuestionFeedbackCard
              key={q.id}
              question={q}
              detail={fb.detailsById[q.id]}
              isAuthor={q.author_id === user.id}
              canReroute={true}
              directory={fb.directory}
              onLoadDetail={(id) => void fb.loadDetail(id)}
              onVote={(id, val) => void fb.vote(id, val)}
              onResolve={(id, st, n, l, a) => void fb.resolve(id, st, n, l, a)}
              onReroute={(id, to, r) => void fb.reroute(id, to, r)}
            />
          ))
        )
      ) : (
        <div className="stack-sm">
          <Alert tone="info">
            Names are automatically anonymized after{" "}
            <strong>{config.solicitation_nominative_ttl_days} days</strong> (GDPR / Works Council).
          </Alert>
          <div className="card card-compact table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Direction</th>
                  <th>Peer</th>
                  <th>Topic</th>
                  <th>Priority</th>
                  <th>Channel</th>
                  <th>Status</th>
                  <th>Useful?</th>
                </tr>
              </thead>
              <tbody>
                {fb.solicitations.map((sol) => (
                  <tr key={sol.id}>
                    <td className="mono">{formatDate(sol.created_at)}</td>
                    <td>
                      <Badge tone={sol.direction === "sent" ? "info" : "neutral"}>
                        {sol.direction === "sent" ? "Sent" : "Received"}
                      </Badge>
                    </td>
                    <td>
                      {sol.direction === "sent"
                        ? (sol.target_name ?? "Anonymized")
                        : (sol.requester_name ?? "Anonymized")}
                    </td>
                    <td>{sol.question_text ?? "Direct outreach"}</td>
                    <td>{urgencyLabel(sol.urgency_level)}</td>
                    <td className="mono">{sol.channel}</td>
                    <td>{questionStatusLabel(sol.status)}</td>
                    <td>
                      {sol.direction === "sent" ? (
                        <div className="row">
                          <button
                            type="button"
                            className={sol.was_useful === true ? "primary btn-sm" : "btn-sm"}
                            onClick={() => void fb.rateSolicitation(sol.id, true)}
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            className={sol.was_useful === false ? "danger btn-sm" : "btn-sm"}
                            onClick={() => void fb.rateSolicitation(sol.id, false)}
                          >
                            No
                          </button>
                        </div>
                      ) : sol.was_useful === null ? (
                        "-"
                      ) : sol.was_useful ? (
                        "Yes"
                      ) : (
                        "No"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
