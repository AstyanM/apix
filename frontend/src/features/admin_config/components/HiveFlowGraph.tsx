import { useMemo, useState } from "react";
import { Icon } from "../../../shared/components/Icon";

export interface DepartmentFlow {
  period_week: string;
  source_department_name: string;
  target_department_name: string;
  skill_name: string | null;
  solicitation_count: number;
  resolved_count: number;
  rerouted_count: number;
}

interface HiveFlowGraphProps {
  flows: DepartmentFlow[];
  /** Liste complète des services de l'organisation (permet de repérer les équipes isolées). */
  departmentNames?: string[];
}

interface AggregatedEdge {
  source: string;
  target: string;
  count: number;
  resolved: number;
  rerouted: number;
}

interface Point {
  x: number;
  y: number;
}

/** Retourne les coordonnées (x, y) d'un hexagone dans une disposition équilibrée. */
function computePositions(
  departments: string[],
  hexRadius: number,
): { positions: Map<string, Point>; viewBox: string } {
  const map = new Map<string, Point>();

  if (departments.length === 0) {
    return { positions: map, viewBox: "0 0 400 220" };
  }

  if (departments.length <= 7) {
    // Disposition circulaire harmonieuse autour du centre (idéale pour 2 à 7 services)
    const ringRadius = departments.length <= 3 ? 122 : departments.length <= 5 ? 148 : 168;
    departments.forEach((dept, idx) => {
      if (departments.length === 7 && idx === 0) {
        map.set(dept, { x: 0, y: 0 });
        return;
      }
      const ringCount = departments.length === 7 ? 6 : departments.length;
      const ringIdx = departments.length === 7 ? idx - 1 : idx;
      const angle = (Math.PI * 2 * ringIdx) / ringCount - Math.PI / 2;
      map.set(dept, {
        x: Math.cos(angle) * ringRadius,
        y: Math.sin(angle) * ringRadius * 0.86,
      });
    });
  } else {
    // Grille hexagonale aérée pour les grandes organisations
    const spacing = 88;
    const cols = Math.max(3, Math.ceil(Math.sqrt(departments.length * 1.4)));
    departments.forEach((dept, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      map.set(dept, {
        x: spacing * Math.sqrt(3) * (col + (row % 2) * 0.5),
        y: spacing * 1.55 * row,
      });
    });
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pos of map.values()) {
    minX = Math.min(minX, pos.x - hexRadius);
    maxX = Math.max(maxX, pos.x + hexRadius);
    minY = Math.min(minY, pos.y - hexRadius);
    maxY = Math.max(maxY, pos.y + hexRadius);
  }

  const pad = 46;
  return {
    positions: map,
    viewBox: `${minX - pad} ${minY - pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`,
  };
}

/** Génère un chemin SVG d'hexagone (pointe en haut) aux sommets légèrement arrondis. */
function roundedHexPath(cx: number, cy: number, radius: number, cornerRadius = 7): string {
  const vertices: Point[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    vertices.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }

  const segments: string[] = [];
  for (let i = 0; i < 6; i++) {
    const prev = vertices[(i + 5) % 6];
    const curr = vertices[i];
    const next = vertices[(i + 1) % 6];
    if (!prev || !curr || !next) continue;

    const dPrev = Math.hypot(prev.x - curr.x, prev.y - curr.y) || 1;
    const dNext = Math.hypot(next.x - curr.x, next.y - curr.y) || 1;
    const cr = Math.min(cornerRadius, dPrev * 0.4, dNext * 0.4);

    const ax = curr.x + ((prev.x - curr.x) / dPrev) * cr;
    const ay = curr.y + ((prev.y - curr.y) / dPrev) * cr;
    const bx = curr.x + ((next.x - curr.x) / dNext) * cr;
    const by = curr.y + ((next.y - curr.y) / dNext) * cr;

    segments.push(
      `${i === 0 ? "M" : "L"} ${ax.toFixed(2)} ${ay.toFixed(2)} Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${bx.toFixed(2)} ${by.toFixed(2)}`,
    );
  }
  segments.push("Z");
  return segments.join(" ");
}

/** Découpe un nom de service sur 1 ou 2 lignes lisibles dans une alvéole SVG. */
function splitLabel(label: string, maxChars = 14): string[] {
  const trimmed = label.trim();
  if (trimmed.length <= maxChars) return [trimmed];
  const words = trimmed.split(/\s+/);
  let line1 = "";
  let idx = 0;
  while (idx < words.length) {
    const candidate = line1 ? `${line1} ${words[idx]}` : (words[idx] ?? "");
    if (candidate.length <= maxChars || !line1) {
      line1 = candidate;
      idx += 1;
    } else {
      break;
    }
  }
  const rest = words.slice(idx).join(" ");
  if (!rest) return [line1.slice(0, maxChars - 1) + "…"];
  const line2 = rest.length > maxChars ? `${rest.slice(0, maxChars - 1)}…` : rest;
  return [line1, line2];
}

function escapeCsvCell(value: string | number | null): string {
  const str = value === null ? "" : String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsv(flows: DepartmentFlow[], filename: string): void {
  const header = [
    "semaine",
    "service_source",
    "service_cible",
    "sujet",
    "echanges",
    "resolus",
    "rediriges",
  ];
  const rows = flows.map((f) =>
    [
      f.period_week,
      f.source_department_name,
      f.target_department_name,
      f.skill_name ?? "Général",
      f.solicitation_count,
      f.resolved_count,
      f.rerouted_count,
    ]
      .map(escapeCsvCell)
      .join(","),
  );
  const csvContent = `\uFEFF${[header.join(","), ...rows].join("\n")}\n`;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Carte interactive minimaliste en alvéoles des échanges anonymisés entre services,
 * accompagnée d'un panneau de synthèse épuré et d'un export CSV local.
 */
export function HiveFlowGraph({ flows, departmentNames = [] }: HiveFlowGraphProps) {
  const [skillFilter, setSkillFilter] = useState("Tous");
  const [selectedDept, setSelectedDept] = useState<string | null>(null);
  const [hoveredDept, setHoveredDept] = useState<string | null>(null);

  const departments = useMemo(() => {
    const set = new Set<string>(departmentNames);
    for (const f of flows) {
      set.add(f.source_department_name);
      set.add(f.target_department_name);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "fr"));
  }, [departmentNames, flows]);

  const skillOptions = useMemo(() => {
    const set = new Set<string>();
    for (const f of flows) {
      if (f.skill_name) set.add(f.skill_name);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "fr"));
  }, [flows]);

  const activeSkillFilter =
    skillFilter === "Tous" || skillOptions.includes(skillFilter) ? skillFilter : "Tous";

  const filteredFlows = useMemo(() => {
    if (activeSkillFilter === "Tous") return flows;
    return flows.filter((f) => f.skill_name === activeSkillFilter);
  }, [flows, activeSkillFilter]);

  const aggregated = useMemo<AggregatedEdge[]>(() => {
    const map = new Map<string, AggregatedEdge>();
    for (const f of filteredFlows) {
      const key = `${f.source_department_name}→${f.target_department_name}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += f.solicitation_count;
        existing.resolved += f.resolved_count;
        existing.rerouted += f.rerouted_count;
      } else {
        map.set(key, {
          source: f.source_department_name,
          target: f.target_department_name,
          count: f.solicitation_count,
          resolved: f.resolved_count,
          rerouted: f.rerouted_count,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [filteredFlows]);

  const deptStats = useMemo(() => {
    const stats = new Map<string, { sent: number; received: number; total: number }>();
    for (const dept of departments) {
      stats.set(dept, { sent: 0, received: 0, total: 0 });
    }
    for (const e of aggregated) {
      const s = stats.get(e.source) ?? { sent: 0, received: 0, total: 0 };
      s.sent += e.count;
      s.total += e.count;
      stats.set(e.source, s);

      if (e.target !== e.source) {
        const t = stats.get(e.target) ?? { sent: 0, received: 0, total: 0 };
        t.received += e.count;
        t.total += e.count;
        stats.set(e.target, t);
      } else {
        s.received += e.count;
      }
    }
    return stats;
  }, [departments, aggregated]);

  const totalExchanges = useMemo(
    () => aggregated.reduce((acc, e) => acc + e.count, 0),
    [aggregated],
  );
  const totalResolved = useMemo(
    () => aggregated.reduce((acc, e) => acc + e.resolved, 0),
    [aggregated],
  );
  const resolutionRate = totalExchanges > 0 ? Math.round((totalResolved / totalExchanges) * 100) : 0;

  const siloDepartments = useMemo(
    () => departments.filter((d) => (deptStats.get(d)?.total ?? 0) === 0),
    [departments, deptStats],
  );

  const topTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of filteredFlows) {
      if (!f.skill_name) continue;
      counts.set(f.skill_name, (counts.get(f.skill_name) ?? 0) + f.solicitation_count);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [filteredFlows]);

  const activeSelectedDept =
    selectedDept && departments.includes(selectedDept) ? selectedDept : null;
  const focusDept =
    activeSelectedDept ?? (hoveredDept && departments.includes(hoveredDept) ? hoveredDept : null);

  const connectedToFocus = useMemo(() => {
    if (!focusDept) return new Set<string>();
    const set = new Set<string>([focusDept]);
    for (const e of aggregated) {
      if (e.source === focusDept) set.add(e.target);
      if (e.target === focusDept) set.add(e.source);
    }
    return set;
  }, [focusDept, aggregated]);

  const selectedDeptFlows = useMemo(() => {
    if (!activeSelectedDept) return [];
    return filteredFlows.filter(
      (f) =>
        f.source_department_name === activeSelectedDept ||
        f.target_department_name === activeSelectedDept,
    );
  }, [activeSelectedDept, filteredFlows]);

  const selectedDeptPartners = useMemo(() => {
    if (!activeSelectedDept) return [];
    const map = new Map<string, { partner: string; sent: number; received: number; total: number }>();
    for (const e of aggregated) {
      if (e.source === activeSelectedDept && e.target !== activeSelectedDept) {
        const cur = map.get(e.target) ?? { partner: e.target, sent: 0, received: 0, total: 0 };
        cur.sent += e.count;
        cur.total += e.count;
        map.set(e.target, cur);
      } else if (e.target === activeSelectedDept && e.source !== activeSelectedDept) {
        const cur = map.get(e.source) ?? { partner: e.source, sent: 0, received: 0, total: 0 };
        cur.received += e.count;
        cur.total += e.count;
        map.set(e.source, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [activeSelectedDept, aggregated]);

  const hexRadius = 52;
  const { positions, viewBox } = useMemo(
    () => computePositions(departments, hexRadius),
    [departments],
  );
  const maxEdgeCount = Math.max(1, ...aggregated.map((e) => e.count));

  const exportRows = activeSelectedDept ? selectedDeptFlows : filteredFlows;

  return (
    <div className="stack">
      <div className="hive-toolbar">
        <div className="hive-toolbar-controls">
          <label className="sr-only" htmlFor="hive-skill-filter">
            Filtrer par sujet
          </label>
          <select
            id="hive-skill-filter"
            className="hive-skill-select"
            aria-label="Filtrer par sujet"
            value={activeSkillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
          >
            <option value="Tous">Tous les sujets ({skillOptions.length})</option>
            {skillOptions.map((sk) => (
              <option key={sk} value={sk}>
                {sk}
              </option>
            ))}
          </select>
          {activeSelectedDept ? (
            <button
              type="button"
              className="btn-sm ghost"
              onClick={() => setSelectedDept(null)}
            >
              Afficher tous les services
            </button>
          ) : (
            <small className="muted">Survolez ou cliquez sur une alvéole</small>
          )}
        </div>
        <button
          type="button"
          className="btn-sm"
          disabled={exportRows.length === 0}
          onClick={() =>
            downloadCsv(
              exportRows,
              activeSelectedDept
                ? `apix-echanges-${activeSelectedDept.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`
                : "apix-echanges-services.csv",
            )
          }
        >
          <Icon name="copy" size={14} />
          <span>Exporter en CSV ({exportRows.length})</span>
        </button>
      </div>

      <div className="hive-dashboard">
        {/* Carte SVG minimaliste en alvéoles */}
        <div className="hive-canvas">
          <div className="hive-container">
            <svg
              className="hive-svg"
              viewBox={viewBox}
              role="img"
              aria-label="Carte des échanges entre services"
              onClick={() => setSelectedDept(null)}
            >
              <defs>
                <marker
                  id="hive-arrow-amber"
                  markerUnits="userSpaceOnUse"
                  markerWidth="7"
                  markerHeight="7"
                  refX="5.5"
                  refY="3.5"
                  orient="auto"
                >
                  <path
                    d="M1,1.2 L5.8,3.5 L1,5.8"
                    fill="none"
                    className="hive-arrow-amber"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </marker>
                <marker
                  id="hive-arrow-muted"
                  markerUnits="userSpaceOnUse"
                  markerWidth="7"
                  markerHeight="7"
                  refX="5.5"
                  refY="3.5"
                  orient="auto"
                >
                  <path
                    d="M1,1.2 L5.8,3.5 L1,5.8"
                    fill="none"
                    className="hive-arrow-muted"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </marker>
              </defs>

              {/* Flux orientés entre services */}
              {aggregated.map((edge, idx) => {
                const src = positions.get(edge.source);
                const tgt = positions.get(edge.target);
                if (!src || !tgt) return null;

                const isHighlighted =
                  focusDept === null || edge.source === focusDept || edge.target === focusDept;
                const isPrimary =
                  focusDept !== null
                    ? isHighlighted
                    : edge.count >= Math.max(2, maxEdgeCount * 0.55);

                const strokeWidth = 1.25 + (edge.count / maxEdgeCount) * 1.45;
                const edgeClass = isPrimary ? "hive-edge-primary" : "hive-edge-muted";
                const marker = isPrimary ? "url(#hive-arrow-amber)" : "url(#hive-arrow-muted)";
                const showBadge = focusDept === null ? true : isHighlighted;

                if (edge.source === edge.target) {
                  const loopY = src.y - hexRadius;
                  return (
                    <g
                      key={`${edge.source}-${edge.target}-${idx}`}
                      className={isHighlighted ? undefined : "hive-edge-dimmed"}
                    >
                      <path
                        d={`M ${(src.x - 11).toFixed(1)} ${(loopY + 4).toFixed(1)} C ${(src.x - 24).toFixed(1)} ${(loopY - 22).toFixed(1)}, ${(src.x + 24).toFixed(1)} ${(loopY - 22).toFixed(1)}, ${(src.x + 11).toFixed(1)} ${(loopY + 4).toFixed(1)}`}
                        className={`hive-edge-path ${edgeClass}`}
                        strokeWidth={strokeWidth}
                        markerEnd={marker}
                      />
                      <title>{`Interne ${edge.source} : ${edge.count} échange(s), ${edge.resolved} résolu(s)`}</title>
                    </g>
                  );
                }

                const dx = tgt.x - src.x;
                const dy = tgt.y - src.y;
                const dist = Math.max(1, Math.hypot(dx, dy));
                const ux = dx / dist;
                const uy = dy / dist;
                const edgeOffset = Math.min(hexRadius + 2, dist * 0.34);
                const startX = src.x + ux * edgeOffset;
                const startY = src.y + uy * edgeOffset;
                const endX = tgt.x - ux * (edgeOffset + 5);
                const endY = tgt.y - uy * (edgeOffset + 5);

                // Courbure légère pour séparer proprement les allers-retours
                const nx = -uy;
                const ny = ux;
                const curve = Math.min(24, dist * 0.13);
                const ctrlX = (startX + endX) / 2 + nx * curve;
                const ctrlY = (startY + endY) / 2 + ny * curve;
                const labelX = 0.25 * startX + 0.5 * ctrlX + 0.25 * endX;
                const labelY = 0.25 * startY + 0.5 * ctrlY + 0.25 * endY;

                return (
                  <g
                    key={`${edge.source}-${edge.target}-${idx}`}
                    className={isHighlighted ? undefined : "hive-edge-dimmed"}
                  >
                    <path
                      d={`M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`}
                      className={`hive-edge-path ${edgeClass}`}
                      strokeWidth={strokeWidth}
                      markerEnd={marker}
                    />
                    {showBadge ? (
                      <>
                        <rect
                          x={(labelX - 11).toFixed(1)}
                          y={(labelY - 7.5).toFixed(1)}
                          width="22"
                          height="15"
                          rx="7.5"
                          className={`hive-edge-pill-bg ${edgeClass}`}
                        />
                        <text
                          x={labelX.toFixed(1)}
                          y={(labelY + 3).toFixed(1)}
                          textAnchor="middle"
                          className="hive-edge-pill-text"
                        >
                          {edge.count}
                        </text>
                      </>
                    ) : null}
                    <title>{`${edge.source} → ${edge.target} : ${edge.count} échange(s), ${edge.resolved} résolu(s)`}</title>
                  </g>
                );
              })}

              {/* Alvéoles des services */}
              {departments.map((dept) => {
                const pos = positions.get(dept);
                if (!pos) return null;
                const stat = deptStats.get(dept) ?? { sent: 0, received: 0, total: 0 };
                const isSilo = stat.total === 0;
                const isSelected = activeSelectedDept === dept;
                const isDimmed = focusDept !== null && !connectedToFocus.has(dept);

                const hexPath = roundedHexPath(pos.x, pos.y, hexRadius - 3, 7);
                const haloPath = roundedHexPath(pos.x, pos.y, hexRadius + 3, 9);
                const lines = splitLabel(dept);

                return (
                  <g
                    key={dept}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={`${dept}, ${stat.total} échanges`}
                    className={`hive-hex ${isSilo ? "hive-hex-silo" : ""} ${isSelected ? "hive-hex-selected" : ""} ${isDimmed ? "hive-hex-dimmed" : ""}`.trim()}
                    onMouseEnter={() => setHoveredDept(dept)}
                    onMouseLeave={() => setHoveredDept((cur) => (cur === dept ? null : cur))}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedDept((cur) => (cur === dept ? null : dept));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedDept((cur) => (cur === dept ? null : dept));
                      }
                    }}
                  >
                    {isSelected ? <path d={haloPath} className="hive-hex-halo" /> : null}
                    <path d={hexPath} className="hive-hex-shape" />
                    {!isSilo ? (
                      <circle cx={pos.x} cy={pos.y - 31} r="2.2" className="hive-hex-dot" />
                    ) : null}
                    <text
                      x={pos.x}
                      y={lines.length === 1 ? pos.y - 2 : pos.y - 9}
                      textAnchor="middle"
                      className="hive-hex-title"
                    >
                      {lines.map((line, lIdx) => (
                        <tspan key={lIdx} x={pos.x} dy={lIdx === 0 ? 0 : 11.5}>
                          {line}
                        </tspan>
                      ))}
                    </text>
                    <text
                      x={pos.x}
                      y={pos.y + (lines.length === 1 ? 16 : 20)}
                      textAnchor="middle"
                      className="hive-hex-meta"
                    >
                      {isSilo
                        ? "Aucun échange"
                        : `${stat.total} échange${stat.total > 1 ? "s" : ""}`}
                    </text>
                    <title>
                      {dept} : {stat.sent} envoyé(s), {stat.received} reçu(s)
                    </title>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="hive-legend" aria-hidden="true">
            <span className="hive-legend-item">
              <span className="hive-legend-swatch hive-legend-line" />
              Flux actif
            </span>
            <span className="hive-legend-item">
              <span className="hive-legend-swatch hive-legend-active" />
              Service actif
            </span>
            <span className="hive-legend-item">
              <span className="hive-legend-swatch hive-legend-silo" />
              Sans échange
            </span>
          </div>
        </div>

        {/* Panneau de synthèse épuré */}
        <aside className="hive-insights" aria-label="Synthèse des échanges">
          <div className="hive-kpis">
            <div className="hive-kpi-box">
              <span className="hive-kpi-value">{totalExchanges}</span>
              <span className="hive-kpi-label">Échanges</span>
            </div>
            <div className="hive-kpi-box">
              <span className="hive-kpi-value">
                {totalExchanges > 0 ? `${resolutionRate} %` : "-"}
              </span>
              <span className="hive-kpi-label">Résolus</span>
            </div>
            <div className="hive-kpi-box">
              <span className="hive-kpi-value">{aggregated.length}</span>
              <span className="hive-kpi-label">Lien(s) actif(s)</span>
            </div>
          </div>

          <div className="hive-section">
            {activeSelectedDept ? (
              <div className="stack-sm">
                <div className="row-between">
                  <strong>{activeSelectedDept}</strong>
                  <small className="mono muted">
                    {deptStats.get(activeSelectedDept)?.sent ?? 0} env. ·{" "}
                    {deptStats.get(activeSelectedDept)?.received ?? 0} reç.
                  </small>
                </div>
                {selectedDeptPartners.length === 0 ? (
                  <small className="muted">
                    Aucun échange avec un autre service sur ce filtre.
                  </small>
                ) : (
                  <div className="hive-collab-list">
                    <small className="muted">Principaux services partenaires</small>
                    {selectedDeptPartners.slice(0, 4).map((p) => (
                      <div key={p.partner} className="hive-collab-row">
                        <div className="row-between">
                          <span className="hive-collab-name">{p.partner}</span>
                          <span className="mono hive-collab-count">{p.total}</span>
                        </div>
                        <progress
                          className="apix-progress apix-progress-amber hive-progress"
                          value={p.total}
                          max={Math.max(1, selectedDeptPartners[0]?.total ?? 1)}
                        />
                        <small className="muted">
                          {p.sent} envoyé(s) · {p.received} reçu(s)
                        </small>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="stack-sm">
                <small className="hive-section-title">Collaborations les plus actives</small>
                {aggregated.length === 0 ? (
                  <small className="muted">Aucun échange enregistré sur ce filtre.</small>
                ) : (
                  <div className="hive-collab-list">
                    {aggregated.slice(0, 3).map((e) => {
                      const rate = e.count > 0 ? Math.round((e.resolved / e.count) * 100) : 0;
                      return (
                        <div key={`${e.source}-${e.target}`} className="hive-collab-row">
                          <div className="row-between">
                            <span className="hive-collab-name">
                              {e.source} → {e.target}
                            </span>
                            <span className="mono hive-collab-count">{e.count}</span>
                          </div>
                          <progress
                            className="apix-progress apix-progress-amber hive-progress"
                            value={e.count}
                            max={maxEdgeCount}
                          />
                          <small className="muted">{rate} % résolus</small>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {topTopics.length > 0 ? (
            <div className="hive-section stack-xs">
              <small className="hive-section-title">Sujets les plus demandés</small>
              <div className="hive-topics">
                {topTopics.map(([topic, count]) => (
                  <button
                    key={topic}
                    type="button"
                    className={`hive-topic-chip ${activeSkillFilter === topic ? "hive-topic-chip-active" : ""}`.trim()}
                    onClick={() =>
                      setSkillFilter((cur) => (cur === topic ? "Tous" : topic))
                    }
                  >
                    <span>{topic}</span>
                    <span className="mono">{count}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {siloDepartments.length > 0 ? (
            <div className="hive-section hive-silo-note">
              <small className="hive-silo-title">
                Services sans échange ({siloDepartments.length})
              </small>
              <small className="muted">{siloDepartments.join(", ")}</small>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
