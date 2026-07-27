import { finalKey, readStage, setApiHeaders } from "../lib/progress.js";

export default function handler(request, response) {
  setApiHeaders(response);

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "method_not_allowed" });
  }

  try {
    const stage = readStage(request.headers.cookie);
    return response.status(200).json({
      stage,
      completionKey: stage === 4 ? finalKey() : undefined
    });
  } catch {
    return response.status(500).json({ error: "server_not_configured" });
  }
}
