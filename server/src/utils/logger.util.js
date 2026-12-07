const formatTimestamp = () => new Date().toISOString();

export const logger = {
  info(message, meta = null) {
    if (meta) {
      console.log(`[${formatTimestamp()}] [INFO] ${message}`, meta);
    } else {
      console.log(`[${formatTimestamp()}] [INFO] ${message}`);
    }
  },
  warn(message, meta = null) {
    if (meta) {
      console.warn(`[${formatTimestamp()}] [WARN] ${message}`, meta);
    } else {
      console.warn(`[${formatTimestamp()}] [WARN] ${message}`);
    }
  },
  error(message, meta = null) {
    if (meta) {
      console.error(`[${formatTimestamp()}] [ERROR] ${message}`, meta);
    } else {
      console.error(`[${formatTimestamp()}] [ERROR] ${message}`);
    }
  },
};