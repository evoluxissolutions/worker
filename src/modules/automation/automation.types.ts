export type AutomationPipelineInput = {
  companyId: string;
  conversationId: string;
  latestMessage: string;
  aiEnabled: boolean;
  assignedToId?: string | null;
};

export type AutomationPipelineResult = {
  intent: string;
  shouldTransferToHuman: boolean;
  shouldSendOutOfHoursMessage: boolean;
  shouldTriggerSatisfactionSurvey: boolean;
  shouldNotifyAttendant: boolean;
  shouldReopenConversation: boolean;
  tags: string[];
};
