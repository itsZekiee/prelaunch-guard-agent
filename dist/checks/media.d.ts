import { CheckResult, ProjectContext } from '../types';
/**
 * Check #10: Alt text on images (static scan of <img> and <Image> tags)
 */
export declare function checkImageAltTextStatic(ctx: ProjectContext): CheckResult;
/**
 * Check #11: Compress images (flag image assets > maxImageSizeKb, default 250 KB)
 */
export declare function checkCompressImages(ctx: ProjectContext, maxImageSizeKb?: number): CheckResult;
