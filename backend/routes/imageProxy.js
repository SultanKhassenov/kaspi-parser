/**
 * Прокси для выдачи изображений из MinIO.
 */
const express = require("express");
const { minioClient, MINIO_BUCKET } = require("../services/minioClient");

const router = express.Router();

router.get("/*", async (req, res, next) => {
  try {
    const key = req.path.slice(1);
    const stream = await minioClient.getObject(MINIO_BUCKET, key);
    
    const stat = await minioClient.statObject(MINIO_BUCKET, key);
    if (stat.metaData["content-type"]) {
      res.set("Content-Type", stat.metaData["content-type"]);
    }
    
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
