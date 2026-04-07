export class CoachSession {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.storage = ctx.storage;
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/addMessage") {
      const { role, content, topic } = await request.json();
      const history = await this.storage.get("history") || [];
      const weakTopics = await this.storage.get("weakTopics") || {};
      let sessionCount = await this.storage.get("sessionCount") || 0;

      history.push({ role, content, timestamp: Date.now() });
      if (history.length > 20) history.shift();

      if (topic && role === "user") {
        weakTopics[topic] = (weakTopics[topic] || 0) + 1;
      }

      if (role === "user") sessionCount++;

      await this.storage.put("history", history);
      await this.storage.put("weakTopics", weakTopics);
      await this.storage.put("sessionCount", sessionCount);

      return Response.json({ history, weakTopics, sessionCount });
    }

    if (url.pathname === "/getHistory") {
      const history = await this.storage.get("history") || [];
      const weakTopics = await this.storage.get("weakTopics") || {};
      const sessionCount = await this.storage.get("sessionCount") || 0;
      return Response.json({ history, weakTopics, sessionCount });
    }

    if (url.pathname === "/reset") {
      await this.storage.deleteAll();
      return Response.json({ ok: true });
    }

    return new Response("Not found", { status: 404 });
  }
}

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Interview Coach</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@300;400;500&display=swap" rel="stylesheet">
<style>
  :root {
    --bg: #0a0a0a;
    --surface: #111111;
    --border: #1e1e1e;
    --accent: #f97316;
    --accent-dim: rgba(249,115,22,0.1);
    --text: #e5e5e5;
    --text-dim: #555;
    --text-muted: #333;
    --green: #22c55e;
    --red: #ef4444;
    --yellow: #eab308;
  }

  * { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    background: var(--bg);
    color: var(--text);
    font-family: 'IBM Plex Sans', sans-serif;
    height: 100vh;
    display: grid;
    grid-template-columns: 280px 1fr;
    overflow: hidden;
  }

  .sidebar {
    background: var(--surface);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    padding: 24px 20px;
    gap: 24px;
    overflow-y: auto;
  }

  .logo {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent);
    letter-spacing: 0.15em;
    text-transform: uppercase;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--border);
  }

  .logo span { color: var(--text-dim); font-weight: 400; }

  .section-label {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--text-dim);
    margin-bottom: 10px;
  }

  .stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }

  .stat-card {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px;
  }

  .stat-value {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 22px;
    font-weight: 600;
    color: var(--accent);
    line-height: 1;
  }

  .stat-label {
    font-size: 10px;
    color: var(--text-dim);
    margin-top: 4px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }

  .weak-topics { display: flex; flex-direction: column; gap: 6px; }

  .topic-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 10px;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 4px;
    font-size: 12px;
  }

  .topic-name { color: var(--text); font-family: 'IBM Plex Mono', monospace; }

  .topic-count {
    background: var(--accent-dim);
    color: var(--accent);
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    padding: 2px 6px;
    border-radius: 3px;
  }

  .topic-count.high { background: rgba(239,68,68,0.1); color: var(--red); }
  .topic-count.med { background: rgba(234,179,8,0.1); color: var(--yellow); }
  .topic-count.low { background: rgba(34,197,94,0.1); color: var(--green); }

  .empty-state { font-size: 12px; color: var(--text-muted); font-style: italic; padding: 8px 0; }

  .reset-btn {
    margin-top: auto;
    background: transparent;
    border: 1px solid var(--border);
    color: var(--text-dim);
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    padding: 8px 12px;
    border-radius: 4px;
    cursor: pointer;
    letter-spacing: 0.05em;
    transition: all 0.15s;
    text-transform: uppercase;
  }

  .reset-btn:hover { border-color: var(--red); color: var(--red); }

  .main { display: flex; flex-direction: column; height: 100vh; overflow: hidden; }

  .header {
    padding: 20px 28px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .header-title { font-family: 'IBM Plex Mono', monospace; font-size: 13px; color: var(--text-dim); }
  .header-title span { color: var(--text); }

  .status {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: var(--text-dim);
    font-family: 'IBM Plex Mono', monospace;
  }

  .status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--green);
    box-shadow: 0 0 6px var(--green);
    animation: pulse 2s infinite;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.4; }
  }

  .messages {
    flex: 1;
    overflow-y: auto;
    padding: 24px 28px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    scroll-behavior: smooth;
  }

  .messages::-webkit-scrollbar { width: 4px; }
  .messages::-webkit-scrollbar-track { background: transparent; }
  .messages::-webkit-scrollbar-thumb { background: var(--border); border-radius: 2px; }

  .message {
    display: flex;
    gap: 12px;
    animation: fadeIn 0.2s ease;
    max-width: 820px;
  }

  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(6px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .message.user { flex-direction: row-reverse; align-self: flex-end; }

  .avatar {
    width: 28px;
    height: 28px;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    font-weight: 600;
    flex-shrink: 0;
    margin-top: 2px;
  }

  .avatar.coach { background: var(--accent-dim); border: 1px solid rgba(249,115,22,0.3); color: var(--accent); }
  .avatar.user { background: rgba(255,255,255,0.05); border: 1px solid var(--border); color: var(--text-dim); }

  .bubble {
    padding: 12px 16px;
    border-radius: 6px;
    font-size: 14px;
    line-height: 1.6;
    max-width: 680px;
  }

  .message.coach .bubble {
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text);
    border-top-left-radius: 2px;
  }

  .message.user .bubble {
    background: var(--accent-dim);
    border: 1px solid rgba(249,115,22,0.2);
    color: var(--text);
    border-top-right-radius: 2px;
  }

  .bubble code {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 12px;
    background: rgba(255,255,255,0.05);
    padding: 1px 5px;
    border-radius: 3px;
    color: var(--accent);
  }

  .bubble pre {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 12px;
    margin: 8px 0;
    overflow-x: auto;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 12px;
    line-height: 1.5;
  }

  .topic-tag {
    display: inline-block;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    padding: 2px 8px;
    border-radius: 3px;
    background: var(--accent-dim);
    color: var(--accent);
    border: 1px solid rgba(249,115,22,0.2);
    margin-bottom: 8px;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .typing { display: flex; align-items: center; gap: 4px; padding: 14px 16px; }

  .typing span {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--accent);
    animation: bounce 1.2s infinite;
  }

  .typing span:nth-child(2) { animation-delay: 0.2s; }
  .typing span:nth-child(3) { animation-delay: 0.4s; }

  @keyframes bounce {
    0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
    30% { transform: translateY(-4px); opacity: 1; }
  }

  .input-area {
    padding: 16px 28px 20px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .input-hint { font-family: 'IBM Plex Mono', monospace; font-size: 10px; color: var(--text-muted); letter-spacing: 0.05em; }

  .input-row { display: flex; gap: 10px; align-items: flex-end; }

  textarea {
    flex: 1;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    color: var(--text);
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 14px;
    padding: 12px 14px;
    resize: none;
    outline: none;
    min-height: 48px;
    max-height: 140px;
    line-height: 1.5;
    transition: border-color 0.15s;
  }

  textarea:focus { border-color: rgba(249,115,22,0.4); }
  textarea::placeholder { color: var(--text-muted); }

  .send-btn {
    background: var(--accent);
    border: none;
    border-radius: 6px;
    color: #000;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 12px;
    font-weight: 600;
    padding: 12px 20px;
    cursor: pointer;
    letter-spacing: 0.05em;
    transition: all 0.15s;
    white-space: nowrap;
    height: 48px;
  }

  .send-btn:hover { background: #fb923c; }
  .send-btn:disabled { opacity: 0.4; cursor: not-allowed; }

  .welcome {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: 1;
    gap: 12px;
    opacity: 0.5;
    padding: 40px;
    text-align: center;
  }

  .welcome-icon { font-size: 32px; margin-bottom: 4px; }

  .welcome h2 {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 16px;
    font-weight: 500;
    color: var(--text);
  }

  .welcome p { font-size: 13px; color: var(--text-dim); max-width: 400px; line-height: 1.6; }

  .suggestions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 8px; }

  .suggestion {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 6px 12px;
    font-size: 12px;
    font-family: 'IBM Plex Mono', monospace;
    color: var(--text-dim);
    cursor: pointer;
    transition: all 0.15s;
  }

  .suggestion:hover { border-color: var(--accent); color: var(--accent); }
</style>
</head>
<body>
<div class="sidebar">
  <div class="logo">coach<span>.ai</span></div>
  <div>
    <div class="section-label">Session Stats</div>
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-value" id="stat-questions">0</div>
        <div class="stat-label">Problems</div>
      </div>
      <div class="stat-card">
        <div class="stat-value" id="stat-topics">0</div>
        <div class="stat-label">Topics</div>
      </div>
    </div>
  </div>
  <div>
    <div class="section-label">Weak Topics</div>
    <div class="weak-topics" id="weak-topics">
      <div class="empty-state">No patterns detected yet</div>
    </div>
  </div>
  <button class="reset-btn" onclick="resetSession()">Reset Session</button>
</div>

<div class="main">
  <div class="header">
    <div class="header-title">Coding <span>Interview Coach</span></div>
    <div class="status">
      <div class="status-dot"></div>
      Llama 3.3 · Workers AI
    </div>
  </div>

  <div class="messages" id="messages">
    <div class="welcome" id="welcome">
      <div class="welcome-icon">⌨️</div>
      <h2>Ready to practice?</h2>
      <p>Paste a coding problem and I'll guide you through it without spoiling the answer. I track which topics trip you up and adapt over time.</p>
      <div class="suggestions">
        <div class="suggestion" onclick="useSuggestion(this)">Two Sum</div>
        <div class="suggestion" onclick="useSuggestion(this)">LRU Cache</div>
        <div class="suggestion" onclick="useSuggestion(this)">Merge Intervals</div>
        <div class="suggestion" onclick="useSuggestion(this)">Binary Tree Level Order</div>
        <div class="suggestion" onclick="useSuggestion(this)">Word Break</div>
      </div>
    </div>
  </div>

  <div class="input-area">
    <div class="input-hint">// paste a leetcode problem, describe a scenario, or ask for a hint</div>
    <div class="input-row">
      <textarea id="input" placeholder="Describe your coding problem..." rows="1" onkeydown="handleKey(event)" oninput="autoResize(this)"></textarea>
      <button class="send-btn" id="send-btn" onclick="sendMessage()">Send →</button>
    </div>
  </div>
</div>

<script>
  let sessionId = localStorage.getItem('sessionId') || crypto.randomUUID();
  localStorage.setItem('sessionId', sessionId);

  async function doFetch(path, options = {}) {
    return fetch(path, {
      ...options,
      headers: { ...options.headers, 'x-session-id': sessionId }
    });
  }

  async function loadStats() {
    try {
      const res = await doFetch('/stats');
      const data = await res.json();
      updateSidebar(data);
    } catch (e) {}
  }

  function updateSidebar({ sessionCount, weakTopics }) {
    document.getElementById('stat-questions').textContent = sessionCount || 0;
    document.getElementById('stat-topics').textContent = Object.keys(weakTopics || {}).length;
    const container = document.getElementById('weak-topics');
    const topics = Object.entries(weakTopics || {}).sort((a, b) => b[1] - a[1]);
    if (topics.length === 0) {
      container.innerHTML = '<div class="empty-state">No patterns detected yet</div>';
      return;
    }
    container.innerHTML = topics.slice(0, 6).map(([topic, count]) => {
      const cls = count >= 4 ? 'high' : count >= 2 ? 'med' : 'low';
      return \`<div class="topic-row"><span class="topic-name">\${topic}</span><span class="topic-count \${cls}">\${count}x</span></div>\`;
    }).join('');
  }

  function addMessage(role, content, topic = null) {
    const welcome = document.getElementById('welcome');
    if (welcome) welcome.remove();
    const messages = document.getElementById('messages');
    const div = document.createElement('div');
    div.className = \`message \${role}\`;
    const avatarText = role === 'coach' ? 'AI' : 'YOU';
    const formattedContent = content
      .replace(/\`\`\`(\\w+)?\\n([\\s\\S]*?)\`\`\`/g, '<pre><code>$2</code></pre>')
      .replace(/\`([^\`]+)\`/g, '<code>$1</code>')
      .replace(/\\n/g, '<br>');
    div.innerHTML = \`
      <div class="avatar \${role}">\${avatarText}</div>
      <div style="display:flex;flex-direction:column;gap:6px">
        \${topic ? \`<div class="topic-tag">\${topic}</div>\` : ''}
        <div class="bubble">\${formattedContent}</div>
      </div>
    \`;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
  }

  function addTyping() {
    const messages = document.getElementById('messages');
    const div = document.createElement('div');
    div.className = 'message coach';
    div.id = 'typing-indicator';
    div.innerHTML = \`<div class="avatar coach">AI</div><div class="bubble"><div class="typing"><span></span><span></span><span></span></div></div>\`;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
  }

  function removeTyping() {
    const el = document.getElementById('typing-indicator');
    if (el) el.remove();
  }

  async function sendMessage() {
    const input = document.getElementById('input');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    input.style.height = 'auto';
    document.getElementById('send-btn').disabled = true;
    addMessage('user', text);
    addTyping();
    try {
      const res = await doFetch('/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text })
      });
      const data = await res.json();
      removeTyping();
      addMessage('coach', data.response, data.topic);
      updateSidebar(data);
    } catch (e) {
      removeTyping();
      addMessage('coach', 'Something went wrong. Please try again.');
    }
    document.getElementById('send-btn').disabled = false;
    input.focus();
  }

  async function resetSession() {
    await doFetch('/reset', { method: 'POST' });
    sessionId = crypto.randomUUID();
    localStorage.setItem('sessionId', sessionId);
    location.reload();
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  }

  function autoResize(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  }

  function useSuggestion(el) {
    document.getElementById('input').value = el.textContent;
    sendMessage();
  }

  loadStats();
</script>
</body>
</html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const sessionId = request.headers.get("x-session-id") || "default";
    const id = env.COACH_SESSION.idFromName(sessionId);
    const stub = env.COACH_SESSION.get(id);

    if (url.pathname === "/chat" && request.method === "POST") {
      const { message } = await request.json();

      const historyRes = await stub.fetch("https://do/getHistory");
      const { history, weakTopics } = await historyRes.json();

      await stub.fetch("https://do/addMessage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "user", content: message })
      });

      const topicContext = Object.entries(weakTopics)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([t, c]) => `${t} (seen ${c}x)`)
        .join(", ");

      const systemPrompt = `You are a Socratic coding interview coach. You must NEVER provide solutions, algorithms, or code.

YOUR ONLY ALLOWED RESPONSES ARE QUESTIONS.

Format your response exactly like this:
TOPIC: [topic name]
[One or two short guiding questions. Nothing else. No explanations.]

Good response examples:
"What operations does an LRU cache need to support? Which data structure gives you O(1) lookup?"
"What's your brute force approach first? What makes it slow?"
"If you had unlimited memory, how would you solve this instantly?"

NEVER do these things:
- Write code or pseudocode
- Explain the algorithm or approach
- Mention specific data structures as answers (e.g. "use a hashmap")
- Give step by step walkthroughs
- Say "here's how to solve it"

Candidate's weak topics: ${topicContext || "none yet"}.
If a weak topic appears, ask more probing questions about it.`;

      const messages = history.slice(-6).map(h => ({
        role: h.role === "coach" ? "assistant" : "user",
        content: h.content
      }));
      messages.push({
        role: "user",
        content: `[DO NOT PROVIDE SOLUTIONS OR CODE - ONLY ASK GUIDING QUESTIONS] ${message}`
      });

      const response = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
        system: systemPrompt,
        messages,
      });

      const fullText = response.response || "";
      const topicMatch = fullText.match(/^TOPIC:\s*(.+)/m);
      const topic = topicMatch ? topicMatch[1].trim() : null;
      let cleanResponse = fullText.replace(/^TOPIC:.+\n?/m, "").trim();

      // Post-processing: catch any solution giveaways
      const giveawayPhrases = [
        "```", "def ", "function ", "hash table", "hashmap", "hash map",
        "dictionary to store", "time complexity", "O(n)", "iterate through",
        "step-by-step", "here's the approach", "here is the approach",
        "you can use", "the idea is", "the algorithm", "the solution",
        "to solve this", "here's how", "we can use", "use a"
      ];

      const hasGiveaway = giveawayPhrases.some(phrase =>
        cleanResponse.toLowerCase().includes(phrase.toLowerCase())
      );

      if (hasGiveaway) {
        cleanResponse = `Let's think through this together.\n\nBefore we jump to any approach: what does "${message}" actually need to do? What are the inputs and outputs? Walk me through a simple example by hand first.`;
      }

      await stub.fetch("https://do/addMessage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "coach", content: cleanResponse, topic })
      });

      const updatedRes = await stub.fetch("https://do/getHistory");
      const { weakTopics: updatedTopics, sessionCount: updatedCount } = await updatedRes.json();

      return Response.json({
        response: cleanResponse,
        topic,
        weakTopics: updatedTopics,
        sessionCount: updatedCount,
      });
    }

    if (url.pathname === "/stats") {
      const res = await stub.fetch("https://do/getHistory");
      return res;
    }

    if (url.pathname === "/reset" && request.method === "POST") {
      await stub.fetch("https://do/reset");
      return Response.json({ ok: true });
    }

    return new Response(HTML, {
      headers: { "Content-Type": "text/html" },
    });
  },
};