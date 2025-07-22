"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.oauthClientSecretVersion = exports.oauthClientSecret = exports.oauthClientCredential = exports.oauthClient = void 0;
const pulumi = require("@pulumi/pulumi");
const gcp = require("@pulumi/gcp");
const config_1 = require("./config");
exports.oauthClient = new gcp.iam.OauthClient("grockery-oauth-client", {
    displayName: "Grockery Web Application",
    description: "OAuth client for Grockery web application authentication",
    location: "global",
    oauthClientId: "grockery-web-client",
    clientType: "CONFIDENTIAL_CLIENT",
    allowedGrantTypes: ["authorization_code_grant"],
    allowedRedirectUris: [
        `https://${config_1.websiteDomain}`,
        "http://localhost:8000"
    ],
    allowedScopes: ["openid", "email"],
});
exports.oauthClientCredential = new gcp.iam.OauthClientCredential("grockery-oauth-client-credential", {
    oauthclient: "grockery-web-client",
    location: "global",
    oauthClientCredentialId: "grockery-credential",
});
exports.oauthClientSecret = new gcp.secretmanager.Secret("grockery-oauth-client", {
    secretId: "grockery-oauth-client",
    replication: {
        auto: {},
    },
});
exports.oauthClientSecretVersion = new gcp.secretmanager.SecretVersion("grockery-oauth-client-version", {
    secret: exports.oauthClientSecret.id,
    secretData: pulumi.jsonStringify({
        web: {
            client_id: exports.oauthClient.clientId,
            project_id: config_1.project,
            auth_uri: "https://accounts.google.com/o/oauth2/auth",
            token_uri: "https://oauth2.googleapis.com/token",
            auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
            client_secret: exports.oauthClientCredential.clientSecret,
            redirect_uris: [
                `https://${config_1.websiteDomain}`,
                "http://localhost:8000"
            ],
            javascript_origins: [
                `https://${config_1.websiteDomain}`,
                "http://localhost:8000"
            ]
        }
    }),
});
