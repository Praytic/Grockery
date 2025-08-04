"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.websiteBucketIam = exports.stylesCss = exports.scriptJs = exports.indexHtml = exports.websiteBucket = void 0;
const pulumi = require("@pulumi/pulumi");
const gcp = require("@pulumi/gcp");
const config_1 = require("./config");
const oauth_1 = require("./oauth");
const fs = require("fs");
const path = require("path");
exports.websiteBucket = new gcp.storage.Bucket("grockery-website", {
    name: config_1.websiteDomain,
    location: "US",
    website: {
        mainPageSuffix: "index.html",
        notFoundPage: "index.html",
    },
    uniformBucketLevelAccess: true,
});
const processedIndexHtml = pulumi.all([oauth_1.oauthClient.clientId]).apply(([clientId]) => {
    const htmlPath = path.resolve(__dirname, "../../../web/index.html");
    const htmlContent = fs.readFileSync(htmlPath, "utf8");
    const processedContent = htmlContent.replace(/OAUTH_CLIENT_ID_PLACEHOLDER/g, clientId);
    return processedContent;
});
exports.indexHtml = new gcp.storage.BucketObject("index-html", {
    bucket: exports.websiteBucket.name,
    name: "index.html",
    source: processedIndexHtml.apply(content => new pulumi.asset.StringAsset(content)),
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
