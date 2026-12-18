import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export function isNeonS3Configured(): boolean {
  return Boolean(
    process.env.AWS_ENDPOINT_URL_S3 &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY
  );
}

function getBucketName(): string {
  return process.env.AWS_S3_BUCKET || "eventscity";
}

const globalForS3 = globalThis as unknown as {
  efS3Client?: S3Client;
  efS3BucketChecked?: boolean;
};

function getS3Client(): S3Client {
  if (!globalForS3.efS3Client) {
    globalForS3.efS3Client = new S3Client({
      region: process.env.AWS_REGION || "us-east-2",
      endpoint: process.env.AWS_ENDPOINT_URL_S3,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
      },
      forcePathStyle: true,
    });
  }
  return globalForS3.efS3Client;
}

async function ensureBucket(client: S3Client, bucket: string) {
  if (globalForS3.efS3BucketChecked) return;
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    globalForS3.efS3BucketChecked = true;
  } catch {
    await client.send(new CreateBucketCommand({ Bucket: bucket })).catch(() => {});
    globalForS3.efS3BucketChecked = true;
  }
}

export async function uploadToNeonS3(params: {
  key: string;
  body: Buffer;
  contentType: string;
}) {
  const client = getS3Client();
  const bucket = getBucketName();
  await ensureBucket(client, bucket);
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    })
  );
}

export async function getFromNeonS3(
  key: string
): Promise<{ body: Uint8Array; contentType?: string } | null> {
  if (!isNeonS3Configured()) return null;
  const client = getS3Client();
  const bucket = getBucketName();
  try {
    const res = await client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      })
    );
    if (!res.Body) return null;
    const bytes = await res.Body.transformToByteArray();
    return { body: bytes, contentType: res.ContentType };
  } catch {
    return null;
  }
}
