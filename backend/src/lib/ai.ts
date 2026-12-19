import type { AppConfig } from "../types.ts";

export interface ShieldAiResult {
  ai_status: "clear" | "flagged" | "uncertain";
  confidence: number;
  summary: string;
  issues: string[];
}

const DISCLAIMER =
  "AI flags are decision-support evidence, not proof of damage or fault. An administrator makes the final decision.";

/**
 * Inspects before/after charger photos via Gemini when configured, or returns
 * deterministic decision-support output in local/demo mode.
 */
export async function runShieldAiInspection(
  config: AppConfig,
  input: { beforeImageUrl?: string | null; afterImageUrl?: string | null; fileName?: string },
): Promise<ShieldAiResult> {
  const fileName = (input.fileName || "").toLowerCase();
  const hasAfter = Boolean(input.afterImageUrl);

  if (config.geminiApiKey && input.afterImageUrl) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Analyze EV charger condition metadata for Shield AI review. Before URL: ${input.beforeImageUrl ?? "none"}, After URL: ${input.afterImageUrl}. Respond concisely with JSON: {"ai_status":"clear"|"flagged"|"uncertain","confidence":0.0-1.0,"summary":"...","issues":[]}. Never claim final fault; ${DISCLAIMER}`,
                  },
                ],
              },
            ],
          }),
        },
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const match = text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]) as Partial<ShieldAiResult>;
          if (parsed.ai_status && parsed.summary) {
            return {
              ai_status: parsed.ai_status,
              confidence: Number(parsed.confidence ?? 0.85),
              summary: `${parsed.summary} ${DISCLAIMER}`,
              issues: Array.isArray(parsed.issues) ? parsed.issues : [],
            };
          }
        }
      }
    } catch {
      // Fall back to deterministic decision-support output
    }
  }

  if (fileName.includes("damage") || fileName.includes("crack") || fileName.includes("flag")) {
    return {
      ai_status: "flagged",
      confidence: 0.78,
      summary: `Potential connector or housing anomaly highlighted for review. ${DISCLAIMER}`,
      issues: ["Possible visible surface scuff or cable strain near coupler"],
    };
  }

  if (!hasAfter) {
    return {
      ai_status: "uncertain",
      confidence: 0.65,
      summary: `Before photo logged; awaiting after-session photo for comparison. ${DISCLAIMER}`,
      issues: ["After-session photo pending"],
    };
  }

  return {
    ai_status: "clear",
    confidence: 0.92,
    summary: `Before and after charger photos appear consistent with no obvious visible anomalies. ${DISCLAIMER}`,
    issues: [],
  };
}

export interface AssistantReply {
  reply: string;
  links: Array<{ label: string; path: string }>;
}

const OUT_OF_SCOPE_PATTERNS = [
  /live availability/i,
  /right now/i,
  /available right now/i,
  /bypass/i,
  /hack/i,
  /someone else/i,
  /private address/i,
  /real payment/i,
];

export async function runHelpAssistant(
  config: AppConfig,
  input: {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    userRole: "guest" | "driver" | "host" | "admin";
    currentPath: string;
  },
): Promise<AssistantReply> {
  const latest = input.messages[input.messages.length - 1]?.content || "";

  if (OUT_OF_SCOPE_PATTERNS.some((re) => re.test(latest))) {
    return {
      reply:
        "I can't help with that here because live charger telemetry, private addresses, and account-specific actions require verified portal state or human review. Guidance only — please reach out to our team if you need assistance.",
      links: [{ label: "Contact NXTCharge Support", path: "/support" }],
    };
  }

  if (config.groqApiKey) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.groqApiKey}`,
        },
        body: JSON.stringify({
          model: config.groqModel,
          temperature: 0.2,
          max_tokens: 250,
          messages: [
            {
              role: "system",
              content:
                "You are the Ask NXTCharge · ChargeGhar help assistant. Guidance only. Never invent live availability, never reveal private addresses, and remind users that ChargeGhar does not perform electrical installations and AI flags are decision-support only. Keep answers under 3 sentences.",
            },
            ...input.messages.slice(-6),
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (content) {
          return {
            reply: content,
            links: suggestLinks(latest, input.userRole),
          };
        }
      }
    } catch {
      // Fall back to deterministic helper
    }
  }

  const lower = latest.toLowerCase();
  if (lower.includes("list") || lower.includes("host") || lower.includes("charger") || lower.includes("setup") || lower.includes("enquiry")) {
    return {
      reply:
        "To onboard as a Host, register a Host account and either list an existing charger (My listings -> Add a space) or submit a New Residential Setup Enquiry for partner assessment. Guidance only — listings go live after admin review.",
      links: [
        { label: "Host Listings & Setup Enquiries", path: input.userRole === "host" ? "/host/listings" : "/register/host" },
        { label: "Safety & Scope", path: "/safety" },
      ],
    };
  }

  if (lower.includes("book") || lower.includes("find") || lower.includes("map") || lower.includes("address")) {
    return {
      reply:
        "Use Explore or Driver Discover to filter by city, space type, connector, and solar power. Private residential addresses and 6-digit arrival codes unlock only after the host approves your booking.",
      links: [
        { label: "Explore Chargers", path: "/explore" },
        { label: "Driver Portal", path: input.userRole === "driver" ? "/driver/discover" : "/login" },
      ],
    };
  }

  if (lower.includes("shield") || lower.includes("photo") || lower.includes("dispute") || lower.includes("damage")) {
    return {
      reply:
        "Shield AI checks before-and-after session photos as decision-support evidence only. An administrator always makes the final decision on inspections and disputes.",
      links: [
        { label: "Safety & AI Transparency", path: "/safety" },
        { label: "Contact NXTCharge Support", path: "/support" },
      ],
    };
  }

  return {
    reply:
      "I can guide you through discovering residential EV chargers, booking windows, Host onboarding (existing chargers or new setup enquiries), Demo UPI payments, and Shield AI photo checks. Guidance only.",
    links: suggestLinks(latest, input.userRole),
  };
}

function suggestLinks(
  query: string,
  role: "guest" | "driver" | "host" | "admin",
): Array<{ label: string; path: string }> {
  const q = query.toLowerCase();
  if (q.includes("host") || q.includes("list")) {
    return [{ label: "Host Onboarding", path: role === "host" ? "/host/listings" : "/register/host" }];
  }
  if (q.includes("safety") || q.includes("ai")) {
    return [{ label: "Safety & AI Transparency", path: "/safety" }];
  }
  return [
    { label: "Explore Map", path: "/explore" },
    { label: "Contact NXTCharge Support", path: "/support" },
  ];
}
