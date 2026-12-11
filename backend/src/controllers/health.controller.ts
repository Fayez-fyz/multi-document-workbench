import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { getActiveAiProviderInfo } from '../services/llm/llm.factory';

export async function healthCheckController(_req: Request, res: Response): Promise<void> {
  let databaseConnected = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    databaseConnected = true;
  } catch {
    databaseConnected = false;
  }

  const aiProvider = getActiveAiProviderInfo();
  const status = databaseConnected ? 'ok' : 'degraded';

  res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    data: {
      status,
      database: databaseConnected ? 'connected' : 'disconnected',
      aiProvider,
      timestamp: new Date().toISOString(),
    },
  });
}
