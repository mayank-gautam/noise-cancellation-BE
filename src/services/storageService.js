import fs from "fs";
import path from "path";

export async function storeAudio(filePath) {
  const targetDir = path.join("stored");
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir);
  const fileName = path.basename(filePath);
  const destPath = path.join(targetDir, fileName);

  await fs.promises.copyFile(filePath, destPath);
  return destPath;
}
