export abstract class StorageService {
  abstract upload(
    key: string,
    body: Buffer,
    contentType: string,
  ): Promise<void>;
  abstract download(key: string): Promise<Buffer>;
  abstract delete(key: string): Promise<void>;
  abstract exists(key: string): Promise<boolean>;
  abstract signDownload(key: string, expiresIn: number): Promise<string>;
  abstract checkBucket(): Promise<void>;
}
