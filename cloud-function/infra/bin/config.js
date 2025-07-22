"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.enableApis = exports.websiteDomain = exports.region = exports.project = exports.config = void 0;
const pulumi = require("@pulumi/pulumi");
const gcp = require("@pulumi/gcp");
exports.config = new pulumi.Config("gcp");
exports.project = exports.config.require("project");
exports.region = exports.config.get("region") || "us-central1";
exports.websiteDomain = "grockery.praytic.com";
exports.enableApis = [
    "cloudfunctions.googleapis.com",
    "sheets.googleapis.com",
    "drive.googleapis.com",
    "firestore.googleapis.com",
    "secretmanager.googleapis.com"
].map(api => new gcp.projects.Service(`enable-${api.replace(/\./g, '-')}`, {
    project: exports.project,
    service: api,
    disableOnDestroy: false,
}));
