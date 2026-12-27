import { zipSync } from 'fflate';

export function zipImages(files) {
  return zipSync(Object.fromEntries(files), { level: 0 });
}
