import "./config";
import "./storage";
import "./secrets";
import "./serviceAccount";
import "./oauth";
import "./cloudFunction";
import "./website";
import "./loadBalancer";

import { websiteDomain } from "./config";
import { bucket } from "./storage";
import { instructionsSecret } from "./secrets";
import { cloudFunction } from "./cloudFunction";
import { backendBucket, httpsForwardingRule, sslCertificate } from "./loadBalancer";
import { oauthClient } from "./oauth";

export const functionUrl = cloudFunction.url;
export const instructionsSecretName = instructionsSecret.name;
export const bucketName = bucket.name;
export const websiteUrl = `https://${websiteDomain}`;
export const apiUrl = `https://${websiteDomain}/api`;
export const loadBalancerIp = httpsForwardingRule.ipAddress;
export const sslCertificateStatus = sslCertificate.managed;
export const backendBucketName = backendBucket.name;
export const oauthClientId = oauthClient.clientId;
export const oauthClientName = oauthClient.name;