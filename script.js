const input = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const newChatButton = document.getElementById("newChat");
const chatHistory = document.getElementById("chatHistory");
const titleElement = document.getElementById("conversationTitle");
const fileInput = document.getElementById("fileInput");
const attachmentList = document.getElementById("attachmentList");

const providers = [
  { id: "gemini", name: "Researcher", panel: document.getElementById("geminiMessages") },
  { id: "chatgpt", name: "Planner", panel: document.getElementById("chatgptMessages") },
  { id: "claude", name: "Reviewer", panel: document.getElementById("claudeMessages") }
];

const STORAGE_KEY = "xyroteam_chats_v1";
let chats = loadChats();
let currentChat = null;
let attachments = [];
let toastTimer;

function loadChats() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveChats() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats.slice(0, 60)));
  } catch {
    showToast("Browser storage is full. Export and remove old chats.");
  }
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function makeChat() {
  const chat = { id: Date.now(), title: "New conversation", messages: [], updatedAt: Date.now() };
  chats.unshift(chat);
  currentChat = chat;
  saveChats();
  renderHistory();
  renderChat();
  input.focus();
}

function clearPanels() {
  providers.forEach(agent => agent.panel.replaceChildren());
}

function renderHistory() {
  chatHistory.replaceChildren();
  if (!chats.length) {
    const empty = document.createElement("p");
    empty.className = "empty-history";
    empty.textContent = "Your conversations will appear here.";
    chatHistory.appendChild(empty);
    return;
  }

  chats.forEach(chat => {
    const row = document.createElement("div");
    row.className = "history-row" + (currentChat?.id === chat.id ? " active" : "");

    const open = document.createElement("button");
    open.className = "history-item";
    open.textContent = chat.title || "New conversation";
    open.title = chat.title || "New conversation";
    open.addEventListener("click", () => {
      currentChat = chat;
      renderHistory();
      renderChat();
    });

    const remove = document.createElement("button");
    remove.className = "delete-chat";
    remove.textContent = "×";
    remove.title = "Delete conversation";
    remove.addEventListener("click", () => deleteChat(chat.id));

    row.append(open, remove);
    chatHistory.appendChild(row);
  });
}

function addMessage(panel, sender, text, kind = "") {
  const card = document.createElement("article");
  card.className = "chat-message" + (kind ? " " + kind : "");
  const heading = document.createElement("strong");
  heading.textContent = sender;
  const content = document.createElement("p");
  content.textContent = text;
  card.append(heading, content);
  panel.appendChild(card);
  panel.scrollTop = panel.scrollHeight;
}

function renderChat() {
  clearPanels();
  if (!currentChat) {
    titleElement.textContent = "New conversation";
    providers.forEach(agent => {
      const welcome = document.createElement("div");
      welcome.className = "welcome-card";
      const heading = document.createElement("strong");
      heading.textContent = agent.name;
      const copy = document.createElement("p");
      copy.textContent = "Send a message to start collaborating.";
      welcome.append(heading, copy);
      agent.panel.appendChild(welcome);
    });
    return;
  }

  titleElement.textContent = currentChat.title;
  currentChat.messages.forEach(message => {
    if (message.provider === "all") {
      providers.forEach(agent => addMessage(agent.panel, message.sender, message.text, "user-message"));
    } else {
      const agent = providers.find(item => item.id === message.provider);
      if (agent) addMessage(agent.panel, message.sender, message.text);
    }
  });
}

function deleteChat(id) {
  chats = chats.filter(chat => chat.id !== id);
  if (currentChat?.id === id) currentChat = chats[0] || null;
  saveChats();
  renderHistory();
  renderChat();
  showToast("Conversation deleted");
}

function exportChat() {
  if (!currentChat) return showToast("There is no conversation to export");
  const lines = ["# " + currentChat.title, ""];
  currentChat.messages.forEach(message => lines.push("## " + message.sender, "", message.text, ""));
  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = (currentChat.title || "xyroteam-chat").replace(/[^a-z0-9-_ ]/gi, "").trim().replace(/\s+/g, "-") + ".md";
  link.click();
  URL.revokeObjectURL(url);
  showToast("Chat exported");
}

function renderAttachments() {
  attachmentList.replaceChildren();
  attachments.forEach((file, index) => {
    const chip = document.createElement("span");
    chip.className = "attachment-chip";
    chip.append(document.createTextNode(file.name));
    const remove = document.createElement("button");
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      attachments.splice(index, 1);
      renderAttachments();
    });
    chip.appendChild(remove);
    attachmentList.appendChild(chip);
  });
}

fileInput.addEventListener("change", async () => {
  const allowed = /\.(txt|md|csv|json|html|css|js)$/i;
  for (const file of Array.from(fileInput.files || [])) {
    if (!allowed.test(file.name)) {
      showToast("That file type is not supported");
      continue;
    }
    if (file.size > 100000) {
      showToast(file.name + " is too large (100 KB max)");
      continue;
    }
    attachments.push({ name: file.name, content: await file.text() });
  }
  renderAttachments();
  fileInput.value = "";
});

async function sendMessage() {
  const text = input.value.trim();
  if ((!text && !attachments.length) || sendButton.disabled) return;
  if (!currentChat) makeChat();

  const token = window.turnstile?.getResponse();
  if (!token) {
    showToast("Complete the security check first");
    return;
  }

  const fileContext = attachments.map(file => "\n\n[Attached file: " + file.name + "]\n" + file.content).join("");
  const prompt = (text || "Please review the attached file(s).") + fileContext;
  const chat = currentChat;

  if (!chat.messages.length) chat.title = (text || attachments[0]?.name || "New conversation").slice(0, 42);
  chat.messages.push({ provider: "all", sender: "You", text: prompt });
  chat.updatedAt = Date.now();
  input.value = "";
  input.style.height = "auto";
  attachments = [];
  renderAttachments();
  saveChats();
  renderHistory();
  renderChat();
  sendButton.disabled = true;
  sendButton.textContent = "…";

  const loading = {};
  providers.forEach(agent => {
    loading[agent.id] = document.createElement("article");
    loading[agent.id].className = "chat-message loading-message";
    loading[agent.id].textContent = agent.name + " is thinking…";
    agent.panel.appendChild(loading[agent.id]);
  });

  try {
    const history = chat.messages.slice(-20).map(message => ({
      role: message.sender === "You" ? "user" : "assistant",
      content: message.text.slice(0, 5000)
    }));

    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history, turnstileToken: token })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed");
    if (!Array.isArray(data.replies)) throw new Error("Invalid AI response");

    data.replies.forEach(result => {
      const agent = providers.find(item => item.id === result.id);
      if (!agent) return;
      loading[result.id]?.remove();
      const reply = result.error ? "AI request failed. Please try again later." : String(result.reply || "No response received.");
      chat.messages.push({ provider: result.id, sender: agent.name, text: reply });
      if (currentChat?.id === chat.id) addMessage(agent.panel, agent.name, reply);
    });
    chat.updatedAt = Date.now();
    saveChats();
    renderHistory();
  } catch (error) {
    providers.forEach(agent => {
      loading[agent.id]?.remove();
      if (currentChat?.id === chat.id) addMessage(agent.panel, agent.name, "Error: " + error.message);
    });
  } finally {
    window.turnstile?.reset();
    sendButton.disabled = false;
    sendButton.textContent = "↑";
    input.focus();
  }
}

newChatButton.addEventListener("click", makeChat);
sendButton.addEventListener("click", sendMessage);
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});
input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 150) + "px";
});

document.getElementById("exportButton").addEventListener("click", exportChat);
document.getElementById("clearHistoryButton").addEventListener("click", () => {
  if (!chats.length) return;
  if (!confirm("Delete all saved conversations from this browser?")) return;
  chats = [];
  currentChat = null;
  saveChats();
  renderHistory();
  renderChat();
  showToast("All conversations cleared");
});

const modal = document.getElementById("settingsModal");
function closeSettings() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}
document.getElementById("settingsButton").addEventListener("click", () => {
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
});
document.getElementById("closeSettings").addEventListener("click", closeSettings);
document.getElementById("closeSettingsBottom").addEventListener("click", closeSettings);
modal.addEventListener("click", event => {
  if (event.target === modal) closeSettings();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeSettings();
});

chats.sort((a, b) => (b.updatedAt || b.id) - (a.updatedAt || a.id));
if (chats.length) currentChat = chats[0];
else {
  currentChat = { id: Date.now(), title: "New conversation", messages: [], updatedAt: Date.now() };
  chats.unshift(currentChat);
  saveChats();
}
renderHistory();
renderChat();
