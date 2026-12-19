import { apiRequest } from "./client";

export interface AssistantReply {
  reply: string;
  links: Array<{ label: string; path: string }>;
}

export async function askAssistant(payload: {
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  userRole: "guest" | "driver" | "host" | "admin";
  currentPath: string;
}): Promise<AssistantReply> {
  return apiRequest<AssistantReply>("/assistant", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
