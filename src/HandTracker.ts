import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

export class HandTracker {
  private handLandmarker: HandLandmarker | null = null;
  private video: HTMLVideoElement | null = null;
  private isDetecting = false;

  public aim: { x: number, y: number } = { x: 0.5, y: 0.5 };
  private targetAim: { x: number, y: number } = { x: 0.5, y: 0.5 };
  
  public isShooting = false;
  public shootTriggered = false;
  private wasShooting = false;

  async initialize(videoElement: HTMLVideoElement) {
    this.video = videoElement;
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
    );
    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
        delegate: "GPU"
      },
      runningMode: "VIDEO",
      numHands: 1
    });
  }

  start() {
    this.isDetecting = true;
    this.detect();
  }

  stop() {
    this.isDetecting = false;
  }

  private detect = () => {
    if (!this.isDetecting || !this.handLandmarker || !this.video) return;

    if (this.video.readyState >= 2) {
      const results = this.handLandmarker.detectForVideo(this.video, performance.now());
      if (results.landmarks && results.landmarks.length > 0) {
        const landmarks = results.landmarks[0];
        
        // Use index finger tip (8) for aiming
        const aimLandmark = landmarks[8];
        
        // Mirror X
        this.targetAim.x = 1 - aimLandmark.x;
        this.targetAim.y = aimLandmark.y;

        // Shoot detection: thumb tip (4) close to index PIP (6)
        const thumbTip = landmarks[4];
        const indexPip = landmarks[6];
        const dist = Math.hypot(thumbTip.x - indexPip.x, thumbTip.y - indexPip.y, thumbTip.z - indexPip.z);
        
        this.isShooting = dist < 0.06;

        if (this.isShooting && !this.wasShooting) {
          this.shootTriggered = true;
        }
        this.wasShooting = this.isShooting;
      }
    }

    // Smooth aim
    this.aim.x += (this.targetAim.x - this.aim.x) * 0.3;
    this.aim.y += (this.targetAim.y - this.aim.y) * 0.3;

    requestAnimationFrame(this.detect);
  }
}
