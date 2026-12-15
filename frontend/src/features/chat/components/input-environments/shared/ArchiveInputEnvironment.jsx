import React, { useEffect, useMemo, useState } from "react";
import { parseTar, parseZip, safePath } from "./archiveParser.js";

const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 150 * 1024 * 1024;
const MAX_ENTRIES = 500;

function dataUrlToBytes(dataUrl) {
  const payload = String(dataUrl || "").split(",")[1] || "";
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}


    <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">Safety limits: 100 MB archive, 150 MB expanded data, 500 entries. Unsafe paths and encrypted entries are not opened.</footer>
  </section>;
}
