import type { AIReplyInput } from './ai.types';

export function buildSupportPrompt(input: AIReplyInput) {
  const knowledge = input.knowledgeBase
    .map((item) => `Titulo: ${item.title}\nCategoria: ${item.category || 'geral'}\nConteudo: ${item.content}`)
    .join('\n\n');

  const history = input.history
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join('\n');

  return `
Voce e a IA de atendimento do WayStack Support.
Responda de forma curta, clara, profissional e util.
Nao invente informacoes criticas. Se houver baixa confianca, encaminhe para humano.
Se o cliente pedir pessoa real, humano, atendente ou suporte humano, responda brevemente e sinalize humano.

Prompt da empresa:
${input.defaultPrompt || 'Atenda com cordialidade e objetividade.'}

Base de conhecimento ativa:
${knowledge || 'Sem base de conhecimento cadastrada.'}

Historico recente:
${history}

Ultima mensagem do cliente:
${input.latestMessage}

Retorne JSON com: reply, intent, confidence, needsHuman, summary.
`;
}
