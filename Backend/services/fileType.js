// Works out what a file is from its bytes. The name and type sent by a browser
// can say anything, so they are not used. Returns null for anything that is not
// on this list, such as HTML, SVG and programs.

const startsWith = (data, bytes, at = 0) => bytes.every((byte, i) => data[at + i] === byte);
const ascii = (text) => [...text].map((c) => c.charCodeAt(0));

const OFFICE = {
  "word/": ["docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  "xl/": ["xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  "ppt/": ["pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
};

// Reads the file names in a zip from the list at its end.
function zipNames(data) {
  const END = 0x06054b50;
  const ENTRY = 0x02014b50;
  let end = data.length - 22;
  const limit = Math.max(0, end - 65_535);
  while (end >= limit && data.readUInt32LE(end) !== END) end -= 1;
  if (end < limit) return [];
  const count = data.readUInt16LE(end + 10);
  let at = data.readUInt32LE(end + 16);
  const names = [];
  for (let i = 0; i < count; i += 1) {
    if (at + 46 > data.length || data.readUInt32LE(at) !== ENTRY) return [];
    const length = data.readUInt16LE(at + 28);
    names.push(data.toString("utf8", at + 46, at + 46 + length));
    at += 46 + length + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32);
  }
  return names;
}

// New Office files are zips. Ones that carry macros are refused.
function officeType(data) {
  if (data.length < 22) return null;
  const names = zipNames(data);
  if (!names.includes("[Content_Types].xml")) return null;
  if (names.some((name) => /vbaProject|\.bin$|activeX/i.test(name) && !/printerSettings/i.test(name))) return null;
  const kind = Object.keys(OFFICE).find((folder) => names.some((name) => name.startsWith(folder)));
  return kind ? OFFICE[kind] : null;
}

function isPlainText(data) {
  // Tabs and line breaks are the only control characters text needs.
  if (data.some((byte) => byte < 32 && byte !== 9 && byte !== 10 && byte !== 13)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(data);
    return true;
  } catch {
    return false;
  }
}

export function detectType(data) {
  const found = (extension, type) => ({ extension, type });
  if (data.length === 0) return null;
  if (startsWith(data, [0x89, ...ascii("PNG\r\n"), 0x1a, 0x0a])) return found("png", "image/png");
  if (startsWith(data, [0xff, 0xd8, 0xff])) return found("jpg", "image/jpeg");
  if (startsWith(data, ascii("GIF87a")) || startsWith(data, ascii("GIF89a"))) return found("gif", "image/gif");
  if (startsWith(data, ascii("RIFF")) && startsWith(data, ascii("WEBP"), 8)) return found("webp", "image/webp");
  if (startsWith(data, ascii("%PDF-"))) return found("pdf", "application/pdf");
  if (startsWith(data, [0x50, 0x4b, 0x03, 0x04])) {
    const office = officeType(data);
    return office && found(...office);
  }
  return isPlainText(data) ? found("txt", "text/plain") : null;
}

const SAME_AS = { jpg: ["jpg", "jpeg"], txt: ["txt", "csv", "md", "log"] };

// A tidy name for showing and downloading. The ending always matches what the
// file really is, so "photo.jpg.exe" or a page named ".txt" cannot fool anyone.
export function safeName(value, extension) {
  const last = String(value ?? "").normalize("NFC").split(/[\\/]/).at(-1);
  // Control and invisible characters go, including those that reverse text.
  const clean = last.replace(/[\p{C}<>:"|?*]/gu, "").replace(/\s+/g, " ").trim();
  const match = /^(.*)\.([a-z0-9]{1,8})$/i.exec(clean);
  const allowed = SAME_AS[extension] ?? [extension];
  const ending = match && allowed.includes(match[2].toLowerCase()) ? match[2].toLowerCase() : extension;
  const stem = (match ? match[1] : clean).replace(/^\.+|[. ]+$/g, "").slice(0, 100).trim();
  return `${stem || "file"}.${ending}`;
}
