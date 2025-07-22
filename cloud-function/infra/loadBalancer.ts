import * as gcp from "@pulumi/gcp";
import { region, websiteDomain } from "./config";
import { cloudFunction } from "./cloudFunction";
import { websiteBucket } from "./website";

export const backendBucket = new gcp.compute.BackendBucket("grockery-backend", {
    name: "grockery-backend",
    bucketName: websiteBucket.name,
    description: "Backend bucket for grockery website",
    enableCdn: true,
});

export const functionNeg = new gcp.compute.RegionNetworkEndpointGroup("grockery-function-neg", {
    name: "grockery-function-neg",
    region: region,
    networkEndpointType: "SERVERLESS",
    cloudFunction: {
        function: cloudFunction.name,
    },
});

export const functionBackendService = new gcp.compute.BackendService("grockery-function-backend", {
    name: "grockery-function-backend",
    description: "Backend service for Grockery Cloud Function",
    protocol: "HTTPS",
    backends: [{
        group: functionNeg.selfLink,
    }],
});

export const sslCertificate = new gcp.compute.ManagedSslCertificate("grockery-ssl-v2", {
    name: "grockery-ssl-v2",
    managed: {
        domains: [websiteDomain],
    },
    description: "SSL certificate for grockery.praytic.com",
});

export const urlMap = new gcp.compute.URLMap("grockery-url-map", {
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

export const httpsProxy = new gcp.compute.TargetHttpsProxy("grockery-https-proxy", {
    name: "grockery-https-proxy",
    urlMap: urlMap.selfLink,
    sslCertificates: [sslCertificate.selfLink],
    description: "HTTPS proxy for grockery website and API",
});

export const httpsForwardingRule = new gcp.compute.GlobalForwardingRule("grockery-https-forwarding-rule", {
    name: "grockery-https-forwarding-rule",
    target: httpsProxy.selfLink,
    portRange: "443",
    ipProtocol: "TCP",
    description: "HTTPS forwarding rule for grockery website and API",
});

export const httpUrlMap = new gcp.compute.URLMap("grockery-http-url-map", {
    name: "grockery-http-url-map",
    description: "HTTP to HTTPS redirect for grockery website",
    defaultUrlRedirect: {
        redirectResponseCode: "MOVED_PERMANENTLY_DEFAULT",
        httpsRedirect: true,
        stripQuery: false,
    },  
});

export const httpProxy = new gcp.compute.TargetHttpProxy("grockery-http-proxy", {
    name: "grockery-http-proxy",
    urlMap: httpUrlMap.selfLink,
    description: "HTTP proxy for grockery website redirect",
});

export const httpForwardingRule = new gcp.compute.GlobalForwardingRule("grockery-http-forwarding-rule", {
    name: "grockery-http-forwarding-rule",
    target: httpProxy.selfLink,
    portRange: "80",
    ipProtocol: "TCP",
    description: "HTTP forwarding rule for grockery website redirect",
});