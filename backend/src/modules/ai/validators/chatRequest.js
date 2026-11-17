export const MAX_MESSAGE_LENGTH = 4000;

const SUPPORTED_RESPONSE_LANGUAGES = ["auto", "en", "mr", "hi"];

export function validateResponseLanguage(value) {
  if (value === undefined || value === null) {
    return {
      valid: true,
      language: "auto",
    };
  }

  if (
    typeof value !== "string" ||
    !SUPPORTED_RESPONSE_LANGUAGES.includes(value)
  ) {
    return {
      valid: false,
      language: null,
    };
  }

  return {
    valid: true,
    language: value,
  };
}

export function validateMessage(message) {
  return (
    typeof message === "string" &&
    message.trim().length > 0 &&
    message.trim().length <= MAX_MESSAGE_LENGTH
  );
}

export function validateConversationId(rawId) {
  if (rawId === undefined || rawId === null) {
    return { valid: true, id: null };
  }

  const id = Number(rawId);

  if (!Number.isSafeInteger(id) || id < 1) {
    return { valid: false, id: null };
  }

  return { valid: true, id };
}
