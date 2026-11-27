import "./style.css";
import * as THREE from "three";
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { vertexShader, fragmentShader } from "./shaders.js";

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  blurRadius: 56,
  blurZone: 0.34,
  aberration: 24,
  clampEdges: 0.0,
};

const lenis = new Lenis({
  lerp: 0.1,
  smoothWheel: true,
});

lenis.on("scroll", ScrollTrigger.update);

const scene = new THREE.Scene();

const camera = new THREE.OrthographicCamera(
  -window.innerWidth / 2,
  window.innerWidth / 2,
  window.innerHeight / 2,
  -window.innerHeight / 2,
  0.1,
  1000
);
camera.position.z = 10;

const renderer = new THREE.WebGLRenderer({
  alpha: true,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const textureLoader = new THREE.TextureLoader();
const sharedGeometry = new THREE.PlaneGeometry(1, 1);

const imageContainers = Array.from(document.querySelectorAll(".image"));
const planes = [];

imageContainers.forEach((container) => {
  const img = container.querySelector("img");
  if (!img) return;

  img.style.opacity = "0";

  const texture = textureLoader.load(img.getAttribute("src"), (tex) => {
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    material.uniforms.uTextureSize.value.set(
      tex.image.naturalWidth || tex.image.width,
      tex.image.naturalHeight || tex.image.height
    );
  });

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTexture: { value: texture },
      uTextureSize: { value: new THREE.Vector2(1, 1) },
      uCoverScale: { value: new THREE.Vector2(1, 1) },
      uImageSize: { value: new THREE.Vector2(1, 1) },
      uBlurRadius: { value: CONFIG.blurRadius },
      uBlurZone: { value: CONFIG.blurZone },
      uAberration: { value: CONFIG.aberration },
      uClampEdges: { value: CONFIG.clampEdges },
    },
  });

  const mesh = new THREE.Mesh(sharedGeometry, material);
  scene.add(mesh);
  planes.push({ container, mesh, material });

  gsap
    .timeline({
      scrollTrigger: {
        trigger: container,
        start: "top bottom",
        end: "bottom top",
        scrub: true,
        invalidateOnRefresh: true,
      },
    })
    .fromTo(
      container,
      { height: () => container.offsetWidth * 0.5 },
      { height: () => container.offsetWidth, ease: "power1.inOut" }
    )
    .to(container, {
      height: () => container.offsetWidth * 0.5,
      ease: "power1.inOut",
    });
});

function updatePlanes() {
  const halfWidth = window.innerWidth / 2;
  const halfHeight = window.innerHeight / 2;
  const padding = CONFIG.blurRadius * (1.0 - CONFIG.clampEdges);

  for (const { container, mesh, material } of planes) {
    const rect = container.getBoundingClientRect();

    if (
      rect.bottom + padding < 0 ||
      rect.top - padding > window.innerHeight ||
      rect.width === 0 ||
      rect.height === 0
    ) {
      mesh.visible = false;
      continue;
    }

    mesh.visible = true;

    const x = rect.left + rect.width / 2 - halfWidth;
    const y = -(rect.top + rect.height / 2 - halfHeight);
    mesh.position.set(x, y, 0);
    mesh.scale.set(rect.width + padding * 2, rect.height + padding * 2, 1);

    material.uniforms.uImageSize.value.set(rect.width, rect.height);

    const texSize = material.uniforms.uTextureSize.value;
    if (texSize.x > 1 && texSize.y > 1) {
      const texAspect = texSize.x / texSize.y;
      const planeAspect = rect.width / rect.height;
      material.uniforms.uCoverScale.value.set(
        texAspect > planeAspect ? planeAspect / texAspect : 1,
        texAspect > planeAspect ? 1 : texAspect / planeAspect
      );
    }
  }
}

function onResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;

  camera.left = -width / 2;
  camera.right = width / 2;
  camera.top = height / 2;
  camera.bottom = -height / 2;
  camera.updateProjectionMatrix();

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  ScrollTrigger.refresh();
}

window.addEventListener("resize", onResize);

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
  updatePlanes();
  renderer.render(scene, camera);
});

gsap.ticker.lagSmoothing(0);
