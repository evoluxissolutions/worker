import { detectHumanRequest, classifyIntent } from '@/modules/ai/ai.service';

export function detectIntent(message: string) {
  return classifyIntent(message);
}

export function shouldTransferToHuman(message: string, confidence = 0.8) {
  return detectHumanRequest(message) || confidence < 0.5;
}

export function shouldSendOutOfHoursMessage(now = new Date()) {
  const hour = now.getHours();
  const day = now.getDay();
  return day === 0 || day === 6 || hour < 9 || hour >= 18;
}

export function shouldTriggerSatisfactionSurvey(status: string) {
  return status === 'FINISHED';
}

export function applyAutoTags(intent: string) {
  const tagsByIntent: Record<string, string[]> = {
    sales: ['vendas'],
    support: ['suporte'],
    financial: ['financeiro'],
    human_request: ['humano']
  };

  return tagsByIntent[intent] || [];
}

export function shouldNotifyAttendant(intent: string, assignedToId?: string | null) {
  return !assignedToId && ['human_request', 'support', 'financial'].includes(intent);
}

export function shouldReopenConversation(latestMessage: string) {
  return latestMessage.trim().length > 0;
}
