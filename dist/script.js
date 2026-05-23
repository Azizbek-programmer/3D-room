/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  INTERACTION ENGINE — 3D Room CSS Art
 *  Designed by: Jarlan Perez (original room)
 *  Interaction engine: premium cinematic system
 *
 *  Architecture:
 *   ┌─────────────────────────────────────────────────┐
 *   │  AnimationController  (state machine / hub)      │
 *   │   ├── CameraController   (lerp + apply transform)│
 *   │   ├── MouseController    (parallax overlay)      │
 *   │   ├── DragController     (drag + inertia)        │
 *   │   └── BreathingController(idle sine drift)       │
 *   └─────────────────────────────────────────────────┘
 * ═══════════════════════════════════════════════════════════════════════════
 */




// ═══════════════════════════════════════════════════════════════════════════
//  ① CONFIG — All tuning knobs in one place
// ═══════════════════════════════════════════════════════════════════════════
const CONFIG = {
  // ── Initial camera resting angle
  REST_ROT_X: 75,             // degrees — isometric top-down tilt
  REST_ROT_Z: 45,             // degrees — 45° rotated side view

  // ── CSS perspective depth
  PERSPECTIVE: '90vw',        // CSS perspective value on the #h transform

  // ── CSS vertical offset
  TRANSLATE_Z: '-9vw',        // CSS translateZ on the #h transform

  // ── Drag rotation
  DRAG_SENSITIVITY: 0.35,     // multiplier — lower = slower/heavier drag
  DRAG_FRICTION: 0.88,        // momentum decay per frame (0–1, higher = more coast)
  DRAG_MIN_VELOCITY: 0.01,    // velocity below which inertia stops
  CLAMP_ROT_X_MIN: 0,         // minimum X rotation (matches original behaviour)
  CLAMP_ROT_X_MAX: 180,       // maximum X rotation (matches original behaviour)

  // ── Mouse parallax overlay (desktop only)
  MOUSE_SENSITIVITY_X: 2.8,   // max degrees of tilt from mouse vertical position
  MOUSE_SENSITIVITY_Z: 3.2,   // max degrees of tilt from mouse horizontal position
  MOUSE_LERP: 0.055,          // smoothing factor (lower = lazier, more luxurious)
  MOUSE_LEAVE_DURATION: 0.8,  // seconds to return to zero parallax on mouse leave

  // ── Main camera lerp
  CAMERA_LERP: 0.072,         // main rotation interpolation speed (lower = smoother)

  // ── Idle breathing animation
  IDLE_TRIGGER_MS: 2800,      // ms of inactivity before breathing activates
  BREATH_AMPLITUDE_X: 0.45,   // degrees of breathing drift on X axis
  BREATH_AMPLITUDE_Z: 0.45,   // degrees of breathing drift on Z axis
  BREATH_PERIOD_S: 6.5,       // seconds per full breath cycle
  BREATH_FADE_IN: 1.4,        // seconds to fade breathing in
  BREATH_FADE_OUT: 0.4,       // seconds to fade breathing out on interaction

  // ── Responsive: disable parallax on touch/mobile
  DISABLE_PARALLAX_MOBILE: true,
};


// ═══════════════════════════════════════════════════════════════════════════
//  UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

/** Linear interpolation */
const lerp = (a, b, t) => a + (b - a) * t;

/** Clamp a value between min and max */
const clamp = (val, min, max) => Math.min(Math.max(val, min), max);

/** Check if device is primarily touch-based */
const isTouchDevice = () =>
  CONFIG.DISABLE_PARALLAX_MOBILE &&
  (navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches);


// ═══════════════════════════════════════════════════════════════════════════
//  ② CAMERA CONTROLLER
//  Owns: rotation state, applies CSS transform each frame
// ═══════════════════════════════════════════════════════════════════════════
const CameraController = (() => {
  // Current displayed rotation (smoothed)
  let currentX = CONFIG.REST_ROT_X;
  let currentZ = CONFIG.REST_ROT_Z;

  // Target rotation (set by drag/mouse/breathing)
  const target = {
    x: CONFIG.REST_ROT_X,
    z: CONFIG.REST_ROT_Z,
  };

  let house = null;

  function init(el) {
    house = el;
    // Set initial transform immediately
    applyTransform(currentX, currentZ);
  }

  function applyTransform(rx, rz) {
    house.style.transform = `
      perspective(${CONFIG.PERSPECTIVE})
      rotateX(${rx}deg)
      rotateZ(${rz}deg)
      translateZ(${CONFIG.TRANSLATE_Z})
    `;
  }

  /** Called every GSAP ticker frame */
  function tick(mouseOffset) {
    // Lerp current toward target
    currentX = lerp(currentX, target.x + mouseOffset.x, CONFIG.CAMERA_LERP);
    currentZ = lerp(currentZ, target.z + mouseOffset.z, CONFIG.CAMERA_LERP);
    applyTransform(currentX, currentZ);
  }

  function setTarget(x, z) {
    target.x = x;
    target.z = z;
  }

  function getTarget() {
    return { x: target.x, z: target.z };
  }

  function getCurrent() {
    return { x: currentX, z: currentZ };
  }

  return { init, tick, setTarget, getTarget, getCurrent };
})();


// ═══════════════════════════════════════════════════════════════════════════
//  ③ MOUSE CONTROLLER
//  Subtle parallax overlay — runs only when NOT dragging, desktop only
// ═══════════════════════════════════════════════════════════════════════════
const MouseController = (() => {
  // Normalized mouse position [-1, 1]
  let normX = 0; // vertical (affects rotX)
  let normZ = 0; // horizontal (affects rotZ)

  // Smoothed offset values actually applied
  let smoothX = 0;
  let smoothZ = 0;

  // Whether parallax is active
  let enabled = false;
  let active = false; // true when mouse is on page

  function init() {
    if (isTouchDevice()) return;
    enabled = true;

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseleave', onMouseLeave);
  }

  function onMouseMove(e) {
    if (!enabled) return;
    active = true;
    // Normalize to [-1, 1] from window center
    normX = (e.clientY / window.innerHeight) * 2 - 1; // vertical
    normZ = (e.clientX / window.innerWidth) * 2 - 1;  // horizontal
  }

  function onMouseLeave() {
    active = false;
    normX = 0;
    normZ = 0;
  }

  /** Called each frame by AnimationController. Returns smoothed offset. */
  function tick(isDragging) {
    if (!enabled || isDragging) {
      // When dragging or disabled, decay back to zero quickly
      smoothX = lerp(smoothX, 0, 0.12);
      smoothZ = lerp(smoothZ, 0, 0.12);
      return { x: smoothX, z: smoothZ };
    }

    const targetX = -normX * CONFIG.MOUSE_SENSITIVITY_X;
    const targetZ = normZ * CONFIG.MOUSE_SENSITIVITY_Z;

    smoothX = lerp(smoothX, targetX, CONFIG.MOUSE_LERP);
    smoothZ = lerp(smoothZ, targetZ, CONFIG.MOUSE_LERP);

    return { x: smoothX, z: smoothZ };
  }

  /** Instantly zero out the parallax offset — call on drag start */
  function snapToZero() {
    smoothX = 0;
    smoothZ = 0;
    normX = 0;
    normZ = 0;
  }

  function destroy() {
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseleave', onMouseLeave);
  }

  return { init, tick, snapToZero, destroy };
})();


// ═══════════════════════════════════════════════════════════════════════════
//  ④ DRAG CONTROLLER
//  Drag-to-rotate with inertia momentum on release
// ═══════════════════════════════════════════════════════════════════════════
const DragController = (() => {
  let isDragging = false;

  // Drag start values
  let startX = 0;
  let startY = 0;
  let startTargetX = 0;
  let startTargetZ = 0;

  // Velocity tracking for inertia
  let prevDeltaX = 0;
  let prevDeltaY = 0;
  let velocityX = 0; // affects rotZ
  let velocityY = 0; // affects rotX

  // Inertia state
  let inertiaActive = false;

  let onDragStart = null;
  let onDragEnd = null;
  let getTarget = null;
  let setTarget = null;
  let snapParallax = null; // reference to MouseController.snapToZero

  function init(callbacks) {
    onDragStart = callbacks.onDragStart;
    onDragEnd = callbacks.onDragEnd;
    getTarget = callbacks.getTarget;
    setTarget = callbacks.setTarget;
    snapParallax = callbacks.snapParallax;

    document.addEventListener('pointerdown', handleDown);
    document.addEventListener('pointermove', handleMove);
    document.addEventListener('pointerup', handleUp);
    document.addEventListener('pointerleave', handleUp);
  }

  function handleDown(e) {
    // Don't start drag on right-click
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    isDragging = true;
    inertiaActive = false;
    velocityX = 0;
    velocityY = 0;

    startX = e.pageX;
    startY = e.pageY;

    const t = getTarget();
    startTargetX = t.x;
    startTargetZ = t.z;

    prevDeltaX = 0;
    prevDeltaY = 0;

    // Immediately zero out parallax so it doesn't fight vertical drag
    snapParallax?.();

    document.body.style.cursor = 'grabbing';
    onDragStart?.();
  }

  function handleMove(e) {
    if (!isDragging) return;

    const deltaX = e.pageX - startX; // horizontal drag → Z rotation
    const deltaY = e.pageY - startY; // vertical drag → X rotation

    // Track per-frame velocity for inertia
    // Use a simple running average over 2 frames for stability
    velocityX = velocityX * 0.4 + (deltaX - prevDeltaX) * CONFIG.DRAG_SENSITIVITY * 0.6;
    velocityY = velocityY * 0.4 + (deltaY - prevDeltaY) * CONFIG.DRAG_SENSITIVITY * 0.6;
    prevDeltaX = deltaX;
    prevDeltaY = deltaY;

    // Horizontal drag rotates Z (same as original: rotZ = currentRotZ - deltaX*sens)
    const newZ = startTargetZ - deltaX * CONFIG.DRAG_SENSITIVITY;
    // Vertical drag rotates X
    // INVERTED vs original: dragging UP = more overhead view (higher rotX)
    // This feels natural: pull camera up to see more from above
    const newX = clamp(
      startTargetX - deltaY * CONFIG.DRAG_SENSITIVITY,
      CONFIG.CLAMP_ROT_X_MIN,
      CONFIG.CLAMP_ROT_X_MAX
    );

    setTarget(newX, newZ);
  }

  function handleUp() {
    if (!isDragging) return;
    isDragging = false;
    inertiaActive = true;

    document.body.style.cursor = 'grab';
    onDragEnd?.();
  }

  /**
   * Called each ticker frame.
   * Applies momentum decay when inertia is active.
   */
  function tick() {
    if (!inertiaActive) return;

    const speed = Math.sqrt(velocityX * velocityX + velocityY * velocityY);
    if (speed < CONFIG.DRAG_MIN_VELOCITY) {
      inertiaActive = false;
      velocityX = 0;
      velocityY = 0;
      return;
    }

    // Decay velocity
    velocityX *= CONFIG.DRAG_FRICTION;
    velocityY *= CONFIG.DRAG_FRICTION;

    const t = getTarget();
    const newZ = t.z - velocityX;
    // Y inertia direction matches the inverted drag direction above
    const newX = clamp(t.x - velocityY, CONFIG.CLAMP_ROT_X_MIN, CONFIG.CLAMP_ROT_X_MAX);
    setTarget(newX, newZ);
  }

  function getIsDragging() {
    return isDragging;
  }

  function destroy() {
    document.removeEventListener('pointerdown', handleDown);
    document.removeEventListener('pointermove', handleMove);
    document.removeEventListener('pointerup', handleUp);
    document.removeEventListener('pointerleave', handleUp);
  }

  return { init, tick, getIsDragging, destroy };
})();


// ═══════════════════════════════════════════════════════════════════════════
//  ⑤ BREATHING CONTROLLER
//  Ultra-subtle sinusoidal idle drift — activates after inactivity
// ═══════════════════════════════════════════════════════════════════════════
const BreathingController = (() => {
  let amplitude = 0;        // 0 → 1 (fades in/out via GSAP tween)
  let elapsedS = 0;         // accumulated time in seconds for sine wave
  let idleTimer = null;
  let isBreathing = false;

  let getTarget = null;
  let setTarget = null;

  function init(callbacks) {
    getTarget = callbacks.getTarget;
    setTarget = callbacks.setTarget;
  }

  /** Call this whenever user interacts — resets idle timer */
  function onInteraction() {
    clearTimeout(idleTimer);

    if (isBreathing) {
      // Fade breathing out immediately
      isBreathing = false;
      gsap.to({ a: amplitude }, {
        a: 0,
        duration: CONFIG.BREATH_FADE_OUT,
        ease: 'power2.out',
        onUpdate: function () {
          amplitude = this.targets()[0].a;
        },
      });
    }

    // Schedule re-activation after inactivity period
    idleTimer = setTimeout(startBreathing, CONFIG.IDLE_TRIGGER_MS);
  }

  function startBreathing() {
    if (isBreathing) return;
    isBreathing = true;

    // Fade breathing amplitude in slowly
    gsap.to({ a: amplitude }, {
      a: 1,
      duration: CONFIG.BREATH_FADE_IN,
      ease: 'power1.inOut',
      onUpdate: function () {
        amplitude = this.targets()[0].a;
      },
    });
  }

  /**
   * Called each ticker frame.
   * Returns { x, z } offset to add to base camera target.
   */
  function tick(deltaSeconds) {
    if (amplitude < 0.001) return { x: 0, z: 0 };

    elapsedS += deltaSeconds;
    const phase = (elapsedS / CONFIG.BREATH_PERIOD_S) * Math.PI * 2;

    const offsetX = Math.sin(phase) * CONFIG.BREATH_AMPLITUDE_X * amplitude;
    // Slightly offset Z phase so it doesn't feel mechanical
    const offsetZ = Math.sin(phase * 0.7 + 1.2) * CONFIG.BREATH_AMPLITUDE_Z * amplitude;

    return { x: offsetX, z: offsetZ };
  }

  function destroy() {
    clearTimeout(idleTimer);
  }

  return { init, onInteraction, tick, destroy };
})();


// ═══════════════════════════════════════════════════════════════════════════
//  ⑥ ANIMATION CONTROLLER — State machine & coordinator
// ═══════════════════════════════════════════════════════════════════════════
const AnimationController = (() => {
  let lastTime = 0;

  function init(house) {
    // 1. Camera
    CameraController.init(house);

    // 2. Breathing — pass camera target accessors
    BreathingController.init({
      getTarget: CameraController.getTarget,
      setTarget: CameraController.setTarget,
    });

    // 3. Mouse parallax
    MouseController.init();

    // 4. Drag — pass camera target accessors + lifecycle hooks + parallax snap
    DragController.init({
      getTarget: CameraController.getTarget,
      setTarget: CameraController.setTarget,
      snapParallax: MouseController.snapToZero,
      onDragStart: () => {
        BreathingController.onInteraction();
      },
      onDragEnd: () => {
        BreathingController.onInteraction();
      },
    });

    // Pointer activity → reset idle timer (for non-drag mouse moves too)
    document.addEventListener('pointermove', () => {
      BreathingController.onInteraction();
    }, { passive: true });

    // Set initial cursor
    document.body.style.cursor = 'grab';

    // Start idle timer immediately (so breathing can start if user doesn't touch)
    BreathingController.onInteraction();

    // 5. Start GSAP ticker
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0); // No lag compensation — keeps timing tight
  }

  function onTick(time, deltaTime) {
    // deltaTime is in ms from GSAP, convert to seconds
    const deltaSeconds = deltaTime / 1000;

    const isDragging = DragController.getIsDragging();

    // Run drag inertia
    DragController.tick();

    // Get breathing offset (applied to base target, not to current position)
    const breathOffset = BreathingController.tick(deltaSeconds);

    // The "effective" target = camera base target + breathing
    // We don't add breathing into setTarget directly (that would drift),
    // instead we store it as an additive offset passed to CameraController
    const breathAdditive = isDragging
      ? { x: 0, z: 0 }  // no breathing during drag
      : breathOffset;

    // Get mouse parallax offset (additive on top)
    const mouseOffset = MouseController.tick(isDragging);

    // Combined additive: mouse + breath
    const totalAdditive = {
      x: mouseOffset.x + breathAdditive.x,
      z: mouseOffset.z + breathAdditive.z,
    };

    // Camera tick: lerp current → target, then apply combined additive
    CameraController.tick(totalAdditive);
  }

  function destroy() {
    gsap.ticker.remove(onTick);
    MouseController.destroy();
    DragController.destroy();
    BreathingController.destroy();
  }

  return { init, destroy };
})();


// ═══════════════════════════════════════════════════════════════════════════
//  ENTRY POINT
// ═══════════════════════════════════════════════════════════════════════════
function init() {
  const house = document.querySelector('#h');
  if (!house) {
    console.error('[InteractionEngine] #h element not found.');
    return;
  }

  AnimationController.init(house);

  // Expose for debugging in console: window.ROOM_CONFIG, window.ROOM_ENGINE
  window.ROOM_CONFIG = CONFIG;
  window.ROOM_ENGINE = AnimationController;

  console.log(
    '%c[Interaction Engine] Initialized — GSAP ticker running',
    'color: #a78bfa; font-weight: bold;'
  );
  console.log('%c  CONFIG exposed at window.ROOM_CONFIG', 'color: #6ee7b7;');
}

// ─── BOOTSTRAP ────────────────────────────────────────────────────────────
// Script is at the bottom of <body> so DOM is already parsed.
// GSAP is loaded synchronously in the script tag just above this one.
// readyState check is a safety net for any edge-case environments.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}