export function injectProfilePicture(
  typstSource: string,
  profilePicture?: string,
): string {
  if (!profilePicture) {
    return typstSource.replace(/__PROFILE_PICTURE__/g, "none");
  }

  const match = profilePicture.match(/^data:image\/([^;]+);base64,(.+)$/);
  if (!match) {
    return typstSource.replace(/__PROFILE_PICTURE__/g, "none");
  }

  let format = match[1];
  if (format === "svg+xml") {
    format = "svg";
  }
  if (format === "jpeg") {
    format = "jpg";
  }
  const base64Payload = match[2];

  const lines = typstSource.split("\n");
  let insertIndex = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().startsWith("#import")) {
      insertIndex = i + 1;
    }
  }
  lines.splice(
    insertIndex,
    0,
    "",
    `#import "@preview/based:0.2.0": base64`,
    `#let pfp-bytes = base64.decode("${base64Payload}")`,
    `#let pfp-image = image(pfp-bytes, format: "${format}")`,
  );

  return lines.join("\n").replace(/__PROFILE_PICTURE__/g, "pfp-image");
}
