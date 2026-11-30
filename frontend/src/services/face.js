import api from "./api";

export const getFaceStatus = () => api.get("/face/status/").then((r) => r.data);

export const enrollFace = (blobs) => {
  const form = new FormData();
  blobs.forEach((blob, i) => form.append("images", blob, `frame${i}.jpg`));
  form.append("consent", "true");
  return api
    .post("/face/enroll/", form, { headers: { "Content-Type": "multipart/form-data" } })
    .then((r) => r.data);
};
