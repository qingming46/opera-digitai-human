<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const props = defineProps({
  modelUrl: {
    type: String,
    required: true
  }
});

const container = ref(null);
let scene, camera, renderer, controls, animationId, mixer;
let model = null;
const clock = new THREE.Clock();

const init = () => {
  if (!container.value) return;

  // Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf0f0f0);

  // Camera
  const width = container.value.clientWidth;
  const height = container.value.clientHeight;
  camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
  camera.position.set(0, 1.5, 4);

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(window.devicePixelRatio);
  container.value.appendChild(renderer.domElement);

  // Controls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;

  // Lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
  directionalLight.position.set(5, 10, 7.5);
  scene.add(directionalLight);

  // Load Model
  loadModel(props.modelUrl);

  // Resize listener
  window.addEventListener('resize', onWindowResize);

  // Animation Loop
  animate();
};

const loadModel = (url) => {
  if (!url) return;

  // Remove existing model and mixer
  if (model) {
    scene.remove(model);
    model = null;
  }
  if (mixer) {
    mixer.stopAllAction();
    mixer = null;
  }

  const loader = new GLTFLoader();
  
  loader.load(
    url,
    (gltf) => {
      model = gltf.scene;
      
      // Animations
      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        gltf.animations.forEach((clip) => {
          mixer.clipAction(clip).play();
        });
        console.log(`Found ${gltf.animations.length} animations`);
      }
      
      // Auto-center and scale
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      
      // Move model to center
      model.position.x += (model.position.x - center.x);
      model.position.y += (model.position.y - center.y);
      model.position.z += (model.position.z - center.z);
      
      // Scale to fit reasonably
      const maxDim = Math.max(size.x, size.y, size.z);
      const scale = 2 / maxDim; // Fit within 2 units
      model.scale.set(scale, scale, scale);

      scene.add(model);
      
      console.log('Model loaded successfully');
    },
    (xhr) => {
      // console.log((xhr.loaded / xhr.total * 100) + '% loaded');
    },
    (error) => {
      console.error('An error happened loading the model:', error);
    }
  );
};

const onWindowResize = () => {
  if (!container.value || !camera || !renderer) return;
  
  const width = container.value.clientWidth;
  const height = container.value.clientHeight;
  
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
};

const animate = () => {
  animationId = requestAnimationFrame(animate);
  
  const delta = clock.getDelta();
  if (mixer) mixer.update(delta);
  
  if (controls) controls.update();
  if (renderer && scene && camera) renderer.render(scene, camera);
};

// Watch for URL changes
watch(() => props.modelUrl, (newUrl) => {
  if (newUrl && scene) {
    loadModel(newUrl);
  }
});

onMounted(() => {
  init();
});

onBeforeUnmount(() => {
  if (animationId) cancelAnimationFrame(animationId);
  window.removeEventListener('resize', onWindowResize);
  
  if (renderer && container.value) {
    container.value.removeChild(renderer.domElement);
    renderer.dispose();
  }
});
</script>

<template>
  <div ref="container" class="three-viewer"></div>
</template>

<style scoped>
.three-viewer {
  width: 100%;
  height: 100%;
  min-height: 400px;
  background-color: #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
}
</style>
