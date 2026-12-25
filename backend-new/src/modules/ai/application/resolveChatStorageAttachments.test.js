import assert from "node:assert/strict";
import test from "node:test";
import { createStorageFileReference } from "../../storage/application/storageFileReference.js";
import { processChatAudio } from "./processChatAudio.js";
import { resolveChatStorageAttachments } from "./resolveChatStorageAttachments.js";

test("stored WebM audio keeps an audio MIME type and passes Chat audio validation", async () => {
  const audioBytes = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x00, 0x01]);
  const reference = createStorageFileReference(
    "server-filesystem",
    "users/7/audio/original/recording.webm",
  );
  const requestBody = {};

  await resolveChatStorageAttachments({
    storageReferences: [{
      id: reference,
      inputField: "audio",
      fileName: "recording.webm",
    }],
    actorUserId: 7,
    providerManager: {
      getFile: async () => ({ body: audioBytes }),
    },
    requestBody,
  });

  assert.match(requestBody.audio.dataUrl, /^data:audio\/webm;base64,/);

  const audio = await processChatAudio({ rawAudio: requestBody.audio });
  assert.equal(audio.mimeType, "audio/webm");
  assert.equal(audio.sizeBytes, audioBytes.length);
});
