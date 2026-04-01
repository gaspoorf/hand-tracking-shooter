import React, { useContext, useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { HandTracker } from './HandTracker';
import { TexturesContext } from './TexturesContext';
import { soundManager } from './SoundManager';

type TargetData = {
  id: number;
  row: number;
  col: number;
  isFace: boolean;
  active: boolean;
};

const Background = () => {
  const { bg } = useContext(TexturesContext);
  return (
    <mesh position={[0, 0, -5]}>
      <planeGeometry args={[40, 22.5]} />
      <meshBasicMaterial map={bg} depthWrite={false} />
    </mesh>
  );
};

const Grass = () => {
  const { fg } = useContext(TexturesContext);
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.time.value = state.clock.elapsedTime;
    }
  });

  const uniforms = useRef({
    map: { value: fg },
    time: { value: 0 }
  });

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.map.value = fg;
    }
  }, [fg]);

  return (
    <mesh position={[0, -4, 1]}>
      <planeGeometry args={[30, 8, 32, 32]} />
      <shaderMaterial
        ref={materialRef}
        transparent
        uniforms={uniforms.current}
        vertexShader={`
          varying vec2 vUv;
          uniform float time;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float sway = sin(time * 1.5 + pos.x * 0.5) * 0.3 * vUv.y;
            pos.x += sway;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `}
        fragmentShader={`
          uniform sampler2D map;
          varying vec2 vUv;
          void main() {
            vec4 texColor = texture2D(map, vUv);
            if (texColor.a < 0.1) discard;
            gl_FragColor = texColor;
          }
        `}
      />
    </mesh>
  );
};

const TargetMesh = ({ target }: { target: TargetData }) => {
  const { target: targetTex, faces } = useContext(TexturesContext);
  const meshRef = useRef<THREE.Mesh>(null);
  
  const faceIndex = useRef(Math.floor(Math.random() * faces.length)).current;
  const faceTex = faces[faceIndex];
  const texture = target.isFace ? faceTex : targetTex;

  const x = (target.col - 2.5) * 2.5; 
  const y = target.row === 0 ? 2.5 : -0.5;

  useFrame((state, delta) => {
    if (meshRef.current) {
      if (target.active) {
        meshRef.current.position.y = y + Math.sin(state.clock.elapsedTime * 3 + target.id) * 0.15;
      } else {
        meshRef.current.position.y -= delta * 15;
        meshRef.current.rotation.z += delta * 10;
      }
    }
  });

  return (
    <mesh ref={meshRef} position={[x, y, 0]} userData={{ isTarget: true, target }}>
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial map={texture} transparent alphaTest={0.1} />
    </mesh>
  );
};

export const GameScene = ({ tracker, onScore }: { tracker: HandTracker, onScore: (pts: number) => void }) => {
  const { camera, scene } = useThree();
  const raycaster = useRef(new THREE.Raycaster());
  const crosshairRef = useRef<THREE.Group>(null);

  const [targets, setTargets] = useState<TargetData[]>([]);
  const [wave, setWave] = useState(1);
  const [hitCount, setHitCount] = useState(0);
  
  const waveStartTime = useRef(Date.now());
  const errorsThisWave = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setWave(w => w + 1);
    }, 10000);
    return () => clearTimeout(timer);
  }, [wave]);

  useEffect(() => {
    if (targets.length > 0) {
      const activeNormal = targets.filter(t => !t.isFace && t.active);
      if (activeNormal.length === 0) {
        const timeTaken = (Date.now() - waveStartTime.current) / 1000;
        const timeLeft = Math.max(0, 10 - timeTaken);
        let bonus = 0;
        
        if (errorsThisWave.current === 0) bonus = Math.floor(timeLeft * 10);
        else if (errorsThisWave.current === 1) bonus = Math.floor(timeLeft * 5);
        else if (errorsThisWave.current === 2) bonus = Math.floor(timeLeft * 2);
        
        if (bonus > 0) {
          onScore(bonus);
          soundManager.playBonus();
          const bonusEl = document.getElementById('bonus-display');
          if (bonusEl) {
            bonusEl.innerText = `Wave Cleared! +${bonus} Time Bonus`;
            bonusEl.style.opacity = '1';
            setTimeout(() => { if (bonusEl) bonusEl.style.opacity = '0'; }, 2000);
          }
        }
        
        setWave(w => w + 1);
      }
    }
  }, [hitCount, targets]);

  useEffect(() => {
    waveStartTime.current = Date.now();
    errorsThisWave.current = 0;

    const numTargets = Math.min(12, wave * 2);
    const newTargets: TargetData[] = [];
    const positions = [];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 6; c++) {
        positions.push({ row: r, col: c });
      }
    }
    positions.sort(() => Math.random() - 0.5);
    
    for (let i = 0; i < numTargets; i++) {
      newTargets.push({
        id: wave * 100 + i,
        row: positions[i].row,
        col: positions[i].col,
        isFace: Math.random() > 0.5,
        active: true
      });
    }

    // Ensure at least one normal target
    if (newTargets.length > 0 && newTargets.every(t => t.isFace)) {
      newTargets[Math.floor(Math.random() * newTargets.length)].isFace = false;
    }

    setTargets(newTargets);
  }, [wave]);

  useFrame(() => {
    const elapsed = (Date.now() - waveStartTime.current) / 1000;
    const left = Math.max(0, 10 - elapsed);
    const timerEl = document.getElementById('timer-display');
    if (timerEl) timerEl.innerText = `Time: ${left.toFixed(1)}s`;

    let scaledX = (tracker.aim.x - 0.5) * 1.5 + 0.5;
    let scaledY = (tracker.aim.y - 0.5) * 1.5 + 0.5;
    scaledX = Math.max(0, Math.min(1, scaledX));
    scaledY = Math.max(0, Math.min(1, scaledY));

    const ndcX = scaledX * 2 - 1;
    const ndcY = -(scaledY * 2 - 1);

    const vector = new THREE.Vector3(ndcX, ndcY, 0.5);
    vector.unproject(camera);
    const dir = vector.sub(camera.position).normalize();
    const distance = -camera.position.z / dir.z;
    const pos = camera.position.clone().add(dir.multiplyScalar(distance));
    
    if (crosshairRef.current) {
      crosshairRef.current.position.lerp(pos, 0.5);
      const scale = tracker.isShooting ? 0.8 : 1;
      crosshairRef.current.scale.setScalar(scale);
      
      const ringMat = (crosshairRef.current.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
      ringMat.color.set(tracker.isShooting ? 0xff0000 : 0x00ff00);
    }

    if (tracker.shootTriggered) {
      tracker.shootTriggered = false;
      soundManager.playShoot();
      
      raycaster.current.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
      const intersects = raycaster.current.intersectObjects(scene.children, true);
      
      for (let hit of intersects) {
        if (hit.object.userData.isTarget) {
          const target = hit.object.userData.target;
          if (target.active) {
            target.active = false;
            if (target.isFace) {
              onScore(-10);
              soundManager.playNegative();
              errorsThisWave.current += 1;
            } else {
              onScore(5);
              soundManager.playPositive();
            }
            setHitCount(c => c + 1);
          }
          break;
        }
      }
    }
  });

  return (
    <>
      <Background />
      {targets.map(t => <TargetMesh key={t.id} target={t} />)}
      <Grass />
      <group ref={crosshairRef} position={[0, 0, 2]}>
        <mesh>
          <ringGeometry args={[0.2, 0.3, 32]} />
          <meshBasicMaterial color={0x00ff00} transparent opacity={0.8} depthTest={false} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.05, 16]} />
          <meshBasicMaterial color={0xff0000} transparent opacity={0.8} depthTest={false} />
        </mesh>
      </group>
    </>
  );
};
