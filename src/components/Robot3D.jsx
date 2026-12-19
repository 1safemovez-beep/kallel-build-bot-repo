import React, { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Kallel — BuildBot2's 3D robot teammate. A matte-white bot with a dark visor,
 * glowing eyes, antenna, torso and arms, drifting in brand-colored particles.
 * Gestures live while you chat: waves hello, jumps when you send, dances and
 * spins when a reply lands, nods and talks while thinking. Pure three.js:
 * initializes on mount, disposes everything on unmount.
 *
 * frame: "head" = close-up portrait (small avatars), "full" = body + arms.
 * autoWave: waves on his own every ~10s when idle (empty-chat state).
 */
export default function Robot3D({
  size = 44,
  frame = "head",
  thinking = false,
  talking = false,
  jump = false,
  spin = false,
  flip = false,
  dance = false,
  wave = false,
  autoWave = false,
  className = "",
}) {
  const hostRef = useRef(null);
  const flagsRef = useRef({ thinking, talking, autoWave });
  flagsRef.current = { thinking, talking, autoWave };
  const gestureStarts = useRef({});
  const spinStartRef = useRef(null);
  const flipStartRef = useRef(null);

  // Record when each gesture prop turns on so the render loop runs the
  // animation exactly once from its start time.
  useEffect(() => { if (jump) gestureStarts.current.jump = performance.now(); }, [jump]);
  useEffect(() => { if (spin) gestureStarts.current.spin = performance.now(); }, [spin]);
  useEffect(() => { if (flip) gestureStarts.current.flip = performance.now(); }, [flip]);
  useEffect(() => { if (dance) gestureStarts.current.dance = performance.now(); }, [dance]);
  useEffect(() => { if (wave) gestureStarts.current.wave = performance.now(); }, [wave]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const W = host.clientWidth || size;
    const H = host.clientHeight || size;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H);
    renderer.domElement.style.display = "block";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const isFull = frame === "full";
    const camera = new THREE.PerspectiveCamera(35, W / H, 0.1, 50);
    camera.position.set(0, isFull ? -0.35 : 0.15, isFull ? 6.8 : 4.4);
    camera.lookAt(0, isFull ? -0.55 : 0.1, 0);

    // Lights: soft studio key + brand-colored rim glows.
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a84c9, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(2.2, 3, 3.5);
    scene.add(key);
    const rimPurple = new THREE.PointLight(0x5b4bff, 1.4, 12);
    rimPurple.position.set(-2.4, -1, 2);
    scene.add(rimPurple);
    const rimTeal = new THREE.PointLight(0x1fbf8f, 0.9, 10);
    rimTeal.position.set(2.4, -0.6, 2.4);
    scene.add(rimTeal);

    // rig carries gesture offsets (jump/dance/spin/flip); bot carries the body.
    const rig = new THREE.Group();
    scene.add(rig);
    const bot = new THREE.Group();
    rig.add(bot);

    const disposables = [];
    const track = (obj) => { disposables.push(obj); return obj; };

    const white = track(new THREE.MeshStandardMaterial({ color: 0xf3f1fb, roughness: 0.35, metalness: 0.08 }));
    const dark = track(new THREE.MeshStandardMaterial({ color: 0x1b1838, roughness: 0.3, metalness: 0.25 }));
    const eyeMat = track(new THREE.MeshStandardMaterial({ color: 0x5b4bff, emissive: 0x5b4bff, emissiveIntensity: 1.6, roughness: 0.2 }));
    const accent = track(new THREE.MeshStandardMaterial({ color: 0x1fbf8f, emissive: 0x1fbf8f, emissiveIntensity: 0.7, roughness: 0.3 }));
    const tipMat = track(new THREE.MeshStandardMaterial({ color: 0x1fbf8f, emissive: 0x1fbf8f, emissiveIntensity: 0.7, roughness: 0.3 }));
    const mouthMat = track(new THREE.MeshStandardMaterial({ color: 0x5b4bff, emissive: 0x5b4bff, emissiveIntensity: 1.2, roughness: 0.2 }));

    // Head shell (rounded white)
    const headGeo = track(new THREE.SphereGeometry(1, 48, 40));
    const head = new THREE.Mesh(headGeo, white);
    head.scale.set(1, 0.88, 0.92);
    bot.add(head);

    // Dark visor face
    const visorGeo = track(new THREE.SphereGeometry(0.78, 40, 32, 0, Math.PI * 2, 0, Math.PI));
    const visor = new THREE.Mesh(visorGeo, dark);
    visor.scale.set(0.92, 0.62, 0.9);
    visor.position.set(0, 0.02, 0.28);
    bot.add(visor);

    // Glowing eyes (blink by scaling)
    const eyeGeo = track(new THREE.CapsuleGeometry(0.09, 0.12, 6, 12));
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.26, 0.06, 1.0);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.26;
    bot.add(eyeL, eyeR);

    // Mouth bar (scales while talking)
    const mouthGeo = track(new THREE.CapsuleGeometry(0.05, 0.14, 6, 10));
    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, -0.3, 0.96);
    bot.add(mouth);

    // Teal side ears
    const earGeo = track(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 24));
    const earL = new THREE.Mesh(earGeo, accent);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-1.02, 0, 0);
    const earR = earL.clone();
    earR.position.x = 1.02;
    bot.add(earL, earR);

    // Antenna with glowing tip (pulses while thinking)
    const stemGeo = track(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 12));
    const stem = new THREE.Mesh(stemGeo, dark);
    stem.position.set(0, 1.09, 0);
    const tipGeo = track(new THREE.SphereGeometry(0.09, 20, 16));
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.set(0, 1.36, 0);
    bot.add(stem, tip);

    // Torso + glowing chest core + arms (for the full-body frames)
    const torsoGeo = track(new THREE.CapsuleGeometry(0.52, 0.7, 8, 24));
    const torso = new THREE.Mesh(torsoGeo, white);
    torso.position.set(0, -1.55, 0);
    torso.scale.set(1, 1, 0.8);
    bot.add(torso);
    const coreGeo = track(new THREE.SphereGeometry(0.12, 20, 16));
    const core = new THREE.Mesh(coreGeo, accent);
    core.position.set(0, -1.45, 0.45);
    bot.add(core);

    const mkArm = (side) => {
      const g = new THREE.Group();
      g.position.set(0.62 * side, -1.15, 0);
      const geo = track(new THREE.CapsuleGeometry(0.09, 0.5, 6, 12));
      const arm = new THREE.Mesh(geo, white);
      arm.position.y = -0.34;
      const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 16, 12)), accent);
      hand.position.y = -0.72;
      g.add(arm, hand);
      bot.add(g);
      return g;
    };
    const armL = mkArm(-1);
    const armR = mkArm(1);

    // The "environment": drifting brand-colored particles.
    const mkParticles = (color, count) => {
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const r = 1.8 + Math.random() * 1.4;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.6;
        pos[i * 3 + 2] = r * Math.cos(phi);
      }
      const g = track(new THREE.BufferGeometry());
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const m = track(new THREE.PointsMaterial({ color, size: 0.05, transparent: true, opacity: 0.8 }));
      return new THREE.Points(g, m);
    };
    const dustPurple = mkParticles(0x5b4bff, 26);
    const dustTeal = mkParticles(0x1fbf8f, 18);
    scene.add(dustPurple, dustTeal);

    // Gentle pointer/touch parallax: Kallel looks toward your finger.
    const pointer = { x: 0, y: 0 };
    const onPointer = (e) => {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    };
    host.addEventListener("pointermove", onPointer);

    const clock = new THREE.Clock();
    let raf = 0;
    let nextBlink = 2.2;
    let blinkT = -1;
    let nextAutoWave = 3.5;

    const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const { thinking: th, talking: tk, autoWave: aw } = flagsRef.current;

      // Gestures: run once from their recorded start time.
      const nowMs = performance.now();
      const act = (key, dur) => {
        const s = gestureStarts.current[key];
        if (s == null) return -1;
        const p = (nowMs - s) / dur;
        if (p >= 1) { delete gestureStarts.current[key]; return -1; }
        return p;
      };

      // Auto-wave: Kallel waves on his own when the chat is empty.
      if (aw && !gestureStarts.current.wave && t > nextAutoWave) {
        gestureStarts.current.wave = nowMs;
        nextAutoWave = t + 9 + Math.random() * 5;
      }

      // Jump: pop up, land with a squash, tiny second hop.
      let gy = 0;
      let gs = 1;
      const pj = act("jump", 900);
      if (pj >= 0) {
        if (pj < 0.3) { gy = -(pj / 0.3) * 0.4; gs = 1.05; }
        else if (pj < 0.55) { gy = -(1 - (pj - 0.3) / 0.25) * 0.4; gs = 0.93; }
        else if (pj < 0.7) { gy = -Math.sin(((pj - 0.55) / 0.15) * Math.PI) * 0.15; }
      }

      // Dance: sweep side to side with a lean.
      let gx = 0;
      let gz = 0;
      const pd = act("dance", 1800);
      if (pd >= 0) {
        gx = Math.sin(pd * Math.PI * 4) * 0.14;
        gz = Math.sin(pd * Math.PI * 4) * 0.14;
      }

      // Spin: one full eased turn.
      const ps = act("spin", 1000);
      if (ps >= 0) {
        if (spinStartRef.current === null) spinStartRef.current = rig.rotation.y;
        rig.rotation.y = spinStartRef.current + Math.PI * 2 * easeInOut(ps);
      } else if (spinStartRef.current !== null) {
        spinStartRef.current = null;
        rig.rotation.y = rig.rotation.y % (Math.PI * 2);
      }

      // Flip: one full forward flip.
      const pf = act("flip", 800);
      if (pf >= 0) {
        if (flipStartRef.current === null) flipStartRef.current = rig.rotation.x;
        rig.rotation.x = flipStartRef.current + Math.PI * 2 * easeInOut(pf);
      } else if (flipStartRef.current !== null) {
        flipStartRef.current = null;
        rig.rotation.x = rig.rotation.x % (Math.PI * 2);
      }

      // Arms: idle sway; swinging while dancing; the right one waves.
      const pw = act("wave", 2400);
      let armRTarget = 0.12 * Math.sin(t * 1.6);
      let armLTarget = -0.12 * Math.sin(t * 1.6);
      if (pd >= 0) {
        armRTarget = 0.9 + Math.sin(pd * Math.PI * 8) * 0.5;
        armLTarget = -0.9 - Math.sin(pd * Math.PI * 8) * 0.5;
      }
      if (pw >= 0) armRTarget = 2.4 + Math.sin(pw * Math.PI * 6) * 0.35;
      armR.rotation.z += (armRTarget - armR.rotation.z) * 0.25;
      armL.rotation.z += (armLTarget - armL.rotation.z) * 0.25;

      // Idle float + a nervous bob while thinking.
      rig.position.y = Math.sin(t * 1.4) * 0.06 + (th ? Math.sin(t * 6) * 0.02 : 0) + gy;
      rig.position.x = gx;
      rig.rotation.z = gz;
      rig.scale.y = gs;
      rig.scale.x = 1 / gs;

      // Parallax look (paused while a spin/flip owns the rotation).
      if (ps < 0) rig.rotation.y += (pointer.x * 0.5 - rig.rotation.y) * 0.06;
      if (pf < 0) rig.rotation.x += (pointer.y * 0.25 - rig.rotation.x) * 0.06;

      // Blink every few seconds.
      if (blinkT < 0 && t > nextBlink) {
        blinkT = 0;
        nextBlink = t + 2.2 + Math.random() * 2.8;
      }
      if (blinkT >= 0) {
        blinkT += dt;
        if (blinkT >= 0.22) {
          blinkT = -1;
          eyeL.scale.y = 1;
          eyeR.scale.y = 1;
        } else {
          const s = Math.max(0.08, Math.cos((Math.PI * blinkT) / 0.22));
          eyeL.scale.y = s;
          eyeR.scale.y = s;
        }
      }

      // Talking mouth + nodding head + thinking antenna.
      mouth.scale.y = tk ? 0.4 + 0.6 * Math.abs(Math.sin(t * 8)) : 1;
      head.rotation.x = tk ? Math.sin(t * 5) * 0.05 : 0;
      tipMat.emissiveIntensity = th ? 1.2 + Math.sin(t * 8) * 0.8 : 0.7;

      dustPurple.rotation.y = t * 0.05;
      dustTeal.rotation.y = -t * 0.04;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      host.removeEventListener("pointermove", onPointer);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [size, frame]);

  return (
    <span
      ref={hostRef}
      className={`inline-block shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}