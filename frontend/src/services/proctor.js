import api from "./api";

export const listSessions = (status) =>
  api.get("/proctor/sessions/", { params: status ? { status } : {} }).then((r) => r.data);

export const getSession = (id) => api.get(`/proctor/sessions/${id}/`).then((r) => r.data);

export const getEvents = (id) => api.get(`/proctor/sessions/${id}/events/`).then((r) => r.data);

export const reviewEvent = (eventId, status, note) =>
  api
    .post(`/proctor/events/${eventId}/review/`, { status, note: note || "" })
    .then((r) => r.data);

export const snapshotUrl = (sessionId) => `/proctor/sessions/${sessionId}/snapshot/`;
export const evidenceUrl = (evidenceId) => `/proctor/evidence/${evidenceId}/`;

export const setExamProfile = (examId, profile) =>
  api.post(`/proctor/exams/${examId}/profile/`, { profile }).then((r) => r.data);

export const getExamAnalytics = (examId) =>
  api.get(`/proctor/exams/${examId}/analytics/`).then((r) => r.data);
