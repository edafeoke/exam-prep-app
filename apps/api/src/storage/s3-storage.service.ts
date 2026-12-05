import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { readEnvironment } from '../config/environment';
import { StorageService } from './storage.service';

@Injectable()
export class S3StorageService
  extends StorageService
  implements OnModuleDestroy
{
  private readonly env = readEnvironment();
  private readonly bucket = this.env.S3_BUCKET;
  private readonly options = {
    region: this.env.S3_REGION,
    forcePathStyle: this.env.S3_FORCE_PATH_STYLE,
    credentials: {
      accessKeyId: this.env.S3_ACCESS_KEY,
      secretAccessKey: this.env.S3_SECRET_KEY,
    },
  };
  private readonly s3 = new S3Client({
    ...this.options,
    endpoint: this.env.S3_ENDPOINT,
  });
  private readonly signer = this.env.S3_SIGNING_ENDPOINT
    ? new S3Client({ ...this.options, endpoint: this.env.S3_SIGNING_ENDPOINT })
    : this.s3;

  async upload(key: string, body: Buffer, contentType: string) {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  async download(key: string) {
    const response = await this.s3.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    if (!response.Body) throw new Error('S3 returned an empty response body');
    return Buffer.from(await response.Body.transformToByteArray());
  }

  async delete(key: string) {
    await this.s3.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  async exists(key: string) {
    try {
      await this.s3.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return true;
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        '$metadata' in error &&
        (error.$metadata as { httpStatusCode?: number }).httpStatusCode === 404
      ) {
        return false;
      }
      throw error;
    }
  }

  async signDownload(key: string, expiresIn: number) {
    return getSignedUrl(
      this.signer,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      {
        expiresIn,
      },
    );
  }

  async checkBucket() {
    await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }), {
      abortSignal: AbortSignal.timeout(3000),
    });
  }

  onModuleDestroy() {
    this.s3.destroy();
    if (this.signer !== this.s3) this.signer.destroy();
  }
}
