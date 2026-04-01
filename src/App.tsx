/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { HandTracker } from './HandTracker';
import { GameScene } from './GameScene';
import { TexturesProvider } from './TexturesContext';
import { soundManager } from './SoundManager';

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [tracker] = useState(() => new HandTracker());
  const [score, setScore] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    const init = async () => {
      if (!videoRef.current) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = async () => {
          videoRef.current!.play();
          await tracker.initialize(videoRef.current!);
          tracker.start();
          setIsReady(true);
        };
      } catch (err) {
        console.error("Error accessing webcam:", err);
      }
    };
    init();
    return () => tracker.stop();
  }, [tracker]);

  return (
    <div className="w-full h-screen relative overflow-hidden bg-black">
      <video ref={videoRef} className="hidden" playsInline />
      
      {!isReady && (
        <div className="absolute inset-0 flex items-center justify-center text-white z-50 bg-black/80">
          <div className="text-2xl font-bold">Loading Hand Tracking... Please allow camera access.</div>
        </div>
      )}

      {isReady && !hasStarted && (
        <div className="absolute inset-0 flex items-center justify-center text-white z-50 bg-black/80">
          <button 
            className="px-8 py-4 bg-green-500 hover:bg-green-400 text-white text-3xl font-bold rounded-2xl shadow-lg transform transition hover:scale-105 cursor-pointer"
            onClick={() => {
              soundManager.init();
              setHasStarted(true);
            }}
          >
            Start Game
          </button>
        </div>
      )}

      <div className="absolute top-4 left-4 z-10 text-white text-4xl font-bold drop-shadow-lg">
        Score: {score}
      </div>
      <div id="timer-display" className="absolute top-16 left-4 z-10 text-white text-2xl font-bold drop-shadow-lg">
        Time: 10.0s
      </div>
      <div id="bonus-display" className="absolute top-24 left-4 z-10 text-yellow-400 text-2xl font-bold drop-shadow-lg transition-opacity duration-500 opacity-0 pointer-events-none">
      </div>

      <div className="absolute top-4 right-4 z-10 text-white text-xl drop-shadow-lg text-right">
        <p>Aim with your hand.</p>
        <p>Pinch thumb and index to shoot!</p>
        <p className="text-green-400">Target: +5 pts</p>
        <p className="text-red-400">Face: -10 pts</p>
      </div>

      {hasStarted && (
        <Canvas camera={{ position: [0, 0, 12], fov: 50 }}>
          <TexturesProvider>
            <GameScene tracker={tracker} onScore={(pts) => setScore(s => s + pts)} />
          </TexturesProvider>
        </Canvas>
      )}
    </div>
  );
}
