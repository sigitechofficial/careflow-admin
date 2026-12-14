export const initialAssessmentKeys = {
  all: () => ['initial-assessment'] as const,
  templateDefault: () => [...initialAssessmentKeys.all(), 'template-default'] as const,
  template: (templateId: string) =>
    [...initialAssessmentKeys.all(), 'template', templateId] as const,
  submissions: (serviceUserId: string) =>
    [...initialAssessmentKeys.all(), 'submissions', serviceUserId] as const,
  acceptedCarePlans: (serviceUserId: string) =>
    [...initialAssessmentKeys.submissions(serviceUserId), 'accepted-care-plans'] as const,
  loneWorkerFacts: (serviceUserId: string) =>
    [...initialAssessmentKeys.submissions(serviceUserId), 'lone-worker-facts'] as const,
  submission: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submissions(serviceUserId), submissionId] as const,
  answers: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'answers'] as const,
  riskSummary: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'risk-summary'] as const,
  carePlanTriggers: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'care-plan-triggers'] as const,
  validate: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'validate'] as const,
  reviewCheck: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'review-check'] as const,
  actions: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'actions'] as const,
  attachments: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'attachments'] as const,
  transcription: (serviceUserId: string, submissionId: string, jobId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'transcription', jobId] as const,
  riskRecords: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'risk-records'] as const,
  summary: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'summary'] as const,
  clinical: (serviceUserId: string, submissionId: string) =>
    [...initialAssessmentKeys.submission(serviceUserId, submissionId), 'clinical'] as const,
  agencySettings: () => [...initialAssessmentKeys.all(), 'agency-settings'] as const,
  reviewQueue: (overdueActionsOnly?: boolean, locationId?: string) =>
    [
      ...initialAssessmentKeys.all(),
      'review-queue',
      overdueActionsOnly ?? false,
      locationId ?? '',
    ] as const,
  list: (params: {
    view: string
    sort: string
    search: string
    locationId: string
    startedByRole: string
    page: number
  }) => [...initialAssessmentKeys.all(), 'list', params] as const,
}
