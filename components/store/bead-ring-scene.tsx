"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, Object3D } from "three";
import type { InstancedMesh } from "three";
import { getMotionNumber } from "@/components/store/motion-config";
import type { PointerPosition, RingVariant, ScrollPosition } from "@/components/store/bead-ring-types";

export default function BeadRingScene({
  coarsePointer,
  pointer,
  scroll,
  variant,
}: {
  coarsePointer: boolean;
  pointer: { current: PointerPosition };
  scroll: { current: ScrollPosition };
  variant: RingVariant;
}) {
  return (
    <Canvas
      camera={{ fov: 36, position: [0, 0, 3.65] }}
      dpr={[1, coarsePointer ? 1.25 : 2]}
      gl={{
        alpha: true,
        antialias: !coarsePointer,
        powerPreference: coarsePointer ? "low-power" : "high-performance",
      }}
      frameloop="always"
    >
      <ambientLight intensity={1.2} />
      <directionalLight color="#fff4dd" intensity={2.2} position={[3, 4, 5]} />
      <pointLight color={variant === "gold" ? "#e4c57c" : "#cba676"} intensity={1.4} position={[-3, -2, 2]} />
      <Mala count={coarsePointer ? 54 : 108} pointer={pointer} scroll={scroll} variant={variant} />
    </Canvas>
  );
}

function Mala({
  count,
  pointer,
  scroll,
  variant,
}: {
  count: number;
  pointer: { current: PointerPosition };
  scroll: { current: ScrollPosition };
  variant: RingVariant;
}) {
  const groupRef = useRef<import("three").Group>(null);
  const beadsRef = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const motion = useRef({ rotation: 0.035, scrollSpin: 0.22, pointerTilt: 0.18 });
  const palette = useMemo(
    () =>
      variant === "gold"
        ? ["#d6b66e", "#a77a34", "#f0d998", "#81602c"]
        : ["#986e45", "#b9905e", "#75553b", "#c9a877"],
    [variant],
  );

  useEffect(() => {
    motion.current = {
      rotation: getMotionNumber("--motion-bead-rotation-speed", 0.035),
      scrollSpin: getMotionNumber("--motion-bead-scroll-spin", 0.22),
      pointerTilt: getMotionNumber("--motion-bead-pointer-tilt", 0.18),
    };
  }, []);

  useEffect(() => {
    const mesh = beadsRef.current;
    if (!mesh) return;

    const beadColor = new Color();
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const radius = 0.96 + Math.sin(angle * 3) * 0.012;
      const size = 0.047 + (index % 5) * 0.002;
      dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      dummy.rotation.set(0, 0, angle);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, beadColor.set(palette[index % palette.length]));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [count, dummy, palette]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const damping = 1 - Math.exp(-Math.min(delta, 0.05) * 3.5);
    group.rotation.x +=
      (0.28 - pointer.current.y * motion.current.pointerTilt * 0.8 - group.rotation.x) *
      damping;
    group.rotation.y +=
      (pointer.current.x * motion.current.pointerTilt - group.rotation.y) * damping;
    group.rotation.z +=
      (scroll.current.value * motion.current.scrollSpin - group.rotation.z) * damping +
      delta * motion.current.rotation;
  });

  return (
    <group ref={groupRef}>
      <instancedMesh args={[undefined, undefined, count]} ref={beadsRef} castShadow receiveShadow>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial roughness={0.48} metalness={0.04} />
      </instancedMesh>
      <mesh position={[0, -0.98, 0.01]} scale={[0.095, 0.12, 0.085]} castShadow>
        <sphereGeometry args={[1, 20, 16]} />
        <meshStandardMaterial color={variant === "gold" ? "#e0c47c" : "#c19a64"} roughness={0.42} />
      </mesh>
      <mesh position={[0, -1.14, 0]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.012, 0.01, 0.24, 8]} />
        <meshStandardMaterial color={variant === "gold" ? "#b38a40" : "#74573d"} roughness={0.72} />
      </mesh>
      {[-0.05, -0.025, 0, 0.025, 0.05].map((offset) => (
        <mesh key={offset} position={[offset, -1.31, 0]} rotation={[0, 0, offset * 1.8]}>
          <cylinderGeometry args={[0.006, 0.002, 0.28, 5]} />
          <meshStandardMaterial color={variant === "gold" ? "#d6b66e" : "#a47c51"} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}
