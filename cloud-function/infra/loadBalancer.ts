import * as gcp from "@pulumi/gcp";
import { websiteBucket } from "./website";
import { websiteDomain } from "./config";
import { cloudFunction } from "./cloudFunction";

// Backend bucket for serving static website content
export const backendBucket = new gcp.compute.BackendBucket("grockery-backend", {
    bucketName: websiteBucket.name,
    description: "Backend bucket for static website",
    enableCdn: false,
    customResponseHeaders: ["x-custom-header:test"],
});

// Network Endpoint Group for the Cloud Function
export const functionNeg = new gcp.compute.RegionNetworkEndpointGroup("grockery-function-neg", {
    name: "grockery-function-neg",
    region: "us-central1",
    networkEndpointType: "SERVERLESS",
    cloudFunction: {
        function: cloudFunction.name,
    },
});

// Backend service for the Cloud Function
export const functionBackend = new gcp.compute.BackendService("grockery-function-backend", {
    name: "grockery-function-backend",
    protocol: "HTTPS",
    backends: [{
        group: functionNeg.selfLink,
    }],
});

// Main URL Map for routing (must be created first)
export const urlMap = new gcp.compute.URLMap("grockery-url-map", {
    name: "grockery-url-map",
    description: "URL map for grockery website and API",
    defaultService: backendBucket.selfLink,
    pathMatchers: [{
        name: "api-matcher",
        defaultService: backendBucket.selfLink,
        pathRules: [{
            paths: ["/api/*"],
            service: functionBackend.selfLink,
        }],
    }],
    hostRules: [{
        hosts: [websiteDomain],
        pathMatcher: "api-matcher",
    }],
});

// Get reference to existing SSL certificate (don't recreate)
const existingSslCert = gcp.compute.ManagedSslCertificate.get("grockery-ssl-v2", "grockery-ssl-v2");

// Create HTTPS Target Proxy pointing to existing SSL cert
export const httpsProxy = new gcp.compute.TargetHttpsProxy("grockery-https-proxy", {
    name: "grockery-https-proxy",
    description: "HTTPS proxy for grockery website and API",
    urlMap: urlMap.selfLink,
    sslCertificates: [existingSslCert.selfLink],
});

// HTTP URL Map for redirect to HTTPS
export const httpUrlMap = new gcp.compute.URLMap("grockery-http-url-map", {
    name: "grockery-http-url-map",
    description: "HTTP to HTTPS redirect for grockery website and API",
    defaultUrlRedirect: {
        redirectResponseCode: "MOVED_PERMANENTLY_DEFAULT",
        httpsRedirect: true,
        stripQuery: false,
    },
});

// HTTPS proxy now created above with proper SSL certificate reference

// HTTP Target Proxy
export const httpProxy = new gcp.compute.TargetHttpProxy("grockery-http-proxy", {
    name: "grockery-http-proxy",
    urlMap: httpUrlMap.selfLink,
});

// Use existing IP address
const existingIpAddress = "34.102.253.192";

// HTTPS Global Forwarding Rule (main entry point)
export const httpsForwardingRule = new gcp.compute.GlobalForwardingRule("grockery-https-forwarding-rule", {
    name: "grockery-https-forwarding-rule",
    target: httpsProxy.selfLink,
    portRange: "443",
    ipAddress: existingIpAddress,
});

// HTTP Global Forwarding Rule (redirects to HTTPS)
export const httpForwardingRule = new gcp.compute.GlobalForwardingRule("grockery-http-forwarding-rule", {
    name: "grockery-http-forwarding-rule",
    target: httpProxy.selfLink,
    portRange: "80",
    ipAddress: existingIpAddress,
});

// Website bucket public access (already exists from website.ts)