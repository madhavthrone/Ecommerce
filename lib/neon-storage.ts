import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const uploadsBucket = "uploads";
let client: S3Client | undefined;

export function hasNeonStorageConfiguration() {
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY &&
      process.env.AWS_ENDPOINT_URL_S3 &&
      process.env.AWS_REGION,
  );
}

function getS3Client() {
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION;

  if (!accessKeyId || !secretAccessKey || !endpoint || !region) {
    throw new Error("Neon Object Storage is not configured.");
  }

  client ??= new S3Client({
    endpoint,
    region,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
  return client;
}

export async function putUpload({
  key,
  body,
  contentType,
}: {
  key: string;
  body: Uint8Array;
  contentType: string;
}) {
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: uploadsBucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "private, max-age=3600, immutable",
    }),
  );

  return `/api/uploads/${encodeURIComponent(key)}`;
}

export async function getUpload(key: string) {
  return getS3Client().send(
    new GetObjectCommand({ Bucket: uploadsBucket, Key: key }),
  );
}
