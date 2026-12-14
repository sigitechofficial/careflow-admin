import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { navigate, preAdmit, setPayer, setReason, state } = vi.hoisted(() => ({
  setPayer: vi.fn(),
  setReason: vi.fn(),
  navigate: vi.fn(),

  preAdmit: vi.fn(),
  state: {
    enquiry: {} as Record<string, unknown>,
    detail: {} as Record<string, unknown>,
    su: undefined as Record<string, unknown> | undefined,
  },
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  useParams: () => ({ enquiryId: "e1", quotationId: "q1", versionId: "v1" }),
}));
vi.mock("@/features/auth/store", () => ({
  useAuthStore: (pick: (s: { can: () => boolean }) => unknown) =>
    pick({ can: () => true }),
}));
vi.mock("@/features/crm/components/CrmSectionLayout", () => ({
  CrmSectionLayout: ({
    title,
    children,
  }: {
    title: string;
    children: React.ReactNode;
  }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));
vi.mock("@/features/crm/components/quote-editor/QuoteReviewPanels", () => ({
  PendingFunding: () => null,
}));
vi.mock("@/features/crm/hooks/useCrm", () => ({
  useEnquiry: () => ({ data: state.enquiry, isLoading: false }),
  useCreateEnquiryPreAdmission: () => ({ mutate: preAdmit, isPending: false }),
  useLinkEnquiryServiceUser: () => ({ mutate: vi.fn(), isPending: false }),
  useEnquiryPossiblePeople: () => ({ data: undefined }),
}));
vi.mock("@/features/service-users/hooks/useServiceUser", () => ({
  useServiceUser: () => ({ data: state.su, isLoading: false }),
}));
// RP-10: the page launches the one conversion dialog (tested on its own).
vi.mock("@/features/crm/components/ConvertEnquiryDialog", () => ({
  ConvertEnquiryDialog: ({ open, quotationVersionId }: { open: boolean; quotationVersionId?: string }) =>
    open ? <div data-testid="convert-dialog">convert from {quotationVersionId}</div> : null,
}));
vi.mock("@/features/crm/hooks/useQuotations", () => ({
  useQuoteVersion: () => ({ data: state.detail, isLoading: false }),
  useQuoteAction: () => ({ mutate: vi.fn(), isPending: false }),
  useSetQuoteClientPayer: () => ({ mutate: setPayer, isPending: false }),
  useRecordQuoteClientPaysReason: () => ({ mutate: setReason, isPending: false }),
}));

import QuoteServiceUserPage from "@/features/crm/pages/QuoteServiceUserPage";

const enquiry = {
  id: "e1",
  referenceNumber: "ENQ-2026-0001",
  firstName: "Jo",
  lastName: "Bloggs",
  stage: "QUOTED",
  locationId: "loc-1",
  locationName: "Leeds",
  dateOfBirth: null,
  addressLine: "1 High St",
  postcode: "LS1 1AA",
  fundingTypeId: "f1",
  fundingTypeName: "Private",
  contactName: "Ann Bloggs",
  contactPhone: "0700",
  contactEmail: null,
  convertedServiceUserId: null,
};
const detail = {
  id: "v1",
  quotationId: "q1",
  status: "ACCEPTED",
  label: "EQ-2026-0001 V1",
  totals: { weekly: 350, clientWeeklyLiability: 210 },
  proposedStartDate: "2026-11-09",
  agreementReceivedAt: null,
  convertedVisitPlanId: null,
  fundings: [
    {
      id: "f1",
      payerType: "LOCAL_AUTHORITY",
      payerName: "Croydon Council",
      method: "FIXED",
      amount: 140,
      status: "CONFIRMED",
      weeklyAmount: 140,
    },
  ],
  prerequisites: [
    { key: "assessment", label: "Assessment", done: true, detail: "Completed" },
    { key: "funding", label: "Funding", done: true, detail: "Private client" },
    {
      key: "agreement",
      label: "Signed agreement",
      done: false,
      detail: "Not received",
    },
  ],
};

describe("QuoteServiceUserPage (accepted quote → active service user)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.enquiry = { ...enquiry };
    state.detail = { ...detail };
    state.su = undefined;
  });

  it("lists what is missing and opens the conversion from this accepted version", async () => {
    render(<QuoteServiceUserPage />);
    expect(
      screen.getByRole("heading", { name: "Create service user — Jo Bloggs" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("su-check-dob")).toHaveTextContent("Missing");
    expect(screen.getByTestId("su-check-agreement")).toHaveTextContent(
      "Missing",
    );
    expect(screen.getByTestId("su-check-branch")).not.toHaveTextContent(
      "Needed",
    );
    // Details only the service user record holds are listed too.
    expect(screen.getByTestId("su-check-gp")).toHaveTextContent(
      "adding it makes a Pre-admission record",
    );
    expect(screen.getByTestId("su-check-contact")).not.toHaveTextContent(
      "Missing",
    );
    expect(screen.getByTestId("su-missing-summary")).toHaveTextContent(
      "11 things still missing",
    );
    // Each funder's weekly amount and share, and what is left for the client.
    expect(screen.getByTestId("su-payer-f1")).toHaveTextContent(
      "Croydon Council",
    );
    expect(screen.getByTestId("su-payer-f1")).toHaveTextContent(
      "£140.00 / week",
    );
    expect(screen.getByTestId("su-payer-f1")).toHaveTextContent("40%");
    expect(screen.getByTestId("su-payer-client")).toHaveTextContent(
      "£210.00 / week",
    );
    expect(screen.getByTestId("su-payer-client")).toHaveTextContent("60%");

    // A gap on the enquiry opens the enquiry form on that field, and saving comes back here.
    await userEvent.click(
      within(screen.getByTestId("su-check-dob")).getByRole("button", {
        name: "Add on enquiry",
      }),
    );
    expect(navigate).toHaveBeenCalledWith({
      to: "/crm/$enquiryId/edit",
      params: { enquiryId: "e1" },
      search: {
        focus: "Date of birth",
        returnTo: "/crm/e1/quotes/q1/v1/service-user",
      },
    });

    // A detail only the record holds makes a Pre-admission record, then opens its profile field.
    preAdmit.mockImplementation(
      (_: unknown, opts: { onSuccess: (r: unknown) => void }) =>
        opts.onSuccess({ serviceUserId: "su-new" }),
    );
    await userEvent.click(
      within(screen.getByTestId("su-check-gp")).getByRole("button", {
        name: "Add on profile",
      }),
    );
    expect(navigate).toHaveBeenCalledWith({
      to: "/service-users/$serviceUserId/profile",
      params: { serviceUserId: "su-new" },
      search: { tab: "contacts", focus: "GP Details" },
    });

    await userEvent.click(screen.getByTestId("su-create-button"));
    expect(screen.getByTestId("convert-dialog")).toHaveTextContent("convert from v1");
  });

  it("needs a branch first; a Pre-admission record is converted, not made active here", () => {
    state.enquiry = {
      ...enquiry,
      locationId: null,
      locationName: null,
      convertedServiceUserId: "su-pre",
    };
    render(<QuoteServiceUserPage />);
    expect(screen.getByTestId("su-check-branch")).toHaveTextContent("Needed");
    expect(screen.getByTestId("su-create-button")).toHaveTextContent(
      "Convert to service user",
    );
    expect(screen.getByTestId("su-create-button")).toBeDisabled();
  });
});

describe("QuoteServiceUserPage with a service user record", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.enquiry = {
      ...enquiry,
      convertedServiceUserId: "su-1",
      stage: "WON",
    };
    state.detail = { ...detail };
    state.su = {
      id: "su-1",
      dateOfBirth: "1941-06-02",
      title: { id: "t", name: "Mrs", code: "MRS" },
      gender: null,
      nhsNumber: "485 777 3456",
      location: { id: "loc-1", name: "Leeds" },
      address: null,
      contacts: [
        {
          id: "c1",
          firstName: "Dr",
          lastName: "Shah",
          isEmergencyContact: false,
          relationshipType: { id: "r", name: "GP", code: "GP" },
        },
      ],
      fundingType: null,
      careType: null,
      keyWorker: null,
      serviceStartDate: null,
    };
  });

  it("checks the record itself and links each gap to the profile tab", async () => {
    render(<QuoteServiceUserPage />);
    expect(screen.getByTestId("su-check-title")).toHaveTextContent("Mrs");
    expect(screen.getByTestId("su-check-gp")).toHaveTextContent("Dr Shah");
    expect(screen.getByTestId("su-check-gender")).toHaveTextContent("Missing");
    // The enquiry's contact is not on the record, so family is still missing there.
    expect(screen.getByTestId("su-check-contact")).toHaveTextContent("Missing");
    await userEvent.click(
      within(screen.getByTestId("su-check-emergency")).getByRole("button", {
        name: "Add on profile",
      }),
    );
    // Opens the profile tab on the field where it is added.
    expect(navigate).toHaveBeenCalledWith({
      to: "/service-users/$serviceUserId/profile",
      params: { serviceUserId: "su-1" },
      search: { tab: "contacts", focus: "Personal Contacts" },
    });
  });

  it("RP-10: the funding row goes to the person's Funding tab when funding is not done", async () => {
    state.detail = {
      ...detail,
      prerequisites: detail.prerequisites.map((p: { key: string }) => (p.key === "funding" ? { ...p, done: false, detail: "No funding line" } : p)),
    };
    render(<QuoteServiceUserPage />);
    await userEvent.click(screen.getByRole("button", { name: /Open Funding/ }));
    expect(navigate).toHaveBeenCalledWith({
      to: "/service-users/$serviceUserId/profile",
      params: { serviceUserId: "su-1" },
      search: { tab: "funding" },
    });
  });
});

describe("QuoteServiceUserPage — funding row with funding pending on the quote (RP-10)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.enquiry = { ...enquiry };
    state.su = undefined;
  });

  it("points to confirming the quote's pending funding", async () => {
    state.detail = {
      ...detail,
      fundings: [{ ...detail.fundings[0], status: "PENDING_APPROVAL" }],
      prerequisites: detail.prerequisites.map((p: { key: string }) => (p.key === "funding" ? { ...p, done: false, detail: "1 funding allocation(s) pending approval" } : p)),
    };
    const scroll = vi.fn();
    render(<QuoteServiceUserPage />);
    const target = document.getElementById("quote-pending-funding");
    expect(target).not.toBeNull();
    target!.scrollIntoView = scroll;
    await userEvent.click(screen.getByRole("button", { name: /Confirm funding/ }));
    expect(scroll).toHaveBeenCalled();
  });
});

describe('QuoteServiceUserPage — who pays and funding type (RP-19 follow-up)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.enquiry = { ...enquiry, kind: 'REFERRAL', contactName: 'Priya Shah' };
    state.su = undefined;
  });

  it('asks for the payer of the client share and blocks creating until it is recorded', async () => {
    state.detail = {
      ...detail,
      clientPayer: { name: null, relationship: null, email: null, phone: null, addressLine1: null, addressLine2: null, town: null, postcode: null },
      suggestedClientPayer: null,
      billingReadiness: {
        ready: false,
        clientShare: true,
        blockers: [{ code: 'CLIENT_PAYER_MISSING', message: 'The client pays part of the care, but who pays is not recorded: name of the person or family who pays.', missing: ['name of the person or family who pays'] }],
      },
    };
    render(<QuoteServiceUserPage />);
    // RP-56: the referrer (the enquiry contact on a referral) is never the family / next of kin.
    expect(screen.getByTestId('su-check-contact')).toHaveTextContent('Missing');
    expect(screen.getByTestId('su-check-contact')).not.toHaveTextContent('Priya Shah');
    expect(screen.getByTestId('su-check-payer')).toHaveTextContent('Missing');
    // The referrer is never offered as the payer.
    expect(screen.queryByText(/Use the enquiry contact/)).not.toBeInTheDocument();
    expect(screen.getByTestId('su-create-button')).toBeDisabled();
    expect(screen.getAllByText(/who pays is not recorded/).length).toBeGreaterThan(0);
    await userEvent.click(within(screen.getByTestId('su-check-payer')).getByRole('button', { name: 'Record who pays' }));
    expect(screen.getByRole('dialog', { name: 'Who pays the client share' })).toBeInTheDocument();
  });

  it('shows the recorded payer and lets the service user be created', () => {
    state.detail = {
      ...detail,
      clientPayer: { name: 'David Hughes', relationship: 'Son', email: 'd@example.test', phone: null, addressLine1: '5 Oak Road', addressLine2: null, town: 'Ashford', postcode: 'TN23 1AB' },
      suggestedClientPayer: null,
      billingReadiness: { ready: true, clientShare: true, blockers: [] },
    };
    render(<QuoteServiceUserPage />);
    expect(screen.getByTestId('su-check-payer')).toHaveTextContent('David Hughes (Son)');
    expect(screen.getByTestId('su-check-payer')).toHaveTextContent('5 Oak Road, TN23 1AB');
    expect(screen.getByTestId('su-create-button')).not.toBeDisabled();
  });

  it('flags a council-funded referral quoted with no council payer until the funder is added or a reason is recorded', async () => {
    state.enquiry = { ...enquiry, kind: 'REFERRAL', fundingTypeName: 'Local authority — spot purchase' };
    state.detail = {
      ...detail,
      fundings: [],
      clientPayer: { name: 'Margaret Okafor', relationship: 'Self', email: null, phone: '0700', addressLine1: '1 High St', addressLine2: null, town: null, postcode: 'LS1 1AA' },
      suggestedClientPayer: null,
      clientPaysReason: null,
      billingReadiness: {
        ready: false,
        clientShare: true,
        thirdPartyExpected: true,
        clientPaysReason: null,
        blockers: [{ code: 'FUNDING_TYPE_MISMATCH', message: 'The funding type is Local authority — spot purchase, but the quote has no council, NHS or other funder, so the client would be billed for all of the care.' }],
      },
    };
    render(<QuoteServiceUserPage />);
    expect(screen.getByTestId('su-check-funding-match')).toHaveTextContent('Missing');
    expect(screen.getByTestId('su-check-funding-match')).toHaveTextContent('Local authority — spot purchase');
    expect(screen.getByTestId('quote-funding-mismatch')).toBeInTheDocument();
    expect(screen.getByTestId('su-create-button')).toBeDisabled();
    await userEvent.click(within(screen.getByTestId('su-check-funding-match')).getByRole('button', { name: 'Record why the client pays' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Reason' }), 'Over the capital threshold until reassessed');
    await userEvent.click(screen.getByRole('button', { name: 'Record reason' }));
    expect(setReason).toHaveBeenCalledWith('Over the capital threshold until reassessed', expect.anything());
  });
});
