const Minio = require("minio");

const MINIO_ENDPOINT = process.env.MINIO_ENDPOINT || "localhost:9000";
const MINIO_ACCESS_KEY = process.env.MINIO_ACCESS_KEY || "minioadmin";
const MINIO_SECRET_KEY = process.env.MINIO_SECRET_KEY || "minioadmin";
const MINIO_BUCKET = process.env.MINIO_BUCKET || "kaspi-images";
const MINIO_PUBLIC_ENDPOINT = process.env.MINIO_PUBLIC_ENDPOINT || null;

function parseEndpoint(endpoint) {
  const hasProtocol = endpoint.startsWith("http://") || endpoint.startsWith("https://");
  const url = new URL(hasProtocol ? endpoint : `http://${endpoint}`);
  return {
    endPoint: url.hostname,
    port: url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80,
    useSSL: url.protocol === "https:"
  };
}

const { endPoint, port, useSSL } = parseEndpoint(MINIO_ENDPOINT);

const minioClient = new Minio.Client({
  endPoint,
  port,
  useSSL,
  accessKey: MINIO_ACCESS_KEY,
  secretKey: MINIO_SECRET_KEY
});

async function ensureBucket() {
  const exists = await minioClient.bucketExists(MINIO_BUCKET);
  if (!exists) {
    await minioClient.makeBucket(MINIO_BUCKET, "us-east-1");
  }
}

module.exports = {
  minioClient,
  ensureBucket,
  MINIO_BUCKET,
  MINIO_PUBLIC_ENDPOINT
};
