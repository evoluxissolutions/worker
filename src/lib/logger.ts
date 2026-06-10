type LogContext = Record<string, unknown>;

function serializeContext(context?: LogContext) {
  if (!context) return '';
  return ` ${JSON.stringify(context)}`;
}

export const logger = {
  info(message: string, context?: LogContext) {
    console.info(`[info] ${message}${serializeContext(context)}`);
  },
  warn(message: string, context?: LogContext) {
    console.warn(`[warn] ${message}${serializeContext(context)}`);
  },
  error(message: string, context?: LogContext) {
    console.error(`[error] ${message}${serializeContext(context)}`);
  }
};
