"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sheetsServiceAccountEditor = exports.sheetsServiceAccountSecretVersion = exports.sheetsServiceAccountSecret = exports.sheetsServiceAccountKey = exports.sheetsServiceAccount = void 0;
const pulumi = require("@pulumi/pulumi");
const gcp = require("@pulumi/gcp");
const config_1 = require("./config");
exports.sheetsServiceAccount = new gcp.serviceaccount.Account("grockery-sheets-service-account", {
    accountId: "grockery-sheets-sa",
    displayName: "Grockery Sheets Service Account",
    description: "Service account for creating and managing Google Sheets",
});
exports.sheetsServiceAccountKey = new gcp.serviceaccount.Key("grockery-sheets-service-account-key", {
    serviceAccountId: exports.sheetsServiceAccount.name,
    publicKeyType: "TYPE_X509_PEM_FILE",
});
exports.sheetsServiceAccountSecret = new gcp.secretmanager.Secret("grockery-sheets-service-account-key", {
    secretId: "grockery-sheets-service-account-key",
    replication: {
        auto: {},
    },
});
exports.sheetsServiceAccountSecretVersion = new gcp.secretmanager.SecretVersion("grockery-sheets-service-account-key-version", {
    secret: exports.sheetsServiceAccountSecret.id,
    secretData: exports.sheetsServiceAccountKey.privateKey,
});
exports.sheetsServiceAccountEditor = new gcp.projects.IAMMember("sheets-service-account-editor", {
    project: config_1.project,
    role: "roles/editor",
    member: pulumi.interpolate `serviceAccount:${exports.sheetsServiceAccount.email}`,
});
