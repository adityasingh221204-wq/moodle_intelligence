/* Made By Aditya Singh */
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Float, Lightformer, MeshTransmissionMaterial, Sparkles } from '@react-three/drei'
import { useRef } from 'react'
import type { Group, Mesh } from 'three'

/*
  The hero sculpture: a glass academic prism with an iridescent ring. It leans
  toward the pointer and drifts on its own. All light comes from in-scene
  lightformers, so it needs no external HDR download.
*/
function Prism() {
  const group = useRef<Group>(null)
  const inner = useRef<Mesh>(null)

  useFrame((state, delta) => {
    if (!group.current) return
    const { x, y } = state.pointer
    group.current.rotation.y += delta * 0.16
    group.current.rotation.x += (y * 0.28 - group.current.rotation.x) * 0.04
    group.current.rotation.z += (-x * 0.2 - group.current.rotation.z) * 0.04
    if (inner.current) inner.current.rotation.y -= delta * 0.5
  })

  return (
    <group ref={group}>
      <Float speed={1.3} rotationIntensity={0.35} floatIntensity={0.9}>
        <mesh>
          <icosahedronGeometry args={[1.32, 0]} />
          <MeshTransmissionMaterial
            thickness={0.9}
            roughness={0.08}
            transmission={1}
            ior={1.42}
            chromaticAberration={0.3}
            anisotropy={0.35}
            distortion={0.32}
            distortionScale={0.4}
            temporalDistortion={0.14}
            color="#f2efe8"
            attenuationColor="#e03131"
            attenuationDistance={2.4}
            samples={5}
            resolution={512}
            backside
          />
        </mesh>
        <mesh ref={inner} scale={0.62}>
          <torusKnotGeometry args={[0.62, 0.16, 180, 24]} />
          <meshStandardMaterial color="#f2efe8" emissive="#f2efe8" emissiveIntensity={0.55} metalness={0.4} roughness={0.25} />
        </mesh>
        <mesh rotation={[Math.PI / 2.4, 0.2, 0.4]}>
          <torusGeometry args={[2.05, 0.012, 8, 220]} />
          <meshBasicMaterial color="#f2efe8" transparent opacity={0.75} />
        </mesh>
        <mesh rotation={[Math.PI / 1.7, 0.8, 0.1]}>
          <torusGeometry args={[2.35, 0.008, 8, 220]} />
          <meshBasicMaterial color="#e03131" transparent opacity={0.45} />
        </mesh>
        <Sparkles count={36} scale={4.4} size={1.7} speed={0.35} color="#f2efe8" opacity={0.7} />
      </Float>
    </group>
  )
}

export default function Hero3D({ interactive = true }: { interactive?: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.6]}
      camera={{ position: [0, 0, 7.1], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ pointerEvents: interactive ? 'auto' : 'none' }}
    >
      <ambientLight intensity={0.35} />
      <pointLight position={[4, 3, 4]} intensity={38} color="#e03131" />
      <pointLight position={[-4, -2, 3]} intensity={26} color="#f2efe8" />
      <pointLight position={[0, 4, -3]} intensity={22} color="#e03131" />
      <Prism />
      <Environment resolution={160}>
        <Lightformer form="rect" intensity={6} color="#e03131" position={[-5, 3, -2]} scale={[8, 8, 1]} />
        <Lightformer form="rect" intensity={5} color="#f2efe8" position={[5, -2, -1]} scale={[7, 7, 1]} />
        <Lightformer form="circle" intensity={4} color="#f2efe8" position={[0, 5, 2]} scale={5} />
      </Environment>
    </Canvas>
  )
}
