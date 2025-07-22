"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.websiteBucketIam = exports.stylesCss = exports.scriptJs = exports.indexHtml = exports.websiteBucket = void 0;
const pulumi = require("@pulumi/pulumi");
const gcp = require("@pulumi/gcp");
const config_1 = require("./config");
exports.websiteBucket = new gcp.storage.Bucket("grockery-website", {
    name: config_1.websiteDomain,
    location: "US",
    website: {
        mainPageSuffix: "index.html",
        notFoundPage: "index.html",
    },
    uniformBucketLevelAccess: true,
});
exports.indexHtml = new gcp.storage.BucketObject("index-html", {
    bucket: exports.websiteBucket.name,
    name: "index.html",
    source: new pulumi.asset.FileAsset("../../web/index.html"),
    contentType: "text/html",
});
exports.scriptJs = new gcp.storage.BucketObject("script-js", {
    bucket: exports.websiteBucket.name,
    name: "script.js",
    source: new pulumi.asset.FileAsset("../../web/script.js"),
    contentType: "application/javascript",
});
exports.stylesCss = new gcp.storage.BucketObject("styles-css", {
    bucket: exports.websiteBucket.name,
    name: "styles.css",
    source: new pulumi.asset.FileAsset("../../web/styles.css"),
    contentType: "text/css",
});
exports.websiteBucketIam = new gcp.storage.BucketIAMBinding("website-bucket-iam", {
    bucket: exports.websiteBucket.name,
    role: "roles/storage.objectViewer",
    members: ["allUsers"],
});
