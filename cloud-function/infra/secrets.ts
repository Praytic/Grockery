import * as gcp from "@pulumi/gcp";

const fs = require("fs");

export const instructionsSecret = new gcp.secretmanager.Secret("grockery-processing-instructions", {
    secretId: "grockery-processing-instructions",
    replication: {
        auto: {},
    },
});

export const instructionsSecretVersion = new gcp.secretmanager.SecretVersion("grockery-processing-instructions-version", {
    secret: instructionsSecret.id,
    secretData: fs.readFileSync("../../claude-project/instructions.md", "utf8"),
});