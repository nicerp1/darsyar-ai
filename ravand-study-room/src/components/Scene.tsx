'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Suspense, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { EnvironmentId } from '@/lib/types';
import { ENVIRONMENT_NAMES } from '@/lib/utils';
import { MonitorOff } from 'lucide-react';

interface EnvConfig {
  bg: string;
  wall: string;
  floor: string;
  view: string;
  viewGlow: string;
  light: string;
  lightIntensity: number;
  accent: string;
  shelf: boolean;
  counter: boolean;
  trees: boolean;
  rain: boolean;
  fireplace: boolean;
}

const ENVS: Record<EnvironmentId, EnvConfig> = {
  modern: {
    bg: '#0d1117',
    wall: '#232a3a',
    floor: '#3d3428',
    view: '#f2a65a',
    viewGlow: '#ffd9a0',
    light: '#fff1d6',
    lightIntensity: 1.15,
    accent: '#d9a94f',
    shelf: false,
    counter: false,
    trees: false,
    rain: false,
    fireplace: false,
  },
  library: {
    bg: '#140f0a',
    wall: '#4a3423',
    floor: '#2e2015',
    view: '#e8c476',
    viewGlow: '#ffe9b0',
    light: '#ffd9a0',
    lightIntensity: 0.95,
    accent: '#8a5a2b',
    shelf: true,
    counter: false,
    trees: false,
    rain: false,
    fireplace: true,
  },
  cafe: {
    bg: '#10140f',
    wall: '#3c4636',
    floor: '#4a3b2a',
    view: '#a8c686',
    viewGlow: '#d8f3b0',
    light: '#ffe8c2',
    lightIntensity: 1.05,
    accent: '#7a9e5f',
    shelf: false,
    counter: true,
    trees: false,
    rain: false,
    fireplace: false,
  },
  forest: {
    bg: '#0a120c',
    wall: '#2c3a2e',
    floor: '#33291c',
    view: '#7fb069',
    viewGlow: '#c5e8a5',
    light: '#eaf7d8',
    lightIntensity: 1.1,
    accent: '#5f8f4f',
    shelf: false,
    counter: false,
    trees: true,
    rain: false,
    fireplace: false,
  },
  rainy: {
    bg: '#0a0e14',
    wall: '#2a3242',
    floor: '#2e2a24',
    view: '#5b7a99',
    viewGlow: '#b8d4ea',
    light: '#ffd9a0',
    lightIntensity: 0.85,
    accent: '#5b7a99',
    shelf: false,
    counter: false,
    trees: false,
    rain: true,
    fireplace: false,
  },
};

/** اعداد شبه‌تصادفی قطعی برای چیدمان ثابت */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

/* ---------------- اجزای اتاق ---------------- */

function Desk({ accent }: { accent: string }) {
  return (
    <group position={[0, 0, 0.9]}>
      {/* صفحه‌ی میز */}
      <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 0.09, 1.05]} />
        <meshStandardMaterial color="#5a4230" roughness={0.55} metalness={0.05} />
      </mesh>
      {/* پایه‌ها */}
      {[-1.1, 1.1].map((x) => (
        <mesh key={x} position={[x, 0.39, 0]} castShadow>
          <boxGeometry args={[0.09, 0.78, 0.95]} />
          <meshStandardMaterial color="#3d2c1e" roughness={0.7} />
        </mesh>
      ))}
      {/* کتاب‌های روی میز */}
      {[[-0.7, 0.86, 0.1], [-0.62, 0.86, 0.12], [0.55, 0.86, -0.05]].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, i * 0.4, 0]} castShadow>
          <boxGeometry args={[0.34, 0.07, 0.26]} />
          <meshStandardMaterial color={i === 1 ? accent : '#7a4a3a'} roughness={0.8} />
        </mesh>
      ))}
      {/* دفتر باز */}
      <mesh position={[0.1, 0.835, 0.18]} rotation={[-Math.PI / 2, 0, 0.06]} castShadow>
        <planeGeometry args={[0.5, 0.36]} />
        <meshStandardMaterial color="#f3ead8" roughness={0.9} />
      </mesh>
      {/* لیوان */}
      <mesh position={[0.85, 0.9, 0.25]} castShadow>
        <cylinderGeometry args={[0.055, 0.045, 0.14, 16]} />
        <meshStandardMaterial color="#e8e0d0" roughness={0.4} />
      </mesh>
    </group>
  );
}

function Chair() {
  return (
    <group position={[0, 0, 1.85]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[0.62, 0.08, 0.6]} />
        <meshStandardMaterial color="#2f3a52" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.95, 0.26]} castShadow>
        <boxGeometry args={[0.62, 0.85, 0.08]} />
        <meshStandardMaterial color="#2f3a52" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.5, 10]} />
        <meshStandardMaterial color="#9aa3b2" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <cylinderGeometry args={[0.34, 0.36, 0.05, 20]} />
        <meshStandardMaterial color="#9aa3b2" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Lamp({ color }: { color: string }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame((state) => {
    if (ref.current) {
      // سوسوی ملایم نور چراغ
      ref.current.intensity = 0.55 + Math.sin(state.clock.elapsedTime * 7) * 0.02;
    }
  });
  return (
    <group position={[-0.95, 0.83, 0.75]}>
      <mesh position={[0, 0.28, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.56, 10]} />
        <meshStandardMaterial color="#c9a24f" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow>
        <coneGeometry args={[0.2, 0.22, 24, 1, true]} />
        <meshStandardMaterial
          color="#f2d492"
          emissive="#ffca6a"
          emissiveIntensity={0.9}
          side={THREE.DoubleSide}
          roughness={0.5}
        />
      </mesh>
      <pointLight ref={ref} position={[0, 0.55, 0]} color={color} distance={5} decay={2} />
    </group>
  );
}

function WindowView({ env }: { env: EnvConfig }) {
  return (
    <group position={[0, 2.05, -2.49]}>
      {/* قاب پنجره */}
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[3.3, 2.3, 0.08]} />
        <meshStandardMaterial color="#1c1f26" roughness={0.6} />
      </mesh>
      {/* منظره‌ی نورانی */}
      <mesh position={[0, 0, 0.07]}>
        <planeGeometry args={[3.05, 2.05]} />
        <meshBasicMaterial color={env.view} />
      </mesh>
      {/* هاله‌ی نور */}
      <mesh position={[0, 0, 0.06]}>
        <planeGeometry args={[3.6, 2.6]} />
        <meshBasicMaterial color={env.viewGlow} transparent opacity={0.16} />
      </mesh>
      {/* میله‌های پنجره */}
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[0.06, 2.05, 0.03]} />
        <meshStandardMaterial color="#14161c" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[3.05, 0.06, 0.03]} />
        <meshStandardMaterial color="#14161c" roughness={0.5} />
      </mesh>
      {/* طاقچه‌ی پنجره */}
      <mesh position={[0, -1.2, 0.1]} castShadow>
        <boxGeometry args={[3.5, 0.08, 0.3]} />
        <meshStandardMaterial color="#3d2c1e" roughness={0.6} />
      </mesh>
    </group>
  );
}

function Bookshelf() {
  const books = useMemo(() => {
    const rand = seeded(7);
    const colors = ['#7a4a3a', '#4a5d7a', '#5f7a4a', '#8a6d3b', '#6d4a7a', '#a0522d'];
    const list: Array<{ pos: [number, number, number]; color: string; h: number }> = [];
    for (let shelf = 0; shelf < 3; shelf++) {
      let x = -1.35;
      while (x < 1.3) {
        const w = 0.09 + rand() * 0.08;
        const h = 0.42 + rand() * 0.18;
        list.push({
          pos: [x + w / 2, 0.55 + shelf * 0.62 + h / 2, -2.32],
          color: colors[Math.floor(rand() * colors.length)],
          h,
        });
        x += w + 0.015;
      }
    }
    return list;
  }, []);

  return (
    <group position={[-2.6, 0, -0.6]} rotation={[0, Math.PI / 2, 0]}>
      <mesh position={[0, 1.15, 0]} castShadow>
        <boxGeometry args={[3, 2.3, 0.32]} />
        <meshStandardMaterial color="#3a2818" roughness={0.65} />
      </mesh>
      {books.map((b, i) => (
        <mesh key={i} position={b.pos} castShadow>
          <boxGeometry args={[0.09, b.h, 0.22]} />
          <meshStandardMaterial color={b.color} roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function CafeCounter() {
  return (
    <group position={[2.5, 0, -1.2]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.6, 1.1, 0.7]} />
        <meshStandardMaterial color="#4a3b2a" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.14, 0]} castShadow>
        <boxGeometry args={[2.8, 0.08, 0.85]} />
        <meshStandardMaterial color="#6b543a" roughness={0.4} />
      </mesh>
      {/* فنجان‌ها */}
      {[[-0.8, 1.25, 0.1], [0.2, 1.25, -0.1], [0.9, 1.25, 0.05]].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <cylinderGeometry args={[0.06, 0.05, 0.1, 12]} />
          <meshStandardMaterial color="#efe6d4" roughness={0.35} />
        </mesh>
      ))}
      {/* چراغ‌های آویز */}
      {[-0.9, 0, 0.9].map((x) => (
        <group key={x} position={[x, 2.6, 0]}>
          <mesh position={[0, -0.35, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.7, 6]} />
            <meshStandardMaterial color="#222" />
          </mesh>
          <mesh position={[0, -0.78, 0]}>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshStandardMaterial color="#ffd9a0" emissive="#ffca6a" emissiveIntensity={1.4} />
          </mesh>
          <pointLight position={[0, -0.8, 0]} color="#ffca6a" intensity={0.35} distance={4} decay={2} />
        </group>
      ))}
    </group>
  );
}

function Trees() {
  const trees = useMemo(() => {
    const rand = seeded(21);
    return Array.from({ length: 9 }, (_, i) => ({
      x: -2.6 + i * 0.65 + rand() * 0.3,
      h: 0.9 + rand() * 1.1,
      s: 0.5 + rand() * 0.4,
    }));
  }, []);
  return (
    <group position={[0, 1.05, -2.42]}>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, -t.h / 2, 0]}>
          <mesh>
            <coneGeometry args={[t.s, t.h, 8]} />
            <meshStandardMaterial color="#2f5d3a" roughness={0.9} />
          </mesh>
          <mesh position={[0, -t.h / 2 - 0.1, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 0.25, 6]} />
            <meshStandardMaterial color="#4a3423" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Rain() {
  const ref = useRef<THREE.Points>(null);
  const count = 900;
  const positions = useMemo(() => {
    const rand = seeded(99);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (rand() - 0.5) * 3.4;
      arr[i * 3 + 1] = rand() * 2.6;
      arr[i * 3 + 2] = 0.12 + rand() * 0.1;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (!ref.current) return;
    const pos = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      let y = pos.getY(i) - delta * 2.4;
      if (y < -0.2) y = 2.4;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  });

  return (
    <points ref={ref} position={[0, 1.05, -2.42]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#cfe6f7" size={0.035} transparent opacity={0.75} sizeAttenuation />
    </points>
  );
}

function Fireplace() {
  const ref = useRef<THREE.PointLight>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.intensity =
        0.7 + Math.sin(state.clock.elapsedTime * 9) * 0.12 + Math.sin(state.clock.elapsedTime * 23) * 0.06;
    }
  });
  return (
    <group position={[2.6, 0, -0.8]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, 0.6, 0]} castShadow>
        <boxGeometry args={[1.1, 1.2, 0.5]} />
        <meshStandardMaterial color="#5a4a3a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.35, 0.26]}>
        <boxGeometry args={[0.7, 0.5, 0.06]} />
        <meshStandardMaterial color="#ff8c42" emissive="#ff6a1a" emissiveIntensity={1.6} />
      </mesh>
      <pointLight ref={ref} position={[0, 0.45, 0.7]} color="#ff9a4a" distance={5} decay={2} />
    </group>
  );
}

function Plant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.12, 0.36, 14]} />
        <meshStandardMaterial color="#8a5a3a" roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 1.3) * 0.1, 0.55 + (i % 2) * 0.12, Math.sin(i * 1.3) * 0.1]}
          rotation={[Math.cos(i) * 0.5, 0, Math.sin(i) * 0.5]}
          castShadow
        >
          <coneGeometry args={[0.09, 0.5, 6]} />
          <meshStandardMaterial color="#4a7a4f" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function Rug() {
  return (
    <mesh position={[0, 0.012, 1.2]} receiveShadow>
      <circleGeometry args={[1.7, 40]} />
      <meshStandardMaterial color="#6b4a3a" roughness={0.95} />
    </mesh>
  );
}

function Room({ env }: { env: EnvConfig }) {
  return (
    <group>
      {/* کف */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[9, 0.1, 9]} />
        <meshStandardMaterial color={env.floor} roughness={0.75} />
      </mesh>
      {/* دیوار پشتی */}
      <mesh position={[0, 1.7, -2.55]} receiveShadow>
        <boxGeometry args={[9, 3.5, 0.1]} />
        <meshStandardMaterial color={env.wall} roughness={0.9} />
      </mesh>
      {/* دیوار کناری چپ */}
      <mesh position={[-3.4, 1.7, 0]} receiveShadow>
        <boxGeometry args={[0.1, 3.5, 9]} />
        <meshStandardMaterial color={env.wall} roughness={0.9} />
      </mesh>
      {/* دیوار کناری راست */}
      <mesh position={[3.4, 1.7, 0]} receiveShadow>
        <boxGeometry args={[0.1, 3.5, 9]} />
        <meshStandardMaterial color={env.wall} roughness={0.9} />
      </mesh>

      <WindowView env={env} />
      <Desk accent={env.accent} />
      <Chair />
      <Lamp color={env.light} />
      <Rug />
      <Plant position={[-2.9, 0, 1.6]} />
      <Plant position={[2.9, 0, 1.9]} />

      {env.shelf && <Bookshelf />}
      {env.counter && <CafeCounter />}
      {env.trees && <Trees />}
      {env.rain && <Rain />}
      {env.fireplace && <Fireplace />}
    </group>
  );
}

/* ---------------- صحنه‌ی اصلی ---------------- */

export default function StudyScene({
  environment,
  quality,
  enabled,
}: {
  environment: EnvironmentId;
  quality: 'high' | 'low';
  enabled: boolean;
}) {
  const env = ENVS[environment];

  if (!enabled) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-3xl text-center"
        style={{
          background: `linear-gradient(160deg, ${env.bg}, ${env.wall})`,
        }}
      >
        <MonitorOff className="h-10 w-10 text-ivory-500" />
        <p className="text-base font-bold text-ivory-100">محیط سه‌بعدی غیرفعال است</p>
        <p className="max-w-xs px-4 text-sm leading-6 text-ivory-500">
          برای صرفه‌جویی در مصرف باتری و منابع، رندر سه‌بعدی خاموش شده است.
          از بخش تنظیمات می‌توانید آن را دوباره فعال کنید.
        </p>
        <p className="text-xs text-gold-400">محیط انتخابی: {ENVIRONMENT_NAMES[environment]}</p>
      </div>
    );
  }

  return (
    <Canvas
      shadows={quality === 'high'}
      dpr={quality === 'high' ? [1, 1.75] : [1, 1]}
      camera={{ position: [4.4, 2.7, 5.4], fov: 42 }}
      gl={{ antialias: quality === 'high', powerPreference: 'high-performance' }}
      className="!rounded-3xl"
    >
      <color attach="background" args={[env.bg]} />
      <fog attach="fog" args={[env.bg, 10, 20]} />
      <Suspense fallback={null}>
        <ambientLight intensity={0.4} />
        <directionalLight
          position={[5, 8, 4]}
          intensity={env.lightIntensity}
          color={env.light}
          castShadow={quality === 'high'}
          shadow-mapSize={[1024, 1024]}
        />
        <Room env={env} />
        <OrbitControls
          makeDefault
          enablePan={false}
          minDistance={3}
          maxDistance={9}
          minPolarAngle={Math.PI / 5}
          maxPolarAngle={Math.PI / 2.05}
          target={[0, 1, 0]}
          autoRotate
          autoRotateSpeed={0.45}
          enableDamping
        />
      </Suspense>
    </Canvas>
  );
}
