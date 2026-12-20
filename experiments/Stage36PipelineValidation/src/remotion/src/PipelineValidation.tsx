import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import {
  AbsoluteFill,
  cancelRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useLoader, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {CAMERA, SCENE_BG_LINEAR} from './sceneParams';

const GLB_FILE = 'test_scene.glb';

type ErrorBoundaryProps = {children: React.ReactNode};
type ErrorBoundaryState = {hasError: boolean; message: string};

// Loud failure for GLB loading / R3F rendering errors instead of a silent blank frame.
class SceneErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false, message: ''};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {hasError: true, message: String(error && error.message ? error.message : error)};
  }

  componentDidCatch(error: Error): void {
    // Remotion aborts the render and reports the error in the render log.
    cancelRender(error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <AbsoluteFill style={{backgroundColor: '#4a0d0d', color: 'white', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{fontFamily: 'Arial, sans-serif', fontSize: 36}}>
            Pipeline validation scene failed to render: {this.state.message}
          </div>
        </AbsoluteFill>
      );
    }
    return this.props.children;
  }
}

// Imperatively updates the R3F camera from the current Remotion frame.
// Layout effect runs before ThreeCanvas/ManualFrameRenderer's passive draw effect,
// so the camera pose is part of the same frame draw.
const CameraRig: React.FC<{frame: number; durationInFrames: number}> = ({frame, durationInFrames}) => {
  const camera = useThree((state) => state.camera);

  useLayoutEffect(() => {
    const u = frame / Math.max(1, durationInFrames - 1);
    const base = new THREE.Vector3(...CAMERA.basePosition);
    const target = new THREE.Vector3(...CAMERA.target);
    const rel = base.clone().sub(target);

    // Continuous orbit + slow vertical rise + slight push-in.
    const orbitAngle = 0.55 * Math.sin(u * Math.PI * 2);
    const cosA = Math.cos(orbitAngle);
    const sinA = Math.sin(orbitAngle);
    const orbitX = rel.x * cosA + rel.z * sinA;
    const orbitZ = -rel.x * sinA + rel.z * cosA;
    const radiusScale = 1.0 - 0.10 * u;
    const lift = 0.90 * u;

    const pos = new THREE.Vector3(
      target.x + orbitX * radiusScale,
      target.y + rel.y * radiusScale + lift,
      target.z + orbitZ * radiusScale,
    );

    camera.position.copy(pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = CAMERA.fov;
      camera.aspect = CAMERA.aspect;
      camera.near = CAMERA.near;
      camera.far = CAMERA.far;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
  }, [camera, frame, durationInFrames]);

  return null;
};

const Scene: React.FC<{frame: number; durationInFrames: number}> = ({frame, durationInFrames}) => {
  const glbUrl = staticFile(GLB_FILE);
  const gltf = useLoader(GLTFLoader, glbUrl);

  // Clone once: preserves shared geometry/material data and keeps loader cache intact.
  const model = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    cloned.name = 'Stage36ValidationModel';
    return cloned;
  }, [gltf]);

  // Release per-mount resources and clear the R3F loader cache so a repeated render
  // in the same browser session re-parses the GLB instead of reusing disposed buffers.
  useEffect(() => {
    return () => {
      model.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) {
          return;
        }
        mesh.geometry?.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
          if (!material) continue;
          for (const value of Object.values(material as unknown as Record<string, unknown>)) {
            if (value && typeof value === 'object' && (value as {isTexture?: boolean}).isTexture) {
              (value as THREE.Texture).dispose();
            }
          }
          material.dispose();
        }
      });
      useLoader.clear(GLTFLoader, glbUrl);
    };
  }, [model, glbUrl]);

  const u = frame / Math.max(1, durationInFrames - 1);
  const modelRotationY = 0.75 * u; // continuous 0 -> 0.75 rad rotation over the clip
  const bgColor = useMemo(
    () => new THREE.Color().setRGB(SCENE_BG_LINEAR[0], SCENE_BG_LINEAR[1], SCENE_BG_LINEAR[2], THREE.LinearSRGBColorSpace),
    [],
  );

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <CameraRig frame={frame} durationInFrames={durationInFrames} />
      <hemisphereLight args={[0xbcd4ff, 0x18202a, 0.85]} />
      <directionalLight position={[3.0, 5.0, 4.0]} intensity={3.2} color={0xfff2df} />
      <pointLight position={[-2.6, 3.4, 3.0]} intensity={95} distance={0} decay={2} color={0xcce6ff} />
      <pointLight position={[2.4, 3.2, -2.8]} intensity={55} distance={0} decay={2} color={0xffd9b3} />
      <primitive object={model} rotation={[0, modelRotationY, 0]} />
    </>
  );
};

export const PipelineValidation: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height, durationInFrames, fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const contextLostHandlerRef = useRef<((e: Event) => void) | null>(null);

  const handleCreated = useCallback((state: {gl: THREE.WebGLRenderer}) => {
    const canvas = state.gl.domElement;
    canvasRef.current = canvas;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      console.error('[Stage36PipelineValidation] WebGL context lost during Remotion render');
      cancelRender(new Error('WebGL context lost during Remotion render'));
    };
    contextLostHandlerRef.current = onContextLost;
    canvas.addEventListener('webglcontextlost', onContextLost, false);
  }, []);

  useEffect(() => {
    return () => {
      if (canvasRef.current && contextLostHandlerRef.current) {
        canvasRef.current.removeEventListener('webglcontextlost', contextLostHandlerRef.current, false);
      }
    };
  }, []);

  const seconds = (frame / fps).toFixed(2);

  return (
    <AbsoluteFill style={{backgroundColor: '#05080d'}}>
      <SceneErrorBoundary>
        <ThreeCanvas
          width={width}
          height={height}
          camera={{
            fov: CAMERA.fov,
            near: CAMERA.near,
            far: CAMERA.far,
            position: CAMERA.basePosition,
          }}
          gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}}
          onCreated={handleCreated}
        >
          <Scene frame={frame} durationInFrames={durationInFrames} />
        </ThreeCanvas>
      </SceneErrorBoundary>
      <div
        style={{
          position: 'absolute',
          left: 28,
          top: 24,
          padding: '12px 18px',
          borderRadius: 10,
          backgroundColor: 'rgba(4, 9, 15, 0.62)',
          color: 'rgba(240, 247, 255, 0.94)',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 22,
          lineHeight: 1.35,
          letterSpacing: 0.2,
        }}
      >
        <div style={{fontWeight: 700}}>Stage36 Pipeline Validation · Technical Sample</div>
        <div style={{opacity: 0.85, fontSize: 18}}>
          Blender GLB → Three.js GLTFLoader → Remotion · frame {frame + 1}/{durationInFrames} · {seconds}s · NOT A STAGE36 COURSE ASSET
        </div>
      </div>
    </AbsoluteFill>
  );
};