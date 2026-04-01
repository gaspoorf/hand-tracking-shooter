import React, { createContext, useState, useEffect } from 'react';
import * as THREE from 'three';

const createFallbackTexture = (color: string, text: string) => {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = 'white';
  ctx.font = 'bold 60px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const fallbackBg = createFallbackTexture('#87CEEB', 'Background');
const fallbackFg = createFallbackTexture('#228B22', 'Grass');
const fallbackTarget = createFallbackTexture('#FF0000', 'Target');
const fallbackFace1 = createFallbackTexture('#0000FF', 'Face 1');
const fallbackFace2 = createFallbackTexture('#0000FF', 'Face 2');
const fallbackFace3 = createFallbackTexture('#0000FF', 'Face 3');
const fallbackFace4 = createFallbackTexture('#0000FF', 'Face 4');

const useSafeTexture = (url: string, fallback: THREE.Texture) => {
  const [texture, setTexture] = useState<THREE.Texture>(fallback);
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    loader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      setTexture(tex);
    }, undefined, () => {
      console.warn(`Failed to load ${url}, using fallback.`);
    });
  }, [url]);
  return texture;
};

export const TexturesContext = createContext<any>(null);

export const TexturesProvider = ({ children }: { children: React.ReactNode }) => {
  const bg = useSafeTexture('/bg.png', fallbackBg);
  const fg = useSafeTexture('/fg.png', fallbackFg);
  const target = useSafeTexture('/normal.png', fallbackTarget);
  const face1 = useSafeTexture('/face1.png', fallbackFace1);
  const face2 = useSafeTexture('/face2.png', fallbackFace2);
  const face3 = useSafeTexture('/face3.png', fallbackFace3);
  const face4 = useSafeTexture('/face4.png', fallbackFace4);

  return (
    <TexturesContext.Provider value={{ bg, fg, target, faces: [face1, face2, face3, face4] }}>
      {children}
    </TexturesContext.Provider>
  );
};
