import { Alert } from "../../../shared/components/Alert";
import { Badge, type BadgeTone } from "../../../shared/components/Badge";
import { Icon } from "../../../shared/components/Icon";
import { formatDate, formatPercent } from "../../../shared/services/formatters";
import type { SimilarityCheckResponse } from "../../../shared/types/api";
import { HexRadarSvg } from "./HexRadarSvg";

interface SimilarityRadarProps {
  similarity: SimilarityCheckResponse | null;
  loading: boolean;
  duplicateThreshold: number;
  synergyThreshold: number;
  onInspect: (id: string) => void;
}

function getRadarStatus(
  loading: boolean,
  similarity: SimilarityCheckResponse | null,
): { label: string; tone: BadgeTone } {
  if (loading) return { label: "Analyzing…", tone: "info" };
  if (!similarity) return { label: "Waiting for input", tone: "neutral" };
  if (similarity.duplicates.length > 0) return { label: "Probable duplicate", tone: "danger" };
  if (similarity.synergies.length > 0) return { label: "Synergy detected", tone: "warn" };
  return { label: "Clear path", tone: "ok" };
}

/** Sticky real-time side panel displaying duplicates (> 85%) and synergies (70–85%). */
export function SimilarityRadar({
  similarity,
  loading,
  duplicateThreshold,
  synergyThreshold,
  onInspect,
}: SimilarityRadarProps) {
  const status = getRadarStatus(loading, similarity);

  return (
    <aside
      className="card stack-sm radar-sticky"
      aria-label="Real-time duplicate & synergy radar"
      aria-live="polite"
    >
      <div className="row-between">
        <h3>Duplicate &amp; synergy radar</h3>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      <small className="muted">
        Automatic scan across active and archived projects. Duplicate: &gt;{" "}
        {formatPercent(duplicateThreshold)} · Synergy: {formatPercent(synergyThreshold)} to{" "}
        {formatPercent(duplicateThreshold)}.
      </small>

      {similarity && (similarity.duplicates.length > 0 || similarity.synergies.length > 0) ? (
        <div className="stack-xs">
          <HexRadarSvg
            duplicates={similarity.duplicates}
            synergies={similarity.synergies}
            duplicateThreshold={duplicateThreshold}
            synergyThreshold={synergyThreshold}
            onInspect={onInspect}
          />
          <div className="row-center">
            <small className="muted">
              <span className="legend-dot-danger">●</span> &gt;{formatPercent(duplicateThreshold)}{" "}
              duplicate · <span className="legend-dot-amber">●</span>{" "}
              {formatPercent(synergyThreshold)}–{formatPercent(duplicateThreshold)} synergy
            </small>
          </div>
        </div>
      ) : null}

      {!loading && !similarity ? (
        <p className="card-muted muted mb-0">
          Start typing a title and summary to detect related initiatives.
        </p>
      ) : null}

      {similarity && similarity.duplicates.length === 0 && similarity.synergies.length === 0 ? (
        <Alert tone="ok">
          No duplicates or strong synergies detected among projects accessible to you.
        </Alert>
      ) : null}

      {similarity && similarity.duplicates.length > 0 ? (
        <div className="stack-sm">
          <strong className="text-danger">
            Probable duplicates ({similarity.duplicates.length})
          </strong>
          {similarity.duplicates.map((m) => (
            <div key={m.initiative_id} className="card-muted stack-xs">
              <div className="row-between-top">
                <strong>{m.title}</strong>
                <Badge tone="danger">{formatPercent(m.similarity_score)}</Badge>
              </div>
              {m.status === "archived" ? (
                <Badge tone="danger">
                  <Icon name="alert" size={12} />
                  <span>Previously attempted &amp; abandoned (see reason)</span>
                </Badge>
              ) : null}
              <small className="muted">
                {m.status_label} · {m.department_name} · Author: {m.created_by_name} (
                {formatDate(m.created_at)})
              </small>
              <p className="mb-0">{m.public_summary}</p>
              {m.archive_reason ? (
                <small className="text-danger">Archive reason: {m.archive_reason}</small>
              ) : null}
              <div>
                <button
                  type="button"
                  className="btn-sm"
                  onClick={() => onInspect(m.initiative_id)}
                >
                  View details
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {similarity && similarity.synergies.length > 0 ? (
        <div className="stack-sm">
          <strong className="text-warn">
            Potential synergies ({similarity.synergies.length})
          </strong>
          {similarity.synergies.map((m) => (
            <div key={m.initiative_id} className="card-muted stack-xs">
              <div className="row-between-top">
                <strong>{m.title}</strong>
                <Badge tone="warn">{formatPercent(m.similarity_score)}</Badge>
              </div>
              <small className="muted">
                {m.status_label} · {m.department_name} · Author: {m.created_by_name}
              </small>
              <p className="mb-0">{m.public_summary}</p>
              <div>
                <button
                  type="button"
                  className="btn-sm"
                  onClick={() => onInspect(m.initiative_id)}
                >
                  View details
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </aside>
  );
}
