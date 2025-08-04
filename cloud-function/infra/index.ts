import { websiteDomain } from "./config";
import "./storage";
import "./secrets";
import "./serviceAccount";
import "./oauth";
import "./cloudFunction";
import "./website";
import "./loadBalancer";

import { bucket } from "./storage";
import { instructionsSecret } from "./secrets";
import { cloudFunction } from "./cloudFunction";
import { oauthClient } from "./oauth";

export const functionUrl = cloudFunction.url;
export const instructionsSecretName = instructionsSecret.name;
export const bucketName = bucket.name;
export const websiteUrl = `https://${websiteDomain}`;
export const apiUrl = `https://${websiteDomain}/api`;
export const loadBalancerIp = "34.102.253.192";
export const publicAccessControl = "managed-by-website-bucket-iam";
export const oauthClientId = oauthClient.clientId;
export const oauthClientName = oauthClient.name;