"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cloudFunctionInvoker = exports.cloudFunction = void 0;
const gcp = require("@pulumi/gcp");
const config_1 = require("./config");
const storage_1 = require("./storage");
const oauth_1 = require("./oauth");
const serviceAccount_1 = require("./serviceAccount");
exports.cloudFunction = new gcp.cloudfunctionsv2.Function("grockery", {
    name: "grockery",
    location: config_1.region,
    description: "Grockery - AI-powered receipt processing with Anthropic API",
    buildConfig: {
        runtime: "python311",
        entryPoint: "grockery_processor",
        source: {
            storageSource: {
                bucket: storage_1.bucket.name,
                object: storage_1.sourceObject.name,
            },
        },
    },
    serviceConfig: {
        maxInstanceCount: 10,
        minInstanceCount: 0,
        availableMemory: "512Mi",
        timeoutSeconds: 540,
        environmentVariables: {
            GCP_PROJECT: config_1.project,
            OAUTH_CLIENT_SECRET_NAME: oauth_1.oauthClientSecret.secretId,
            SHEETS_SERVICE_ACCOUNT_SECRET_NAME: serviceAccount_1.sheetsServiceAccountSecret.secretId,
        },
        ingressSettings: "ALLOW_INTERNAL_AND_GCLB",
        allTrafficOnLatestRevision: true,
    },
}, {
    dependsOn: config_1.enableApis
});
exports.cloudFunctionInvoker = new gcp.cloudfunctionsv2.FunctionIamMember("grockery-invoker", {
    project: config_1.project,
    location: config_1.region,
    cloudFunction: exports.cloudFunction.name,
    role: "roles/cloudfunctions.invoker",
    member: "allUsers",
});
