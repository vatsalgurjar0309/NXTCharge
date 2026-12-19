import { useState, type FormEvent } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { askAssistant } from "../api/assistant";
import { useAuth } from "../auth/AuthContext";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  links?: Array<{ label: string; path: string }>;
}

export default function AssistantWidget() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    const next: ChatMsg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setBusy(true);
    try {
      const res = await askAssistant({
        messages: next.map((m) => ({ role: m.role, content: m.content })),
        userRole: user?.role ?? "guest",
        currentPath: location.pathname,
      });
      setMessages([
        ...next,
        { role: "assistant", content: res.reply, links: res.links },
      ]);
    } catch {
      setMessages([
        ...next,
        {
          role: "assistant",
          content: "Guidance only — assistant is temporarily unavailable.",
          links: [{ label: "Contact NXTCharge Support", path: "/support" }],
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="assistant-fab">
        <button
          type="button"
          className="btn btn-dark"
          onClick={() => setOpen((v) => !v)}
        >
          <MessageCircle size={16} />
          <span>Ask NXTCharge</span>
        </button>
      </div>

      {open && (
        <div
          className="assistant-dialog"
          role="dialog"
          aria-label="Ask NXTCharge help assistant"
        >
          <div
            style={{
              padding: "12px 14px",
              background: "var(--sidebar)",
              color: "var(--surface)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Ask NXTCharge</div>
              <div style={{ fontSize: 11, color: "var(--lime)" }}>
                Guidance only. No live availability or account changes.
              </div>
            </div>
            <button
              type="button"
              className="btn-icon"
              aria-label="Close assistant"
              onClick={() => setOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          <div className="assistant-body">
            {messages.length === 0 && (
              <div style={{ fontSize: 13, color: "var(--muted)" }}>
                Ask about listing a home charger, submitting a setup enquiry, booking windows, or Shield AI photo checks.
              </div>
            )}
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`assistant-msg assistant-msg--${m.role}`}
              >
                <div>{m.content}</div>
                {m.links?.map((lnk) => (
                  <button
                    key={lnk.path + lnk.label}
                    type="button"
                    className="btn btn-sm btn-lime assistant-link-chip"
                    onClick={() => {
                      setOpen(false);
                      navigate(lnk.path);
                    }}
                  >
                    {lnk.label}
                  </button>
                ))}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            style={{
              padding: 10,
              borderTop: "1px solid var(--line)",
              display: "flex",
              gap: 8,
            }}
          >
            <input
              aria-label="Ask NXTCharge a question"
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask how NXTCharge works..."
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              aria-label="Send message"
              disabled={busy}
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
