// Chamadas do painel administrativo (contrato: docs/arquitetura/openapi.yaml, tag Painel). Só o superuser usa.
import { api } from '../../lib/api.js';
import { buildQuery, PAGE_SIZE } from './admin-format.js';

export const listAdminUsers = () => api.get('/admin/users');
export const createAdminUser = (body) => api.post('/admin/users', body);
export const updateAdminUser = (id, body) => api.put(`/admin/users/${id}`, body);
export const deleteAdminUser = (id) => api.del(`/admin/users/${id}`);
export const listAdminStudents = (busca) => api.get(`/admin/students${buildQuery({ busca })}`);
export const deleteAdminStudent = (id, confirmacao) => api.del(`/admin/students/${id}`, { confirmacao });
export const resetAdminUserPassword = (id) => api.post(`/admin/users/${id}/reset-password`);
export const unlockAdminUser = (id) => api.post(`/admin/users/${id}/unlock`);
export const getAdminHealth = () => api.get('/admin/health');
export const getAdminMonitor = () => api.get('/admin/monitor');
export const runAdminBackup = () => api.post('/backup/run');

export const listAdminAudit = (filters, offset) => api.get(`/admin/audit${buildQuery({ ...filters, limit: PAGE_SIZE, offset })}`);
export const listAdminErrors = (filters, offset) => api.get(`/admin/errors${buildQuery({ ...filters, limit: PAGE_SIZE, offset })}`);
