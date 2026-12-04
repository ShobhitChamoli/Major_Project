import axios from 'axios';

export const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Persists edited or patched source code into the project's backend workspace.
 * Uses PUT /files/content and falls back to POST /ingest/files for older server instances.
 */
export async function persistProjectFile(projectId: string, filePath: string, content: string): Promise<void> {
  if (!projectId || projectId.startsWith('proj-') || projectId.length <= 10) {
    return;
  }
  try {
    await api.put(`/projects/${projectId}/files/content`, { path: filePath, content });
  } catch {
    try {
      const formData = new FormData();
      const baseName = filePath.split('/').pop() || 'main.py';
      formData.append('files', new Blob([content], { type: 'text/plain' }), baseName);
      await api.post(`/projects/${projectId}/ingest/files`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } catch {
      // Ignore network/offline errors; localStorage cache remains updated
    }
  }
}
