import { AuditReport } from '../types';
/**
 * Generates a self-contained, minimalist black-and-white HTML audit report
 * branded with the mandatory attribution statement in both header and footer.
 */
export declare function formatHtmlReport(report: AuditReport): string;
