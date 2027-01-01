export type {
  Organization,
  User,
  Membership,
  SocialAccount,
  Campaign,
  Publication,
  PublicationMetric,
  Contact,
  Interaction,
  InteractionAnalysis,
  Opportunity,
  Task,
  AIInsight,
  SectorTemplate,
  MembershipRole,
  SocialPlatform,
  SocialAccountStatus,
  PublicationFormat,
  PublicationStatus,
  PublicationObjective,
  CampaignStatus,
  ContactStatus,
  LeadTemperature,
  InteractionChannel,
  InteractionType,
  InteractionDirection,
  Intent,
  Sentiment,
  Urgency,
  OpportunityStage,
  TaskStatus,
  AIInsightType,
} from "../generated/prisma/client"

export type ApiResponse<T> = {
  data: T
  error?: never
} | {
  data?: never
  error: string
}

export type PaginatedResponse<T> = {
  data: T[]
  total: number
  page: number
  pageSize: number
}
