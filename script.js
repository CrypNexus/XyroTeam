
const input = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const newChatButton = document.getElementById("newChat");

const geminiMessages = document.getElementById("geminiMessages");
const chatgptMessages = document.getElementById("chatgptMessages");
const claudeMessages = document.getElementById("claudeMessages");
const chatHistory = document.getElementById("chatHistory");

let chats = [];
let currentChat = null;

function createChat() {
  const chat = {
    id: Date.now(),
    title: "New Conversation",
    messages: []
  };

  chats.unshift(chat);
  currentChat = chat;

  clearPanels();
  renderHistory();
}

function clearPanels() {
  geminiMessages.innerHTML = "";
  chatgptMessages.innerHTML = "";
  claudeMessages.innerHTML = "";
}

function renderHistory() {
  chatHistory.innerHTML = "";

  if (chats.length === 0) {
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

  message.appendChild(name);
  message.appendChild(content);
  panel.appendChild(message);

  panel.scrollTop = panel.scrollHeight;
}

function renderChat() {
  clearPanels();

  if (!currentChat) return;

  currentChat.messages.forEach(message => {
    addMessage(geminiMessages, "You", message.text);
    addMessage(chatgptMessages, "You", message.text);
    addMessage(claudeMessages, "You", message.text);
  });
}

function sendMessage() {
  const text = input.value.trim();
  if (!text) return;

  if (!currentChat) {
    createChat();
  }

  if (currentChat.messages.length === 0) {
    currentChat.title = text.length > 25
      ? text.substring(0, 25) + "..."
      : text;
  }

  currentChat.messages.push({ text });

  addMessage(geminiMessages, "You", text);
  addMessage(chatgptMessages, "You", text);
  addMessage(claudeMessages, "You", text);

  renderHistory();

  input.value = "";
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
