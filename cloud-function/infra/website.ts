import * as pulumi from "@pulumi/pulumi";
import * as gcp from "@pulumi/gcp";
import { websiteDomain } from "./config";
import { oauthClient } from "./oauth";
import * as fs from "fs";
import * as path from "path";

export const websiteBucket = new gcp.storage.Bucket("grockery-website", {
    name: websiteDomain,
    location: "US",
    website: {
        mainPageSuffix: "index.html",
        notFoundPage: "index.html",
    },
    uniformBucketLevelAccess: true,
});

const processedIndexHtml = pulumi.all([oauthClient.clientId]).apply(([clientId]) => {
    const htmlPath = path.resolve(__dirname, "../../../web/index.html");
    const htmlContent = fs.readFileSync(htmlPath, "utf8");
    const processedContent = htmlContent.replace(/OAUTH_CLIENT_ID_PLACEHOLDER/g, clientId);
    return processedContent;
});

export const indexHtml = new gcp.storage.BucketObject("index-html", {
    bucket: websiteBucket.name,
    name: "index.html",
    source: processedIndexHtml.apply(content => new pulumi.asset.StringAsset(content)),
    contentType: "text/html",
});

export const scriptJs = new gcp.storage.BucketObject("script-js", {
    bucket: websiteBucket.name,
    name: "script.js",
    source: new pulumi.asset.FileAsset("../../web/script.js"),
    contentType: "application/javascript",
});

export const stylesCss = new gcp.storage.BucketObject("styles-css", {
    bucket: websiteBucket.name,
    name: "styles.css",
    source: new pulumi.asset.FileAsset("../../web/styles.css"),
    contentType: "text/css",
});

export const websiteBucketIam = new gcp.storage.BucketIAMBinding("website-bucket-iam", {
    bucket: websiteBucket.name,
    role: "roles/storage.objectViewer",
    members: ["allUsers"],
});