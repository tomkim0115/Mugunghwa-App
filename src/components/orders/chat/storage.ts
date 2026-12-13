const NAME_KEY = "mugunghwa-chat-name";

export function savedChatName() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(NAME_KEY) ?? "";
}

export function storeChatName(name: string) {
  window.localStorage.setItem(NAME_KEY, name);
}
