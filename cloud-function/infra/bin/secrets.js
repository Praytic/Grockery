"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.instructionsSecretVersion = exports.instructionsSecret = void 0;
const gcp = require("@pulumi/gcp");
const fs = require("fs");
exports.instructionsSecret = new gcp.secretmanager.Secret("grockery-processing-instructions", {
    secretId: "grockery-processing-instructions",
    replication: {
        auto: {},
    },
});
exports.instructionsSecretVersion = new gcp.secretmanager.SecretVersion("grockery-processing-instructions-version", {
    secret: exports.instructionsSecret.id,
    secretData: fs.readFileSync("../../claude-project/instructions.md", "utf8"),
});
