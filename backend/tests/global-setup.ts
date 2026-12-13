import { execFileSync } from 'node:child_process';
import path from 'node:path';

export default function globalSetup(): void {
  execFileSync(
    process.execPath,
    [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'],
    {
      cwd: path.resolve(__dirname, '..'),
      env: process.env,
      stdio: 'inherit',
    },
  );
}
