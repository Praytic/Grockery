import * as pulumi from "@pulumi/pulumi";
export declare const bucket: import("@pulumi/gcp/storage/bucket").Bucket;
export declare const functionSource: pulumi.asset.FileArchive;
export declare const sourceObject: import("@pulumi/gcp/storage/bucketObject").BucketObject;
