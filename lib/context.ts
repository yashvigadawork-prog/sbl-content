import fs from 'node:fs';
import path from 'node:path';

// Shipped to Vercel via outputFileTracingIncludes in next.config.ts.
export const COMPANY_MD = fs.readFileSync(path.join(process.cwd(), 'company.md'), 'utf8');
export const ICP_MD = fs.readFileSync(path.join(process.cwd(), 'icp.md'), 'utf8');
