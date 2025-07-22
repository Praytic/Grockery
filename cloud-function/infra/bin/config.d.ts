import * as pulumi from "@pulumi/pulumi";
export declare const config: pulumi.Config;
export declare const project: string;
export declare const region: string;
export declare const websiteDomain = "grockery.praytic.com";
export declare const enableApis: import("@pulumi/gcp/projects/service").Service[];
