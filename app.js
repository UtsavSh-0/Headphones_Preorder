// Sony WH-1000XM6 Scrollytelling Engine

const canvas = document.getElementById('scrollytelling-canvas');
const ctx = canvas.getContext('2d');
const preloader = document.getElementById('preloader');
const preloaderBar = document.getElementById('preloader-progress-bar');
const preloaderPercent = document.getElementById('preloader-percent');
const annotationsOverlay = document.getElementById('annotations-overlay');
const mainNav = document.getElementById('main-nav');
const scrollIndicator = document.getElementById('scroll-indicator');

const totalFrames = 240;
const images = [];
let loadedImagesCount = 0;

let currentFrame = 1;
let targetFrame = 1;
const lerpEase = 0.08; // Smooth frame easing factor (higher = faster response, lower = smoother)

// Get path for a frame index (1-indexed, padded to 3 digits)
function getFramePath(index) {
  const pad = String(index).padStart(3, '0');
  return `./ezgif-6cf8d56bb7778016-jpg/ezgif-frame-${pad}.jpg`;
}

// Preload all 240 images to ensure hardware-accelerated playback on scroll
function preloadImages() {
  return new Promise((resolve) => {
    for (let i = 1; i <= totalFrames; i++) {
      const img = new Image();
      img.src = getFramePath(i);
      img.onload = () => {
        loadedImagesCount++;
        const percent = Math.round((loadedImagesCount / totalFrames) * 100);
        
        preloaderBar.style.width = `${percent}%`;
        preloaderPercent.innerText = `${percent}%`;
        
        if (loadedImagesCount === totalFrames) {
          resolve();
        }
      };
      img.onerror = () => {
        // Recover gracefully if image fails to load
        loadedImagesCount++;
        if (loadedImagesCount === totalFrames) {
          resolve();
        }
      };
      images.push(img);
    }
  });
}

// Fit image into canvas keeping aspect ratio (similar to object-fit: contain)
function drawImageScaled(img) {
  if (!img) return;

  const canvasWidth = canvas.width;
  const canvasHeight = canvas.height;
  
  // Image aspect ratio is 16:9 (1920x1080)
  const imageWidth = img.naturalWidth || 1920;
  const imageHeight = img.naturalHeight || 1080;
  
  const canvasAspect = canvasWidth / canvasHeight;
  const imageAspect = imageWidth / imageHeight;
  
  let drawWidth, drawHeight, drawX, drawY;
  
  if (canvasAspect > imageAspect) {
    // Canvas is wider than the image
    drawHeight = canvasHeight;
    drawWidth = canvasHeight * imageAspect;
    drawX = (canvasWidth - drawWidth) / 2;
    drawY = 0;
  } else {
    // Canvas is taller than the image
    drawWidth = canvasWidth;
    drawHeight = canvasWidth / imageAspect;
    drawX = 0;
    drawY = (canvasHeight - drawHeight) / 2;
  }
  
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
  
  // Track and align interactive HTML hotspot overlays to matching canvas coordinates
  updateHotspots(drawX, drawY, drawWidth, drawHeight);
}

// Position interactive hotspots matching the hardware components in 2D space
function updateHotspots(drawX, drawY, drawWidth, drawHeight) {
  // Coordinates are percentage offsets relative to the image bounds (0 to 1)
  const hotspots = [
    { id: 'hotspot-battery', rx: 0.275, ry: 0.725 },
    { id: 'hotspot-processor', rx: 0.325, ry: 0.655 },
    { id: 'hotspot-mics', rx: 0.59, ry: 0.65 },
    { id: 'hotspot-driver', rx: 0.72, ry: 0.63 }
  ];
  
  hotspots.forEach(hs => {
    const el = document.getElementById(hs.id);
    if (el) {
      // Calculate pixel coordinate on canvas
      const pxX = drawX + drawWidth * hs.rx;
      const pxY = drawY + drawHeight * hs.ry;
      
      // Convert to percent of canvas bounds for CSS overlaying
      const pctX = (pxX / canvas.width) * 100;
      const pctY = (pxY / canvas.height) * 100;
      
      el.style.left = `${pctX}%`;
      el.style.top = `${pctY}%`;
    }
  });
}

// Adjust canvas resolution for high-density (Retina) displays
function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.scale(dpr, dpr);
  
  // Re-render current frame immediately to avoid flickering on resize
  drawImageScaled(images[Math.round(currentFrame) - 1]);
}

// Map scroll percentage to frame index
function calculateTargetFrame(scrollFraction) {
  // 0% to 50% scroll: Disassemble / Explode (Frame 1 to 240)
  if (scrollFraction <= 0.50) {
    const localFraction = scrollFraction / 0.50;
    return Math.max(1, Math.min(totalFrames, Math.floor(localFraction * (totalFrames - 1)) + 1));
  }
  // 50% to 85% scroll: Hold peak exploded view (Frame 240) for technical annotations showcase
  else if (scrollFraction <= 0.85) {
    return totalFrames;
  }
  // 85% to 100% scroll: Reassemble (Frame 240 back to 1)
  else {
    const localFraction = (scrollFraction - 0.85) / 0.15;
    return Math.max(1, Math.min(totalFrames, Math.floor((1 - localFraction) * (totalFrames - 1)) + 1));
  }
}

// Fade overlay text descriptions based on current scroll position
function updateTextSections(scrollFraction) {
  const sections = [
    { id: 'hero-section', start: 0.0, activeStart: 0.0, activeEnd: 0.12, end: 0.16 },
    { id: 'engineering-section', start: 0.16, activeStart: 0.20, activeEnd: 0.36, end: 0.40 },
    { id: 'anc-section', start: 0.40, activeStart: 0.44, activeEnd: 0.60, end: 0.64 },
    { id: 'sound-section', start: 0.64, activeStart: 0.68, activeEnd: 0.80, end: 0.84 },
    { id: 'cta-section', start: 0.84, activeStart: 0.88, activeEnd: 1.0, end: 1.0 }
  ];
  
  sections.forEach(sec => {
    const el = document.getElementById(sec.id);
    if (!el) return;
    
    let opacity = 0;
    
    if (scrollFraction >= sec.start && scrollFraction <= sec.end) {
      if (scrollFraction < sec.activeStart) {
        // Fade In
        opacity = (scrollFraction - sec.start) / (sec.activeStart - sec.start);
      } else if (scrollFraction > sec.activeEnd) {
        // Fade Out
        opacity = 1 - (scrollFraction - sec.activeEnd) / (sec.end - sec.activeEnd);
      } else {
        // Solid visible
        opacity = 1;
      }
    }
    
    el.style.opacity = opacity;
    el.style.transform = `translateY(${(1 - opacity) * 30}px)`;
    if (opacity > 0.05) {
      el.classList.add('active');
    } else {
      el.classList.remove('active');
    }
  });
}

// Main Frame Easing & Render Tick
function tick() {
  // Linearly interpolate frame indices (lerp) for ultra-smooth scroll transitions
  const frameDiff = targetFrame - currentFrame;
  if (Math.abs(frameDiff) > 0.01) {
    currentFrame += frameDiff * lerpEase;
    drawImageScaled(images[Math.round(currentFrame) - 1]);
  }
  
  requestAnimationFrame(tick);
}

// Core Scroll Callback
function handleScroll() {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  
  // Total scrollable height of our content container
  const scrollContainer = document.querySelector('.scrolly-container');
  const scrollHeight = scrollContainer.scrollHeight - window.innerHeight;
  
  const scrollFraction = Math.max(0, Math.min(1, scrollTop / scrollHeight));
  
  // Determine target frame index
  targetFrame = calculateTargetFrame(scrollFraction);
  
  // Fade text panels
  updateTextSections(scrollFraction);
  
  // Show/Hide interactive hotspots overlay during peak exploded frame (50% to 85% scroll)
  if (scrollFraction >= 0.48 && scrollFraction <= 0.82) {
    annotationsOverlay.classList.add('visible');
  } else {
    annotationsOverlay.classList.remove('visible');
  }
  
  // Translucent navbar after initial scroll
  if (scrollTop > 50) {
    mainNav.classList.add('scrolled');
  } else {
    mainNav.classList.remove('scrolled');
  }
  
  // Fade scroll mouse prompt
  if (scrollTop > 100) {
    scrollIndicator.classList.add('hidden');
  } else {
    scrollIndicator.classList.remove('hidden');
  }
}

// Initialization Entrypoint
async function init() {
  // Set up sizes
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  
  // Wait for all image frames to download & cache
  await preloadImages();
  
  // Dismiss preloader with a smooth fade
  preloader.classList.add('loaded');
  
  // Run animation ticker
  tick();
  
  // Listen to scroll events
  window.addEventListener('scroll', handleScroll);
  
  // Trigger scroll handler once initially to align everything
  handleScroll();
}

document.addEventListener('DOMContentLoaded', init);
