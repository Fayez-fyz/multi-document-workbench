import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { getActiveAiProviderInfo } from './services/llm/llm.factory';

const app = createApp();

const server = app.listen(env.PORT, () => {
  const providerInfo = getActiveAiProviderInfo();
  console.log(
    `[Server] Multi-Document Intelligence Workbench API listening on http://localhost:${env.PORT}`
  );
  console.log(
    `[AI] Active provider: ${providerInfo.provider} (${providerInfo.modelName}) | configured: ${providerInfo.configured}`
  );
});

async function shutdown(signal: string): Promise<void> {
  console.log(`[Server] Received ${signal}. Closing server gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
