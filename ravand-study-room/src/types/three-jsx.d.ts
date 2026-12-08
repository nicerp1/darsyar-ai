/**
 * گسترش تایپ‌های JSX برای React Three Fiber نسخه‌ی ۹
 * تا عناصر سه‌بعدی (mesh، boxGeometry و...) بدون خطای TypeScript کار کنند.
 */
import type { ThreeElements } from '@react-three/fiber';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}
