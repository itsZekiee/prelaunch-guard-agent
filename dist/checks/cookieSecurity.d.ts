import { CheckResult, ProjectContext } from '../types';
export interface ParsedCookie {
    name: string;
    httpOnly: boolean;
    secure: boolean;
    sameSite?: 'strict' | 'lax' | 'none' | string;
    raw: string;
}
export interface CookieSecurityEvalInput {
    url: string;
    setCookieHeaders: string[];
}
/**
 * Parses a raw `Set-Cookie` header string into structured security flags.
 */
export declare function parseSetCookieHeader(raw: string): ParsedCookie | null;
/**
 * Pure evaluator for Check #28: Cookie Security Flags on live HTTP responses.
 */
export declare function evaluateCookieSecurity(input: CookieSecurityEvalInput): CheckResult;
/**
 * Static fallback scanner for Check #28 when --url is not provided.
 * Flags explicit insecure server cookie configurations (e.g., `httpOnly: false`, `secure: false`)
 * or auth cookies written via `document.cookie`.
 */
export declare function checkCookieSecurityStatic(ctx: ProjectContext): CheckResult;
/**
 * Fetches live Set-Cookie headers via standard Node fetch (Node 18+ `headers.getSetCookie()`).
 */
export declare function fetchSetCookieHeaders(targetUrl: string, timeoutMs?: number): Promise<string[]>;
