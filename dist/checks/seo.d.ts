import { CheckResult, ProjectContext } from '../types';
/**
 * Check #6: Meta title & description
 */
export declare function checkMetaTitleAndDescription(ctx: ProjectContext): CheckResult;
/**
 * Check #7: Social preview image (og:image / twitter:image / opengraph-image.*)
 */
export declare function checkSocialPreviewImage(ctx: ProjectContext): CheckResult;
/**
 * Check #8: Favicon
 */
export declare function checkFavicon(ctx: ProjectContext): CheckResult;
/**
 * Check #9: Sitemap & robots.txt
 */
export declare function checkSitemapAndRobots(ctx: ProjectContext): CheckResult;
