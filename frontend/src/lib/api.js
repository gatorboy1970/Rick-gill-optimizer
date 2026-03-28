import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const api = axios.create({
  baseURL: API,
  headers: { "Content-Type": "application/json" },
});

export const fetchPlayers = (useLive = true) =>
  api.get(`/players?use_live=${useLive}`).then((r) => r.data);

export const fetchPlayerStatus = () =>
  api.get("/player-status").then((r) => r.data);

export const optimizeLineups = (settings) =>
  api.post("/optimize", settings).then((r) => r.data);

export const simulateLineup = (lineup) =>
  api.post("/simulate", lineup).then((r) => r.data);

export const refreshPlayers = () =>
  api.post("/refresh-players").then((r) => r.data);

export const uploadCSV = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return api.post("/upload-csv", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  }).then((r) => r.data);
};

export const getExposure = () =>
  api.get("/exposure").then((r) => r.data);

export default api;
