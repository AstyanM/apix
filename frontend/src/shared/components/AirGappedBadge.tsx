import { useOnlineStatus } from "../hooks/useOnlineStatus";

export interface SearchLatencyMetrics {
  lastSearchMs: number | null;
  candidatesEvaluated: number | null;
  questionsAnalyzed: number | null;
}

interface AirGappedBadgeProps {
  /** Titre de l'application lu depuis la configuration. */
  appTitle?: string;
}

/**
 * Pastille discrète en pied de sidebar indiquant le fonctionnement local / hors-ligne.
 */
export function AirGappedBadge({ appTitle = "Apix" }: AirGappedBadgeProps) {
  const online = useOnlineStatus();

  return (
    <div className="air-gapped-badge" role="status" aria-live="polite">
      <span className="air-gapped-text">
        <span
          className={`air-gapped-dot ${online ? "air-gapped-dot-online" : "air-gapped-dot-offline"}`}
          aria-hidden="true"
        />
        {online ? (
          <span>Local mode active</span>
        ) : (
          <strong className="air-gapped-offline-label">
            Offline: {appTitle} remains operational
          </strong>
        )}
      </span>
    </div>
  );
}
