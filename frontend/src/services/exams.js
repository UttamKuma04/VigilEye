import api from "./api";

export const listExams = () => api.get("/exams/").then((r) => r.data);
export const getExam = (id) => api.get(`/exams/${id}/`).then((r) => r.data);
export const startExam = (id) => api.post(`/exams/${id}/start/`).then((r) => r.data);
export const getSession = (sessionId) =>
  api.get(`/sessions/${sessionId}/`).then((r) => r.data);
export const saveAnswer = (sessionId, question, selected_option, time_on_question_ms) =>
  api
    .put(`/sessions/${sessionId}/answers/`, { question, selected_option, time_on_question_ms })
    .then((r) => r.data);
export const getAnswers = (sessionId) =>
  api.get(`/sessions/${sessionId}/answers/`).then((r) => r.data);
export const submitExam = (sessionId) =>
  api.post(`/sessions/${sessionId}/submit/`).then((r) => r.data);
export const getResult = (sessionId) =>
  api.get(`/sessions/${sessionId}/result/`).then((r) => r.data);
export const getIntegrityReport = (sessionId) =>
  api.get(`/sessions/${sessionId}/integrity-report/`).then((r) => r.data);
export const explainEvent = (eventId, text) =>
  api.post(`/events/${eventId}/explain/`, { text }).then((r) => r.data);
