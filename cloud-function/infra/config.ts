import * as pulumi from "@pulumi/pulumi";
import * as gcp from "@pulumi/gcp";

export const config = new pulumi.Config("gcp");
export const project = config.require("project");
export const region = config.get("region") || "us-central1";
export const websiteDomain = "grockery.praytic.com";

export const enableApis = [
    "cloudfunctions.googleapis.com",
    "sheets.googleapis.com",
    "drive.googleapis.com",
    "firestore.googleapis.com",
    "secretmanager.googleapis.com"
].map(api => new gcp.projects.Service(`enable-${api.replace(/\./g, '-')}`, {
    project: project,
    service: api,
    disableOnDestroy: false,
}));