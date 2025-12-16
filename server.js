import express from "express";
import fetch from "node-fetch";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Get your API keys from Render environment variables
const CLAUDE_KEY = process.env.CLAUDE_API_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;

// Helper: convert OpenAI-style messages to prompt string
function messagesToPrompt(messages) {
  return messages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join("\n");
}

// Root route for testing in browser
app.get("/", (req, res) => {
  res.send("Claude/Gemini Proxy is running!");
});

// Main POST endpoint for JanitorAI
app.post("/v1/chat/completions", async (req, res) => {
  const { model, messages } = req.body;

  if (!model || !messages) {
    return res.status(400).json({ error: "Missing 'model' or 'messages' in request body" });
  }

  const prompt = messagesToPrompt(messages);
  console.log("Received request for model:", model);
  console.log("Prompt:", prompt);

  try {
    // ===== CLAUDE =====
    if (model.includes("claude")) {
      if (!CLAUDE_KEY) return res.status(500).json({ error: "CLAUDE_API_KEY is not set" });

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": CLAUDE_KEY,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          model: "claude-3-sonnet-20240229",
          max_tokens: 1024,
          messages: [{ role: "user", content: prompt }]
        })
      });

      const data = await response.json();
      console.log("Claude API response:", data);

      return res.json({
        choices: [{
          message: {
            role: "assistant",
            content: data?.content?.[0]?.text || "No response from Claude"
          }
        }]
      });
    }

    // ===== GEMINI =====
    if (model.includes("gemini")) {
      if (!GEMINI_KEY) return res.status(500).json({ error: "GEMINI_API_KEY is not set" });

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${GEMINI_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
          })
        }
      );

      const data = await response.json();
      console.log("Gemini API response:", data);

      return res.json({
        choices: [{
          message: {
            role: "assistant",
            content: data?.candidates?.[0]?.content?.parts?.[0]?.text || "No response from Gemini"
          }
        }]
      });
    }

    // Unsupported model
    res.status(400).json({ error: "Unsupported model. Use 'claude-3' or 'gemini-pro'" });

  } catch (err) {
    console.error("Error in /v1/chat/completions:", err);
    res.status(500).json({ error: "Internal server error", details: err.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Claude/Gemini Proxy running on port ${PORT}`);
});

