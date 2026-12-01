// Filter transient libsignal Signal session renegotiation noise (auto-recovered by Baileys retry receipts)
const _origConsoleError = console.error.bind(console);
console.error = (...args) => {
  const first = String(args[0] ?? "");
  if (
    first.includes("Failed to decrypt message with any known session") ||
    first.includes("Session error:Error: Bad MAC") ||
    first.includes("Session error: Error: Bad MAC")
  ) {
    return;
  }
  _origConsoleError(...args);
};

process.on('uncaughtException', (err) => {
  console.warn('[SERVER SAFEGUARD] Uncaught Exception:', err && err.message ? err.message : err);
});

process.on('unhandledRejection', (reason) => {
  console.warn('[SERVER SAFEGUARD] Unhandled Rejection:', reason && reason.message ? reason.message : reason);
});

import { startServer } from './src/server/appServer';
import { gracefulShutdownAllBots } from './src/server/botEngine';

let isShuttingDown = false;
async function handleShutdownSignal(signal: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`[SERVER] Received ${signal}. Flushing WhatsApp sessions & closing sockets gracefully...`);
  try {
    await Promise.race([
      gracefulShutdownAllBots(),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);
  } catch {}
  process.exit(0);
}

process.on('SIGTERM', () => {
  void handleShutdownSignal('SIGTERM');
});
process.on('SIGINT', () => {
  void handleShutdownSignal('SIGINT');
});

startServer().catch((err) => {
  console.error('Fatal Server Error:', err);
});
