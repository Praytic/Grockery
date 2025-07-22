"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sourceObject = exports.functionSource = exports.bucket = void 0;
const pulumi = require("@pulumi/pulumi");
const gcp = require("@pulumi/gcp");
exports.bucket = new gcp.storage.Bucket("grockery-source", {
    location: "US",
    uniformBucketLevelAccess: true,
});
exports.functionSource = new pulumi.asset.FileArchive("../src");
exports.sourceObject = new gcp.storage.BucketObject("grockery-source-zip", {
    bucket: exports.bucket.name,
    source: exports.functionSource,
});
