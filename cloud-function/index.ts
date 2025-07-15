import * as pulumi from "@pulumi/pulumi";
import * as gcp from "@pulumi/gcp";

const config = new pulumi.Config("gcp");
const project = config.require("project");
const region = config.get("region") || "us-central1";

const websiteDomain = "grockery.praytic.com";

// Enable required APIs
const enableApis = [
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

// Firestore database for user data
const firestoreDatabase = new gcp.firestore.Database("grockery-firestore", {
    project: project,
    name: "(default)",
    locationId: region,
    type: "FIRESTORE_NATIVE",
    concurrencyMode: "OPTIMISTIC",
    appEngineIntegrationMode: "DISABLED",
}, {
    dependsOn: enableApis
});

const bucket = new gcp.storage.Bucket("grockery-source", {
    location: "US",
    uniformBucketLevelAccess: true,
});

const functionSource = new pulumi.asset.FileArchive(".");

const sourceObject = new gcp.storage.BucketObject("grockery-source-zip", {
    bucket: bucket.name,
    source: functionSource,
});

const instructionsSecret = new gcp.secretmanager.Secret("grockery-processing-instructions", {
    secretId: "grockery-processing-instructions",
    replication: {
        auto: {},
    },
});

const fs = require("fs");

new gcp.secretmanager.SecretVersion("grockery-processing-instructions-version", {
    secret: instructionsSecret.id,
    secretData: fs.readFileSync("instructions.md", "utf8"),
});

const cloudFunction = new gcp.cloudfunctionsv2.Function("grockery", {
    name: "grockery",
    location: region,
    description: "Grockery - AI-powered receipt processing with Anthropic API",
    
    buildConfig: {
        runtime: "python311",
        entryPoint: "grockery_processor",
        source: {
            storageSource: {
                bucket: bucket.name,
                object: sourceObject.name,
            },
        },
    },
    
    serviceConfig: {
        maxInstanceCount: 10,
        minInstanceCount: 0,
        availableMemory: "512Mi",
        timeoutSeconds: 540,
        environmentVariables: {
            GCP_PROJECT: project,
        },
        ingressSettings: "ALLOW_INTERNAL_AND_GCLB",
        allTrafficOnLatestRevision: true,
    },
});

new gcp.cloudfunctionsv2.FunctionIamMember("grockery-invoker", {
    project: project,
    location: region,
    cloudFunction: cloudFunction.name,
    role: "roles/cloudfunctions.invoker",
    member: "allUsers",
});

const websiteBucket = new gcp.storage.Bucket("grockery-website", {
    name: websiteDomain,
    location: "US",
    website: {
        mainPageSuffix: "index.html",
        notFoundPage: "index.html",
    },
    uniformBucketLevelAccess: true,
});

new gcp.storage.BucketObject("index-html", {
    bucket: websiteBucket.name,
    name: "index.html",
    source: new pulumi.asset.FileAsset("../index.html"),
    contentType: "text/html",
});

new gcp.storage.BucketObject("script-js", {
    bucket: websiteBucket.name,
    name: "script.js",
    source: new pulumi.asset.FileAsset("../script.js"),
    contentType: "application/javascript",
});

new gcp.storage.BucketObject("styles-css", {
    bucket: websiteBucket.name,
    name: "styles.css",
    source: new pulumi.asset.FileAsset("../styles.css"),
    contentType: "text/css",
});

new gcp.storage.BucketIAMBinding("website-bucket-iam", {
    bucket: websiteBucket.name,
    role: "roles/storage.objectViewer",
    members: ["allUsers"],
});

const backendBucket = new gcp.compute.BackendBucket("grockery-backend", {
    name: "grockery-backend",
    bucketName: websiteBucket.name,
    description: "Backend bucket for grockery website",
    enableCdn: true,
});

const functionNeg = new gcp.compute.RegionNetworkEndpointGroup("grockery-function-neg", {
    name: "grockery-function-neg",
    region: region,
    networkEndpointType: "SERVERLESS",
    cloudFunction: {
        function: cloudFunction.name,
    },
});

const functionBackendService = new gcp.compute.BackendService("grockery-function-backend", {
    name: "grockery-function-backend",
    description: "Backend service for Grockery Cloud Function",
    protocol: "HTTPS",
    backends: [{
        group: functionNeg.selfLink,
    }],
});

const sslCertificate = new gcp.compute.ManagedSslCertificate("grockery-ssl", {
    name: "grockery-ssl-v2",
    managed: {
        domains: [websiteDomain],
    },
    description: "SSL certificate for grockery.praytic.com - Recreated to fix provisioning",
}, {
    replaceOnChanges: ["name", "managed.domains"]
});

const urlMap = new gcp.compute.URLMap("grockery-url-map", {
    name: "grockery-url-map",
    description: "URL map for grockery website and API",
    defaultService: backendBucket.selfLink,
    pathMatchers: [{
        name: "main-matcher",
        defaultService: backendBucket.selfLink,
        pathRules: [{
            paths: ["/api/*"],
            service: functionBackendService.selfLink,
        }],
    }],
    hostRules: [{
        hosts: [websiteDomain],
        pathMatcher: "main-matcher",
    }],
});

const httpsProxy = new gcp.compute.TargetHttpsProxy("grockery-https-proxy", {
    name: "grockery-https-proxy",
    urlMap: urlMap.selfLink,
    sslCertificates: [sslCertificate.selfLink],
    description: "HTTPS proxy for grockery website and API",
});

const httpsForwardingRule = new gcp.compute.GlobalForwardingRule("grockery-https-forwarding-rule", {
    name: "grockery-https-forwarding-rule",
    target: httpsProxy.selfLink,
    portRange: "443",
    ipProtocol: "TCP",
    description: "HTTPS forwarding rule for grockery website and API",
});

const httpUrlMap = new gcp.compute.URLMap("grockery-http-url-map", {
    name: "grockery-http-url-map",
    description: "HTTP to HTTPS redirect for grockery website",
    defaultUrlRedirect: {
        redirectResponseCode: "MOVED_PERMANENTLY_DEFAULT",
        httpsRedirect: true,
        stripQuery: false,
    },  
});

const httpProxy = new gcp.compute.TargetHttpProxy("grockery-http-proxy", {
    name: "grockery-http-proxy",
    urlMap: httpUrlMap.selfLink,
    description: "HTTP proxy for grockery website redirect",
});

new gcp.compute.GlobalForwardingRule("grockery-http-forwarding-rule", {
    name: "grockery-http-forwarding-rule",
    target: httpProxy.selfLink,
    portRange: "80",
    ipProtocol: "TCP",
    description: "HTTP forwarding rule for grockery website redirect",
});

export const functionUrl = cloudFunction.url;
export const instructionsSecretName = instructionsSecret.name;
export const bucketName = bucket.name;
export const websiteUrl = `https://${websiteDomain}`;
export const apiUrl = `https://${websiteDomain}/api`;
export const loadBalancerIp = httpsForwardingRule.ipAddress;
export const sslCertificateStatus = sslCertificate.managed;
export const backendBucketName = backendBucket.name;