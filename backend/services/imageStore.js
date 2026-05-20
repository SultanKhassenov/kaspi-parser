/**
 * Загрузка изображений товаров и сохранение в MinIO.
 */
const axios = require("axios");
const path = require("path");
const crypto = require("crypto");
const { minioClient, MINIO_BUCKET, ensureBucket } = require("./minioClient");

const PRESIGNED_EXPIRY_SECONDS = Number(process.env.PRESIGNED_EXPIRY_SECONDS || 86400);

function slugify(text) {
  return String(text || "product")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

function extFromContentType(contentType) {
  if (!contentType) return "jpg";
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("jpeg") || contentType.includes("jpg")) return "jpg";
  return "jpg";
}

async function downloadStream(url) {
  const response = await axios.get(url, {
    responseType: "stream",
    timeout: 15000,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36"
    }
  });
  return response;
}

async function uploadImagesFromUrls(urls, title) {
  if (!Array.isArray(urls) || urls.length === 0) return [];
  const debug = process.env.DEBUG === "true";

  // Проверяем что MinIO доступен и bucket создан
  try {
    await ensureBucket();
  } catch (err) {
    const error = new Error("MinIO недоступен. Запустите MinIO и повторите запрос.");
    error.status = 503;
    throw error;
  }

  // Создаем префикс из названия товара (например: "iphone-15-pro" -> images/iphone-15-pro/)
  const prefix = slugify(title);
  const limited = urls.filter(Boolean);

  const results = [];
  for (const url of limited) {
    const response = await downloadStream(url);
    if (debug) console.log("[image] download:", url);
    const ext = extFromContentType(response.headers["content-type"]);
    const key = path.posix.join(
      "images",
      prefix,
      `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`
    );

    await minioClient.putObject(
      MINIO_BUCKET,
      key,
      response.data,
      undefined,
      {
        "Content-Type": response.headers["content-type"] || "image/jpeg"
      }
    );

    const proxyUrl = `/images/${key}`;
    results.push({ key, url: proxyUrl });
    if (debug) console.log("[image] stored:", key, "->", proxyUrl);
  }

  return results;
}

module.exports = { uploadImagesFromUrls };
