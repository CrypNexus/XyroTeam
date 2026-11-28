
const input = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const newChatButton = document.getElementById("newChat");

const geminiMessages = document.getElementById("geminiMessages");
const chatgptMessages = document.getElementById("chatgptMessages");
const claudeMessages = document.getElementById("claudeMessages");
const chatHistory = document.getElementById("chatHistory");

let chats = [];
let currentChat = null;

const providers = [
  { id: "gemini", name: "Gemini", panel: geminiMessages },
  { id: "openai", name: "ChatGPT", panel: chatgptMessages },
  { id: "claude", name: "Claude", panel: claudeMessages }
];

function createChat() {
  currentChat = {
    id: Date.now(),
    title: "New Conversation",
    messages: []
  };

  chats.unshift(currentChat);
  clearPanels();
  renderHistory();
}

function clearPanels() {
  providers.forEach(p => p.panel.innerHTML = "");
}

function renderHistory() {
  chatHistory.innerHTML = "";

  if (!chats.length) {
    chatHistory.innerHTML = '<p class="empty-history">No chats yet</p>';
    return;
  }

  chats.forEach(chat => {
    const item = document.createElement("button");
    item.className = "history-item";
    item.textContent = chat.title;

    item.addEventListener("click", () => {
      currentChat = chat;
      renderChat();
    });

    chatHistory.appendChild(item);
  });
}

function addMessage(panel, sender, text) {
  const message = document.createElement("div");
  message.className = "chat-message";

  const name = document.createElement("strong");
  name.textContent = sender;

  const content = document.createElement("p");
  content.textContent = text;

  message.append(name, content);
  panel.appendChild(message);
  panel.scrollTop = panel.scrollHeight;
}

function renderChat() {
  clearPanels();
  if (!currentChat) return;

  currentChat.messages.forEach(message => {
    if (message.provider === "all") {
      providers.forEach(p => addMessage(p.panel, message.sender, message.text));
    } else {
      const provider = providers.find(p => p.id === message.provider);
      if (provider) addMessage(provider.panel, message.sender, message.text);
    }
  });
}

async function askAI(provider, history, token) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider,
      messages: history,
      turnstileToken: token
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data.reply;
}

async function sendMessage() {
  const text = input.value.trim();

  if (!text || sendButton.disabled) return;

  if (!currentChat) createChat();

  const token = window.turnstile?.getResponse();

  if (!token) {
    alert("Please complete the security verification first.");
    return;
  }

  const chat = currentChat;

  if (!chat.messages.length) {
    chat.title = text.length > 25
      ? text.substring(0, 25) + "..."
      : text;
  }

  chat.messages.push({
    provider: "all",
    sender: "You",
    text
  });

  providers.forEach(p => addMessage(p.panel, "You", text));

  input.value = "";
  renderHistory();
  sendButton.disabled = true;

  await Promise.all(providers.map(async provider => {
    const panel = provider.panel;
    addMessage(panel, provider.name, "Thinking...");

    try {
      const history = chat.messages.map(m => ({
        role: m.sender === "You" ? "user" : "assistant",
        content: m.text
      }));

      const reply = await askAI(provider.id, history, token);

      chat.messages.push({
        provider: provider.id,
        sender: provider.name,
        text: reply
      });

      if (currentChat === chat) {
        panel.lastElementChild?.remove();
        addMessage(panel, provider.name, reply);
      }
    } catch (error) {
      if (currentChat === chat) {
        panel.lastElementChild?.remove();
        addMessage(panel, provider.name, "Error: " + error.message);
      }
    }
  }));

  window.turnstile?.reset();
  sendButton.disabled = false;
  input.focus();
}

sendButton.addEventListener("click", sendMessage);

input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

newChatButton.addEventListener("click", createChat);

createChat();
