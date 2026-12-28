import { Node } from "@tiptap/core";
import { fileUrl } from "../api";

export const PHOTO_TYPES = "image/*";
export const FILE_TYPES = ".pdf,.docx,.xlsx,.pptx,.txt,.csv,.md";

const PHOTO_SIDE_MAX = 2000;
const PNG_BYTES_MAX = 2 * 1024 * 1024;

export function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  const inKb = bytes / 1024;
  return inKb < 1024 ? `${Math.round(inKb)} KB` : `${(inKb / 1024).toFixed(1)} MB`;
}

// Redraws a photo before upload. That makes it smaller, turns it the right way
// up, and removes hidden details such as the place where it was taken.
// Anything the browser cannot redraw is sent as it is, for the server to judge.
export async function preparePhoto(file) {
  // Redrawing would stop an animation.
  if (["image/gif", "image/webp", "image/svg+xml"].includes(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, PHOTO_SIDE_MAX / Math.max(bitmap.width, bitmap.height));
    const isPng = file.type === "image/png";
    // Screenshots stay sharp unless they are very large.
    if (isPng && scale === 1 && file.size <= PNG_BYTES_MAX) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const type = isPng ? "image/webp" : "image/jpeg";
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

const readId = (element) => {
  const id = element.getAttribute("data-file-id");
  return /^[0-9a-f]{24}$/.test(id ?? "") ? id : null;
};
const block = { group: "block", atom: true, selectable: true, draggable: true };

// Both only understand files uploaded to this app. A picture pasted from
// another site has no `data-file-id`, so it is left out.
export const PhotoNode = Node.create({
  ...block,
  name: "image",
  addAttributes: () => ({ id: { default: null }, alt: { default: "" } }),
  parseHTML: () => [
    {
      tag: "img[data-file-id]",
      getAttrs: (el) => readId(el) !== null && { id: readId(el), alt: el.getAttribute("data-alt") ?? "" },
    },
  ],
  renderHTML: ({ node }) => [
    "img",
    { "data-file-id": node.attrs.id, "data-alt": node.attrs.alt, src: fileUrl(node.attrs.id), alt: node.attrs.alt || "Photo" },
  ],
});

export const FileNode = Node.create({
  ...block,
  name: "file",
  addAttributes: () => ({ id: { default: null }, name: { default: "" }, size: { default: 0 } }),
  parseHTML: () => [
    {
      tag: "div[data-file-id]",
      getAttrs: (el) =>
        readId(el) !== null && {
          id: readId(el),
          name: el.getAttribute("data-name") ?? "",
          size: Number.parseInt(el.getAttribute("data-size"), 10) || 0,
        },
    },
  ],
  renderHTML: ({ node: { attrs: { id, name, size } } }) => [
    "div",
    { "data-file-id": id, "data-name": name, "data-size": size },
    ["span", {}, name],
    ["span", {}, formatSize(size)],
  ],
});
