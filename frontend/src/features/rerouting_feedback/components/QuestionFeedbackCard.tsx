import { useState } from "react";
import { Badge } from "../../../shared/components/Badge";
import { Icon } from "../../../shared/components/Icon";
import { SafeLink } from "../../../shared/components/SafeLink";
import { formatDate, questionStatusLabel } from "../../../shared/services/formatters";
import type { Question, QuestionDetail, UserDirectoryItem } from "../../../shared/types/api";
import { RerouteChain } from "./RerouteChain";

interface QuestionFeedbackCardProps {
  question: Question;
  detail?: QuestionDetail;
  isAuthor: boolean;
  canReroute: boolean;
  directory: UserDirectoryItem[];
  onLoadDetail: (id: string) => void;
  onVote: (id: string, isUseful: boolean) => void;
  onResolve: (
    id: string,
    status: "resolved" | "unresolved" | "unknown",
    notes: string,
    linksRaw: string,
    attachmentRef: string,
  ) => void;
  onReroute: (id: string, toUserId: string, reason: string) => void;
}

export function QuestionFeedbackCard({
  question,
  detail,
  isAuthor,
  canReroute,
  directory,
  onLoadDetail,
  onVote,
  onResolve,
  onReroute,
}: QuestionFeedbackCardProps) {
  const [showResolve, setShowResolve] = useState(false);
  const [showReroute, setShowReroute] = useState(false);

  const [status, setStatus] = useState<"resolved" | "unresolved" | "unknown">(
    question.status === "open" ? "resolved" : question.status,
  );
  const [notes, setNotes] = useState(question.resolution_notes ?? "");
  const [linksRaw, setLinksRaw] = useState(question.resolution_links.join("\n"));
  const [attachmentRef, setAttachmentRef] = useState(question.resolution_attachment_ref ?? "");

  const [toUserId, setToUserId] = useState("");
  const [rerouteReason, setRerouteReason] = useState("");

  const candidates = directory.filter((u) => u.id !== question.final_referent_id);

  return (
    <article className="card stack-sm">
      <div className="row-between-top">
        <h3>{question.question_text}</h3>
        <div className="row">
          {question.visibility === "restricted" ? (
            <Badge tone="danger">
              <Icon name="lock" size={12} />
              <span>
                Restricted
                {question.allowed_group_codes.length > 0
                  ? ` (${question.allowed_group_codes.join(", ")})`
                  : ""}
              </span>
            </Badge>
          ) : null}
          {question.is_private_ephemeral ? <Badge tone="warn">Private</Badge> : null}
          <Badge tone={question.status === "resolved" ? "ok" : "warn"}>
            {questionStatusLabel(question.status)}
          </Badge>
          {question.is_expired ? <Badge tone="danger">Expired</Badge> : null}
          {question.is_temporary && !question.is_expired ? (
            <Badge tone="warn">Expires {formatDate(question.expires_at)}</Badge>
          ) : null}
        </div>
      </div>

      <small className="muted">
        Requester: {question.author_name ?? "-"} · Current referent:{" "}
        <strong>{question.final_referent_name ?? "-"}</strong> · Created{" "}
        {formatDate(question.created_at)} · Usefulness: {question.usefulness_score}
        {question.reroute_count > 0 ? ` · ${question.reroute_count} reroute(s)` : ""}
      </small>

      {question.resolution_notes || question.resolution_links.length > 0 ? (
        <blockquote className="resolution-quote stack-xs">
          <small className="muted">
            <strong>Resolution summary</strong>
          </small>
          {question.resolution_notes ? <p className="mb-0">{question.resolution_notes}</p> : null}
          {question.resolution_links.length > 0 ? (
            <ul className="clean-list">
              {question.resolution_links.map((lnk) => (
                <li key={lnk}>
                  <SafeLink href={lnk} />
                </li>
              ))}
            </ul>
          ) : null}
          {question.resolution_attachment_ref ? (
            <small className="muted">
              Attachment: <span className="mono">{question.resolution_attachment_ref}</span>
            </small>
          ) : null}
        </blockquote>
      ) : null}

      <div className="row-between">
        <div className="row">
          {isAuthor ? (
            <button
              type="button"
              className="ok btn-sm"
              onClick={() => {
                setShowReroute(false);
                setShowResolve((v) => !v);
              }}
            >
              <Icon name="check" size={14} />
              <span>
                {showResolve
                  ? "Close resolution"
                  : question.status === "resolved"
                    ? "Edit summary"
                    : "Mark resolved"}
              </span>
            </button>
          ) : null}

          {canReroute ? (
            <button
              type="button"
              className={!isAuthor ? "primary btn-sm" : "btn-sm"}
              onClick={() => {
                setShowResolve(false);
                setShowReroute((v) => !v);
              }}
            >
              <Icon name="reroute" size={14} />
              <span>
                {showReroute
                  ? "Cancel"
                  : isAuthor
                    ? "Wrong referent"
                    : "Reroute to a colleague"}
              </span>
            </button>
          ) : null}

          {question.reroute_count > 0 ? (
            <button type="button" className="btn-sm ghost" onClick={() => onLoadDetail(question.id)}>
              View rerouting ({question.reroute_count})
            </button>
          ) : null}
        </div>

        {/* No self-voting; clicking again removes the vote */}
        {!isAuthor ? (
          <div className="row">
            <button
              type="button"
              aria-pressed={question.my_vote === true}
              title={
                question.my_vote === true
                  ? "Click again to remove your vote"
                  : "Mark as useful"
              }
              className={question.my_vote === true ? "primary btn-sm" : "btn-sm"}
              onClick={() => onVote(question.id, true)}
            >
              <Icon name="thumbs-up" size={13} />
              <span>Useful</span>
            </button>
            <button
              type="button"
              aria-pressed={question.my_vote === false}
              title={
                question.my_vote === false
                  ? "Click again to remove your vote"
                  : "Mark as not useful"
              }
              className={question.my_vote === false ? "danger btn-sm" : "btn-sm"}
              onClick={() => onVote(question.id, false)}
            >
              <Icon name="thumbs-down" size={13} />
              <span>Not useful</span>
            </button>
          </div>
        ) : null}
      </div>

      {detail && detail.reroutes.length > 0 ? (
        <RerouteChain
          reroutes={detail.reroutes}
          finalReferentName={question.final_referent_name}
          departmentByUserId={Object.fromEntries(
            directory.map((u) => [u.id, u.department_name]),
          )}
        />
      ) : null}

      {showResolve && isAuthor ? (
        <form
          className="card-muted stack-sm"
          onSubmit={(e) => {
            e.preventDefault();
            onResolve(question.id, status, notes, linksRaw, attachmentRef);
            setShowResolve(false);
          }}
        >
          <strong>Close question (author only, summary optional)</strong>
          <label className="field">
            <span>Status</span>
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "resolved" | "unresolved" | "unknown")
              }
            >
              <option value="resolved">Resolved</option>
              <option value="unresolved">Unresolved</option>
              <option value="unknown">Unknown</option>
            </select>
          </label>
          <label className="field">
            <span>Free-form summary (optional, not automatically reprocessed)</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="A few helpful notes for the next colleague…"
            />
          </label>
          <label className="field">
            <span>Related links (one per line, https:// only)</span>
            <textarea
              rows={2}
              value={linksRaw}
              onChange={(e) => setLinksRaw(e.target.value)}
              placeholder="https://gitlab.internal/..."
            />
          </label>
          <label className="field">
            <span>Attachment / screenshot reference (optional)</span>
            <input
              type="text"
              value={attachmentRef}
              onChange={(e) => setAttachmentRef(e.target.value)}
              placeholder="e.g. procedure-mtls-v2.pdf"
            />
          </label>
          <div className="row">
            <button type="submit" className="primary btn-sm">
              Save resolution
            </button>
            <button type="button" className="btn-sm" onClick={() => setShowResolve(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {showReroute && canReroute ? (
        <form
          className="card-muted stack-sm"
          onSubmit={(e) => {
            e.preventDefault();
            onReroute(question.id, toUserId, rerouteReason);
            setShowReroute(false);
            setToUserId("");
            setRerouteReason("");
          }}
        >
          <strong>Reroute to the right referent</strong>
          <label className="field">
            <span>New referent</span>
            <select value={toUserId} onChange={(e) => setToUserId(e.target.value)} required>
              <option value="">Choose a colleague…</option>
              {candidates.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} · {u.job_title ?? u.role} ({u.department_name})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Reroute reason (optional)</span>
            <input
              type="text"
              value={rerouteReason}
              onChange={(e) => setRerouteReason(e.target.value)}
              placeholder="e.g. Handled by the PKI team"
            />
          </label>
          <div className="row">
            <button type="submit" className="primary btn-sm">
              Confirm reroute
            </button>
            <button type="button" className="btn-sm" onClick={() => setShowReroute(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </article>
  );
}
