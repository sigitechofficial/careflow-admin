import { LearningSectionLayout } from '@/features/learning/components/LearningSectionLayout'
import { LearningDashboardPanel } from '@/features/learning/components/LearningDashboardPanel'

export default function LearningDashboardPage() {
  return (
    <LearningSectionLayout
      title="Learning dashboard"
      description="Monitor carer training, deadlines and outstanding actions."
      testId="learning-dashboard-page"
      bare
    >
      <LearningDashboardPanel />
    </LearningSectionLayout>
  )
}
