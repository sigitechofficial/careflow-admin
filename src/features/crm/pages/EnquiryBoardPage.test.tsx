import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const { mutate, requestMutate, reopenMutate, toastApiError, state } = vi.hoisted(() => ({
  mutate: vi.fn(),
  requestMutate: vi.fn(),
  reopenMutate: vi.fn(),
  toastApiError: vi.fn(),
  state: { denied: new Set<string>(), stage: "NEW", onboarding: null as unknown },
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({
    children,
    to: _to,
    params: _params,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    to: string;
    params: unknown;
  }) => <a {...rest}>{children}</a>,
}));
vi.mock("@/features/auth/store", () => ({
  useAuthStore: (pick: (s: { can: (p: string) => boolean }) => unknown) =>
    pick({ can: (p: string) => !state.denied.has(p) }),
}));
vi.mock("@/shared/lib/toast", () => ({
  toastApiError,
  toastSuccess: vi.fn(),
}));
vi.mock("@/features/crm/components/CrmSectionLayout", () => ({
  CrmSectionLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/features/locations/hooks/useGlobalLocationScope", () => ({
  useGlobalLocationScope: () => ({ locationId: null }),
}));
vi.mock("@/features/crm/hooks/useCrm", () => ({
  useEnquiries: () => ({ data: [{ ...enquiry, stage: state.stage, onboarding: state.onboarding }], isLoading: false }),
  useEnquiryOwners: () => ({ data: [] }),
  useMoveAnyEnquiry: () => ({ mutate, isPending: false }),
  useReopenEnquiry: () => ({ mutate: reopenMutate, isPending: false }),
  useRequestEnquiryConversion: () => ({ mutate: requestMutate, isPending: false }),
}));

import EnquiryBoardPage from "@/features/crm/pages/EnquiryBoardPage";

const enquiry = {
  id: "e1",
  kind: "ENQUIRY",
  referenceNumber: "ENQ-2026-0001",
  firstName: "Jo",
  lastName: "Bloggs",
  stage: "NEW",
  source: "SELF",
  urgency: "ROUTINE",
  ownerId: null,
  ownerName: null,
  locationName: null,
  nextFollowUpAt: null,
  stageChangedAt: "2026-11-01T00:00:00.000Z",
};

const dataTransfer = { setData: vi.fn(), effectAllowed: "", dropEffect: "" };

function dragTo(stage: string) {
  fireEvent.dragStart(screen.getByTestId("crm-card-e1"), { dataTransfer });
  const column = screen.getByTestId(`crm-column-${stage}`);
  fireEvent.dragOver(column, { dataTransfer });
  fireEvent.drop(column, { dataTransfer });
}

describe("EnquiryBoardPage drag and drop", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.denied = new Set();
    state.stage = "NEW";
  });

  it("moves a card dropped on another column", () => {
    render(<EnquiryBoardPage />);
    dragTo("CONTACTED");
    expect(mutate).toHaveBeenCalledWith(
      { id: "e1", stage: "CONTACTED" },
      expect.anything(),
    );
  });

  it("asks for a reason before moving a card to Lost", () => {
    render(<EnquiryBoardPage />);
    dragTo("LOST");
    expect(mutate).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { name: "Mark as lost — Jo Bloggs" }),
    ).toBeInTheDocument();
    const confirm = screen.getByRole("button", { name: "Confirm lost" });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Why was it lost? (required)"), {
      target: { value: "PRICE" },
    });
    fireEvent.click(confirm);
    expect(mutate).toHaveBeenCalledWith(
      { id: "e1", stage: "LOST", lostReasonCode: "PRICE", lostReason: undefined },
      expect.anything(),
    );
  });

  it("RP-05: shows the server's reason when a move is refused", () => {
    state.stage = "WON";
    mutate.mockImplementationOnce((_body, opts) => opts.onError(new Error("This enquiry became a service user, so its stage no longer changes.")));
    render(<EnquiryBoardPage />);
    dragTo("OFFER");
    expect(mutate).toHaveBeenCalledWith({ id: "e1", stage: "OFFER" }, expect.anything());
    expect(toastApiError).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/no longer changes/) }), "Move refused");
  });

  it("RP-05: without permission to create people, a drop on Won asks for conversion instead of moving", () => {
    state.denied = new Set(["service_users.create"]);
    render(<EnquiryBoardPage />);
    dragTo("WON");
    expect(mutate).not.toHaveBeenCalled();
    expect(screen.getByTestId("request-conversion-dialog")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Note for them/), { target: { value: "Accepted by phone" } });
    fireEvent.click(screen.getByTestId("request-conversion-submit"));
    expect(requestMutate).toHaveBeenCalledWith({ id: "e1", note: "Accepted by phone" }, expect.anything());
  });

  it("RP-05: a lost card dropped on an open column asks a manager to reopen it with a reason", () => {
    state.stage = "LOST";
    render(<EnquiryBoardPage />);
    dragTo("CONTACTED");
    expect(mutate).not.toHaveBeenCalled();
    const submit = screen.getByTestId("reopen-enquiry-submit");
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Why is it being reopened/), { target: { value: "Family rang back and wants care" } });
    fireEvent.click(submit);
    expect(reopenMutate).toHaveBeenCalledWith({ id: "e1", stage: "CONTACTED", reason: "Family rang back and wants care" }, expect.anything());
  });

  it("RP-16: a Won card shows the person's onboarding stage and what holds them", () => {
    state.stage = "WON";
    state.onboarding = { stage: "FUNDING", stageLabel: "Funding", complete: false, blocker: "Funding: No funding line", daysInStage: 3 };
    render(<EnquiryBoardPage />);
    const chip = screen.getByTestId("crm-card-onboarding-e1");
    expect(chip).toHaveTextContent("Onboarding: Funding · 3d");
    expect(chip).toHaveAttribute("title", "Funding: No funding line");
    state.onboarding = null;
  });
});
