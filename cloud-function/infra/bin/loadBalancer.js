"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.httpForwardingRule = exports.httpsForwardingRule = exports.globalAddress = exports.httpProxy = exports.httpsProxy = exports.httpUrlMap = exports.urlMap = exports.sslCertificate = exports.functionBackend = exports.functionNeg = exports.backendBucket = void 0;
const gcp = require("@pulumi/gcp");
const website_1 = require("./website");
const config_1 = require("./config");
const cloudFunction_1 = require("./cloudFunction");
// Backend bucket for serving static website content
exports.backendBucket = new gcp.compute.BackendBucket("grockery-backend", {
    bucketName: website_1.websiteBucket.name,
    description: "Backend bucket for static website",
    enableCdn: false,
});
// Network Endpoint Group for the Cloud Function
exports.functionNeg = new gcp.compute.RegionNetworkEndpointGroup("grockery-function-neg", {
    name: "grockery-function-neg",
    region: "us-central1",
    networkEndpointType: "SERVERLESS",
    cloudFunction: {
        function: cloudFunction_1.cloudFunction.name,
    },
});
// Backend service for the Cloud Function
exports.functionBackend = new gcp.compute.BackendService("grockery-function-backend", {
    name: "grockery-function-backend",
    protocol: "HTTPS",
    backends: [{
            group: exports.functionNeg.selfLink,
        }],
});
// SSL Certificate for HTTPS
exports.sslCertificate = new gcp.compute.ManagedSslCertificate("grockery-ssl-v2", {
    name: "grockery-ssl-v2",
    managed: {
        domains: [config_1.websiteDomain],
    },
});
// Main URL Map for routing
exports.urlMap = new gcp.compute.URLMap("grockery-url-map", {
    name: "grockery-url-map",
    defaultService: exports.backendBucket.selfLink,
    pathMatchers: [{
            name: "api-matcher",
            defaultService: exports.functionBackend.selfLink,
            pathRules: [{
                    paths: ["/api/*"],
                    service: exports.functionBackend.selfLink,
                }],
        }],
    hostRules: [{
            hosts: [config_1.websiteDomain],
            pathMatcher: "api-matcher",
        }],
});
// HTTP URL Map for redirect to HTTPS
exports.httpUrlMap = new gcp.compute.URLMap("grockery-http-url-map", {
    name: "grockery-http-url-map",
    defaultUrlRedirect: {
        redirectResponseCode: "MOVED_PERMANENTLY_DEFAULT",
        httpsRedirect: true,
        stripQuery: false,
    },
});
// HTTPS Target Proxy
exports.httpsProxy = new gcp.compute.TargetHttpsProxy("grockery-https-proxy", {
    name: "grockery-https-proxy",
    urlMap: exports.urlMap.selfLink,
    sslCertificates: [exports.sslCertificate.selfLink],
});
// HTTP Target Proxy
exports.httpProxy = new gcp.compute.TargetHttpProxy("grockery-http-proxy", {
    name: "grockery-http-proxy",
    urlMap: exports.httpUrlMap.selfLink,
});
// Global IP Address
exports.globalAddress = new gcp.compute.GlobalAddress("grockery-ip", {
    name: "grockery-ip",
});
// HTTPS Global Forwarding Rule (main entry point)
exports.httpsForwardingRule = new gcp.compute.GlobalForwardingRule("grockery-https-forwarding-rule", {
    name: "grockery-https-forwarding-rule",
    target: exports.httpsProxy.selfLink,
    portRange: "443",
    ipAddress: exports.globalAddress.address,
});
// HTTP Global Forwarding Rule (redirects to HTTPS)
exports.httpForwardingRule = new gcp.compute.GlobalForwardingRule("grockery-http-forwarding-rule", {
    name: "grockery-http-forwarding-rule",
    target: exports.httpProxy.selfLink,
    portRange: "80",
    ipAddress: exports.globalAddress.address,
});
// Website bucket public access (already exists from website.ts)
