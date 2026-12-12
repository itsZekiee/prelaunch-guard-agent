import { CheckResult } from '../types';
export interface TlsCertificateSnapshot {
    authorized: boolean;
    authorizationError?: string;
    protocol?: string | null;
    validTo?: string;
    validFrom?: string;
    subjectCN?: string;
    issuerO?: string;
}
export interface RedirectHop {
    url: string;
    status: number;
    location?: string;
}
export interface TlsRedirectEvalInput {
    url: string;
    tls?: TlsCertificateSnapshot | null;
    minDaysRemaining?: number;
    nowMs?: number;
    targetRedirectHops?: RedirectHop[];
    httpUpgradeResult?: {
        testedUrl: string;
        status: number;
        location?: string;
        error?: string;
    } | null;
    altHostResult?: {
        testedUrl: string;
        hops: RedirectHop[];
        finalUrl?: string;
        error?: string;
    } | null;
}
/**
 * Pure evaluator for Check #30: TLS/SSL & Domain Redirect Sanity.
 */
export declare function evaluateTlsAndRedirects(input: TlsRedirectEvalInput): CheckResult;
/**
 * Live network runner for Check #30: TLS/SSL & Domain Redirect Sanity.
 */
export declare function checkTlsAndRedirects(targetUrl?: string, options?: {
    minDaysRemaining?: number;
    timeoutMs?: number;
}): Promise<CheckResult>;
