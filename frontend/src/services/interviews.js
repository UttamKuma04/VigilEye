import api from "./api";

export const KINDS = {
  THEORY: "Theory",
  CODING: "Coding",
  SYSTEM_DESIGN: "System design",
};

export const DIFFICULTIES = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };

/** "Backend Developer at Acme", or whichever half they gave. */
export function jobName({ job_title, company }) {
  return job_title && company ? `${job_title} at ${company}` : job_title || company || "";
}

const url = (id, action = "") => `/interviews/${id}/${action}`;

export async function getInterviewOptions() {
  return (await api.get("/interviews/options/")).data;
}

export async function listInterviews() {
  return (await api.get("/interviews/")).data;
}

export async function startInterview(payload) {
  return (await api.post("/interviews/", payload)).data;
}

export async function getInterview(id) {
  return (await api.get(url(id))).data;
}

export async function sendAnswer(id, payload) {
  return (await api.post(url(id, "answer/"), payload)).data;
}

export async function skipQuestion(id, lastMessageId) {
  return (await api.post(url(id, "skip/"), { last_message_id: lastMessageId })).data;
}

/**
 * Ends the interview and waits for the report. Safe to call again if it fails.
 * A long interview is marked a few answers per request; `onProgress` gets
 * { marked, asked } after each.
 */
export async function finishInterview(id, onProgress) {
  for (;;) {
    const { status, data } = await api.post(url(id, "finish/"));
    if (status !== 202) return data;
    onProgress?.(data);
  }
}

export async function getInterviewReport(id) {
  return (await api.get(url(id, "report/"))).data;
}

/** Address and token for a live voice call; rejects with 503 when there is none. */
export async function openVoiceCall(id) {
  return (await api.post(url(id, "voice/"))).data;
}

export async function getMessageAudio(id, messageId) {
  const { data } = await api.get(url(id, `messages/${messageId}/audio/`), {
    responseType: "blob",
  });
  return data;
}
