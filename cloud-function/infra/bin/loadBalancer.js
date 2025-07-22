"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.httpForwardingRule = exports.httpProxy = exports.httpUrlMap = exports.httpsForwardingRule = exports.httpsProxy = exports.urlMap = exports.sslCertificate = exports.functionBackendService = exports.functionNeg = exports.backendBucket = void 0;
const gcp = require("@pulumi/gcp");
const config_1 = require("./config");
const cloudFunction_1 = require("./cloudFunction");
const website_1 = require("./website");
exports.backendBucket = new gcp.compute.BackendBucket("grockery-backend", {
    name: "grockery-backend",
    bucketName: website_1.websiteBucket.name,
    description: "Backend bucket for grockery website",
    enableCdn: true,
});
exports.functionNeg = new gcp.compute.RegionNetworkEndpointGroup("grockery-function-neg", {
    name: "grockery-function-neg",
    region: config_1.region,
    networkEndpointType: "SERVERLESS",
    cloudFunction: {
        function: cloudFunction_1.cloudFunction.name,
    },
});
exports.functionBackendService = new gcp.compute.BackendService("grockery-function-backend", {
    name: "grockery-function-backend",
    description: "Backend service for Grockery Cloud Function",
    protocol: "HTTPS",
    backends: [{
            group: exports.functionNeg.selfLink,
        }],
});
exports.sslCertificate = new gcp.compute.ManagedSslCertificate("grockery-ssl-v2", {
    name: "grockery-ssl-v2",
    managed: {
        domains: [config_1.websiteDomain],
    },
    description: "SSL certificate for grockery.praytic.com",
});
exports.urlMap = new gcp.compute.URLMap("grockery-url-map", {
    name: "grockery-url-map",
    description: "URL map for grockery website and API",
    defaultService: exports.backendBucket.selfLink,
    pathMatchers: [{
            name: "main-matcher",
            defaultService: exports.backendBucket.selfLink,
            pathRules: [{
                    paths: ["/api/*"],
                    service: exports.functionBackendService.selfLink,
                }],
        }],
    hostRules: [{
            hosts: [config_1.websiteDomain],
            pathMatcher: "main-matcher",
        }],
});
exports.httpsProxy = new gcp.compute.TargetHttpsProxy("grockery-https-proxy", {
    name: "grockery-https-proxy",
    urlMap: exports.urlMap.selfLink,
    sslCertificates: [exports.sslCertificate.selfLink],
    description: "HTTPS proxy for grockery website and API",
});
exports.httpsForwardingRule = new gcp.compute.GlobalForwardingRule("grockery-https-forwarding-rule", {
    name: "grockery-https-forwarding-rule",
    target: exports.httpsProxy.selfLink,
    portRange: "443",
    ipProtocol: "TCP",
    description: "HTTPS forwarding rule for grockery website and API",
});
exports.httpUrlMap = new gcp.compute.URLMap("grockery-http-url-map", {
    name: "grockery-http-url-map",
    description: "HTTP to HTTPS redirect for grockery website",
    defaultUrlRedirect: {
        redirectResponseCode: "MOVED_PERMANENTLY_DEFAULT",
        httpsRedirect: true,
        stripQuery: false,
    },
});
exports.httpProxy = new gcp.compute.TargetHttpProxy("grockery-http-proxy", {
    name: "grockery-http-proxy",
    urlMap: exports.httpUrlMap.selfLink,
    description: "HTTP proxy for grockery website redirect",
});
exports.httpForwardingRule = new gcp.compute.GlobalForwardingRule("grockery-http-forwarding-rule", {
    name: "grockery-http-forwarding-rule",
    target: exports.httpProxy.selfLink,
    portRange: "80",
    ipProtocol: "TCP",
    description: "HTTP forwarding rule for grockery website redirect",
});
