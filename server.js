import express from "express";
import fetch from "node-fetch";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

const CLAUDE_KEY = process.env.CLAUDE_API_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;

function messagesToPrompt(messages) {
  return messages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join("\n");
}

app.post("/v1/chat/completions", async (req, res) => {
  const { model, messages } = req.body;
  const prompt = messagesToPrompt(messages);

  try {
    if (model.includes("claude")) {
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

      return res.json({
        choices: [{
          message: {
            role: "assistant",
            content: data.content[0].text
          }
        }]
      });
    }

    if (model.includes("gemini")) {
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

      return res.json({
        choices: [{
          message: {
            role: "assistant",
            content: data.candidates[0].content.parts[0].text
          }
        }]
      });
    }

    res.status(400).json({ error: "Unsupported model" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Proxy running on port ${PORT}`);
});
