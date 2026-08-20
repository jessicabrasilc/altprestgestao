import fs from 'node:fs';
import path from 'node:path';

const pagesDir = '/home/ubuntu/pharma-distributor-system/client/src/pages';
const hookPattern = /\b(useState|useEffect|useMemo|useCallback|useRef)\b/;
const reactImportPattern = /from\s+["']react["']/;

for (const filename of fs.readdirSync(pagesDir).filter((file) => file.endsWith('.tsx'))) {
  const filePath = path.join(pagesDir, filename);
  const content = fs.readFileSync(filePath, 'utf8');
  if (hookPattern.test(content) && !reactImportPattern.test(content)) {
    console.log(filePath);
  }
}
