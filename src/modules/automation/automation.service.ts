import { prisma } from '@/lib/prisma';
import type { AutomationPipelineInput, AutomationPipelineResult } from './automation.types';
import {
  applyAutoTags,
  detectIntent,
  shouldNotifyAttendant,
  shouldReopenConversation,
  shouldSendOutOfHoursMessage,
  shouldTransferToHuman,
  shouldTriggerSatisfactionSurvey
} from './automation.rules';

export async function runAutomationPipeline(
  input: AutomationPipelineInput
): Promise<AutomationPipelineResult> {
  const intent = detectIntent(input.latestMessage);
  const transfer = shouldTransferToHuman(input.latestMessage);
  const tags = applyAutoTags(intent);

  const result: AutomationPipelineResult = {
    intent,
    shouldTransferToHuman: transfer,
    shouldSendOutOfHoursMessage: shouldSendOutOfHoursMessage(),
    shouldTriggerSatisfactionSurvey: shouldTriggerSatisfactionSurvey(''),
    shouldNotifyAttendant: shouldNotifyAttendant(intent, input.assignedToId),
    shouldReopenConversation: shouldReopenConversation(input.latestMessage),
    tags
  };

  await prisma.automationLog.create({
    data: {
      companyId: input.companyId,
      conversationId: input.conversationId,
      event: 'message.pipeline',
      status: 'processed',
      payload: result
    }
  });

  return result;
}
