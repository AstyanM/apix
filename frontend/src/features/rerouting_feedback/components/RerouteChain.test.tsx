import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RerouteStep } from "../../../shared/types/api";
import { RerouteChain } from "./RerouteChain";

const sampleReroutes: RerouteStep[] = [
  {
    id: "r1",
    step_order: 1,
    from_user_id: "u1",
    from_user_name: "Karim Hadj",
    to_user_id: "u2",
    to_user_name: "Nadia Benali",
    redirected_by_name: null,
    reason: "géré côté PKI",
    created_at: "2026-01-01T10:00:00Z",
  },
  {
    id: "r2",
    step_order: 2,
    from_user_id: "u2",
    from_user_name: "Nadia Benali",
    to_user_id: "u3",
    to_user_name: "Julien Mercier",
    redirected_by_name: null,
    reason: "pilote HSM",
    created_at: "2026-01-01T11:00:00Z",
  },
];

describe("RerouteChain", () => {
  it("renders the stepper with all names and the saved rebounds badge", () => {
    render(
      <RerouteChain
        reroutes={sampleReroutes}
        finalReferentName="Julien Mercier"
        departmentByUserId={{ u1: "Infra", u2: "Cyber", u3: "PKI" }}
      />,
    );
    expect(screen.getByText("Karim Hadj")).toBeInTheDocument();
    expect(screen.getByText("Nadia Benali")).toBeInTheDocument();
    expect(screen.getByText("Julien Mercier")).toBeInTheDocument();
    // 3 steps → 1 hop saved (steps.length - 2 = 1)
    expect(screen.getByText(/−1 hop saved/)).toBeInTheDocument();
    // Ensure arrows are interleaved between steps (step, arrow, step, arrow, step)
    const chain = screen.getByRole("list", { name: "Rerouting chain" });
    const classes = Array.from(chain.children).map((el) => el.className);
    expect(classes).toEqual([
      "reroute-step",
      "reroute-arrow",
      "reroute-step",
      "reroute-arrow",
      "reroute-step",
    ]);
  });

  it("avoids displaying -0 for a single-hop reroute", () => {
    render(<RerouteChain reroutes={sampleReroutes.slice(0, 1)} finalReferentName="Nadia Benali" />);
    expect(screen.queryByText(/−0/)).not.toBeInTheDocument();
    expect(screen.getByText(/1 reroute remembered/)).toBeInTheDocument();
  });

  it("renders nothing when there are no reroutes", () => {
    const { container } = render(<RerouteChain reroutes={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
