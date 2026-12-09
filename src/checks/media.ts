import { CheckResult, Finding, ProjectContext } from '../types';
import { formatBytes, getLineNumber, getMarkupFiles, IMAGE_EXTENSIONS } from '../utils';

const IMAGE_SIZE_LIMIT_BYTES = 250 * 1024; // 250 KB

/**
 * Check #10: Alt text on images (static scan of <img> and <Image> tags)
 */
export function checkImageAltTextStatic(ctx: ProjectContext): CheckResult {
  const findings: Finding[] = [];
  const tagRegex = /<(?:img|Image)\b([^>]*?)\/?>/g;

  for (const file of getMarkupFiles(ctx)) {
    const content = ctx.readText(file.relPath);
    if (!content) continue;

    tagRegex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = tagRegex.exec(content)) !== null) {
      const attrs = match[1] || '';
      // Accept alt="...", alt='...', alt={...}, :alt="...", v-bind:alt="..."
      const hasAlt = /(?:^|\s)(?::|v-bind:)?alt\s*=/.test(attrs);
      // Skip spread props like {...props} where alt may be passed dynamically? Better to check explicitly:
      const hasSpread = /\{\s*\.\.\./.test(attrs);
      if (!hasAlt && !hasSpread) {
        findings.push({
          file: file.relPath,
          line: getLineNumber(content, match.index),
          message: `Image tag missing alt attribute: <${match[0].slice(1, 40).replace(/\s+/g, ' ')}...`,
          suggestion:
            'Add a descriptive alt="..." attribute (or alt="" if purely decorative) for accessibility and SEO.',
        });
      }
    }
  }

  if (findings.length === 0) {
    return {
      id: 10,
      key: 'image-alt-text',
      title: 'Alt text on images',
      category: 'Media & Performance',
      status: 'PASS',
      affectsDesign: false,
      mode: 'static',
      summary: 'All statically scanned <img> and <Image> tags include an alt attribute.',
      findings: [],
    };
  }

  return {
    id: 10,
    key: 'image-alt-text',
    title: 'Alt text on images',
    category: 'Media & Performance',
    status: 'FAIL',
    affectsDesign: false,
    mode: 'static',
    summary: `Found ${findings.length} image tag(s) missing an alt attribute.`,
    findings,
  };
}

/**
 * Check #11: Compress images (flag image assets > maxImageSizeKb, default 250 KB)
 */
export function checkCompressImages(
  ctx: ProjectContext,
  maxImageSizeKb: number = 250
): CheckResult {
  const limitBytes = maxImageSizeKb * 1024;
  const findings: Finding[] = [];
  let totalImages = 0;

  for (const file of ctx.files) {
    if (!IMAGE_EXTENSIONS.has(file.ext)) continue;
    totalImages++;

    if (file.size > limitBytes) {
      findings.push({
        file: file.relPath,
        message: `Image exceeds ${maxImageSizeKb} KB (${formatBytes(file.size)})`,
        suggestion: `Compress or convert this asset to WebP/AVIF (e.g., via sharp, squoosh, or ImageOptim) to stay under ${maxImageSizeKb} KB.`,
      });
    }
  }

  if (findings.length === 0) {
    return {
      id: 11,
      key: 'compress-images',
      title: 'Compress images',
      category: 'Media & Performance',
      status: 'PASS',
      affectsDesign: false,
      mode: 'static',
      summary:
        totalImages === 0
          ? 'No raster image assets found.'
          : `All ${totalImages} image asset(s) are ${maxImageSizeKb} KB or smaller.`,
      findings: [],
    };
  }

  return {
    id: 11,
    key: 'compress-images',
    title: 'Compress images',
    category: 'Media & Performance',
    status: 'FAIL',
    affectsDesign: false,
    mode: 'static',
    summary: `${findings.length} of ${totalImages} image asset(s) exceed the ${maxImageSizeKb} KB threshold.`,
    findings,
  };
}
