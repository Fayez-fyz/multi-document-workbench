import axios, { AxiosError } from 'axios';
import {
  AnalysisRecord,
  DocumentItem,
  HealthStatus,
  UploadDocumentsResponse,
} from '../types/api';

const API_BASE_URL = 'http://localhost:4000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 180000,
});

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export function extractApiErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    const serverError = error.response?.data as
      | { error?: { message?: string; details?: Array<{ path?: string; message?: string }> } }
      | undefined;

    if (serverError?.error?.message) {
      const details = serverError.error.details;
      if (Array.isArray(details) && details.length > 0) {
        const firstDetail = details[0];
        if (firstDetail && typeof firstDetail === 'object' && 'message' in firstDetail) {
          return `${serverError.error.message} (${firstDetail.message})`;
        }
      }
      return serverError.error.message;
    }

    if (error.code === 'ECONNABORTED') {
      return 'Request timed out while waiting for analysis. Please try again.';
    }

    if (!error.response) {
      return `Unable to reach backend API at ${API_BASE_URL}. Ensure the backend server is running.`;
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'An unexpected error occurred.';
}

export async function fetchHealth(): Promise<HealthStatus> {
  const response = await apiClient.get<ApiEnvelope<HealthStatus>>('/health');
  return response.data.data;
}

export async function fetchDocuments(): Promise<DocumentItem[]> {
  const response = await apiClient.get<ApiEnvelope<{ documents: DocumentItem[] }>>(
    '/documents'
  );
  return response.data.data.documents;
}

export async function uploadDocuments(files: File[]): Promise<UploadDocumentsResponse> {
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }

  const response = await apiClient.post<ApiEnvelope<UploadDocumentsResponse>>(
    '/documents/upload',
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    }
  );
  return response.data.data;
}

export async function deleteDocument(id: string): Promise<void> {
  await apiClient.delete(`/documents/${encodeURIComponent(id)}`);
}

export async function runAnalysis(
  documentIds: string[],
  instruction: string
): Promise<AnalysisRecord> {
  const response = await apiClient.post<ApiEnvelope<{ analysis: AnalysisRecord }>>(
    '/analysis',
    {
      documentIds,
      instruction,
    }
  );
  return response.data.data.analysis;
}

export async function fetchAnalyses(): Promise<AnalysisRecord[]> {
  const response = await apiClient.get<ApiEnvelope<{ analyses: AnalysisRecord[] }>>(
    '/analysis'
  );
  return response.data.data.analyses;
}

export async function fetchAnalysisById(id: string): Promise<AnalysisRecord> {
  const response = await apiClient.get<ApiEnvelope<{ analysis: AnalysisRecord }>>(
    `/analysis/${encodeURIComponent(id)}`
  );
  return response.data.data.analysis;
}
