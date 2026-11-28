
const MODEL = "@cf/google/gemma-4-26b-a4b-it";

const agents = [
  {
    id: "gemini",
    name: "Researcher",
    role: "You are the Researcher. Explore the question carefully and provide useful facts and ideas."
  },
  {
    id: "chatgpt",
    name: "Planner",
    role: "You are the Planner. Create clear, practical solutions and organize the next steps."
  },
  {
    id: "claude",
    name: "Reviewer",
    role: "You are the Reviewer. Check the discussion, find mistakes, and suggest improvements."
  }
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({ status: "XyroTeam API ready" });
    }

    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") {
        return Response.json(
          { error: "Method not allowed" },
          { status: 405 }
        );
      }

      if (!env.TURNSTILE_SECRET_KEY || !env.AI) {
        return Response.json(
          { error: "Worker setup incomplete" },
          { status: 503 }
        );
      }

      try {
        const body = await request.json();

        if (
          !Array.isArray(body.messages) ||
          body.messages.length === 0 ||
          !body.turnstileToken
        ) {
          return Response.json(
            { error: "Invalid request" },
            { status: 400 }
          );
        }

        const verification = await fetch(
          "https://challenges.cloudflare.com/turnstile/v0/siteverify",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
              secret: env.TURNSTILE_SECRET_KEY,
              response: body.turnstileToken
            })
          }
        );

        const verified = await verification.json();

        if (!verified.success) {
          return Response.json(
            { error: "Security verification failed" },
            { status: 403 }
          );
        }

        const messages = body.messages
          .slice(-20)
          .filter(m =>
            ["user", "assistant"].includes(m.role) &&
            typeof m.content === "string"
          )
          .map(m => ({
            role: m.role,
            content: m.content.slice(0, 5000)
          }));

        if (!messages.length) {
          return Response.json(
            { error: "No valid messages" },
            { status: 400 }
          );
        }

        const results = await Promise.all(
          agents.map(async agent => {
            try {
              const result = await env.AI.run(MODEL, {
                messages: [
                  {
                    role: "system",
                    content:
                      agent.role +
                      " You are part of XyroTeam. Be helpful, concise, and cooperate with the other agents."
                  },
                  ...messages
                ],
                max_tokens: 700
              });

              const reply =
                result?.choices?.[0]?.message?.content ??
                result?.response ??
                "No response received.";

              return {
                id: agent.id,
                name: agent.name,
                reply: String(reply)
              };
            } catch (error) {
              return {
                id: agent.id,
                name: agent.name,
                error: "AI request failed."
              };
            }
          })
        );

        return Response.json({ replies: results });

      } catch (error) {
        return Response.json(
          { error: "Something went wrong. Please try again." },
          { status: 500 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
