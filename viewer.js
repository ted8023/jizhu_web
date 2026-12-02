let threeModules;
let modelPromise;

const getThree = () => threeModules ||= Promise.all([
  import('./public/vendor/three/three.module.js'),
  import('./public/vendor/three/examples/jsm/loaders/GLTFLoader.js'),
  import('./public/vendor/three/examples/jsm/controls/OrbitControls.js'),
  import('./public/vendor/three/examples/jsm/environments/RoomEnvironment.js'),
]).then(([THREE, { GLTFLoader }, { OrbitControls }, { RoomEnvironment }]) => ({
  THREE, GLTFLoader, OrbitControls, RoomEnvironment,
}));

const getModel = (onProgress) => modelPromise ||= getThree().then(({ GLTFLoader }) => (
  new GLTFLoader().loadAsync('./public/assets/model_2026-12-01.glb', onProgress)
)).catch((error) => {
  modelPromise = undefined;
  throw error;
});

export function initViewer(root) {
  const canvasHost = root.querySelector('[data-canvas]');
  const stage = root.querySelector('.viewer-stage');
  const loading = root.querySelector('[data-loading]');
  const errorBox = root.querySelector('[data-error]');
  const errorText = root.querySelector('[data-error-text]');
  const progress = root.querySelector('[data-progress]');
  const modeButtons = [...root.querySelectorAll('[data-view-mode]')];
  const range = root.querySelector('[data-compare] input');
  const sceneTools = [...root.querySelectorAll('[data-scene-tool]')];
  const replayButton = root.querySelector('[data-scene-tool="intro"]');
  const fullscreen = root.querySelector('[data-fullscreen]');
  const hint = root.querySelector('[data-viewer-hint]');
  const defaultHint = hint.textContent;
  let sceneState;
  let visible = false;
  let introPlayed = false;
  let inViewport = false;

  const playFirstIntro = () => {
    if (introPlayed || !inViewport || root.dataset.status !== 'ready' || root.dataset.view !== 'model') return;
    introPlayed = true;
    sceneState?.playIntro();
  };

  const setMode = (mode) => {
    if (mode !== 'model') sceneState?.cancelIntro(true);
    root.dataset.view = mode;
    modeButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.viewMode === mode)));
    root.querySelector('[data-compare]').hidden = mode !== 'compare';
    hint.textContent = mode === 'plan' ? '根据模型生成的户型示意' : mode === 'compare' ? '滑动对比户型与模型' : defaultHint;
    for (const button of sceneTools) button.disabled = !sceneState || mode === 'plan';
    sceneState?.refresh();
    if (mode !== 'plan') playFirstIntro();
  };

  const setStatus = (status) => {
    root.dataset.status = status;
    for (const button of sceneTools) button.disabled = status !== 'ready' || root.dataset.view === 'plan';
  };

  const load = async () => {
    if (sceneState || root.dataset.loading === 'true') return sceneState;
    root.dataset.loading = 'true';
    setStatus('loading');
    loading.hidden = false;
    errorBox.hidden = true;
    progress.textContent = '';
    let renderer;
    try {
      const [{ THREE, OrbitControls, RoomEnvironment }, gltf] = await Promise.all([
        getThree(),
        getModel((event) => { if (event.total) progress.textContent = String(Math.round(event.loaded / event.total * 100)) + '%'; }),
      ]);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.7));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.transmissionResolutionScale = 0.6;
      canvasHost.append(renderer.domElement);

      const scene = new THREE.Scene();
      renderer.setClearColor(0xecefe8, 0);
      const pmrem = new THREE.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      scene.environment = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 }).texture;
      room.dispose();
      pmrem.dispose();
      const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 1000);
      const controls = new OrbitControls(camera, renderer.domElement);
      renderer.domElement.style.touchAction = 'pan-y';
      controls.enableDamping = true;
      controls.dampingFactor = 0.075;
      controls.enablePan = false;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.minPolarAngle = 0.025;
      scene.add(new THREE.HemisphereLight(0xfff7e7, 0x586153, 0.85));
      scene.environmentIntensity = 0.75;
      const key = new THREE.DirectionalLight(0xfff0d2, 1.85);
      key.position.set(10, 18, 12);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0xc6dcff, 0.55);
      fill.position.set(-12, 9, -10);
      scene.add(fill);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), new THREE.ShadowMaterial({ color: 0x53615b, opacity: 0.14 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.04;
      floor.receiveShadow = true;
      scene.add(floor);
      const model = gltf.scene;
      let building;
      model.traverse((node) => {
        if (node.userData.kind === 'building') building ??= node;
      });
      building ??= model;
      if (building !== model) {
        for (let node = building; node.parent; node = node.parent) {
          for (const sibling of node.parent.children) if (sibling !== node) sibling.visible = false;
        }
      }
      building.traverse((node) => {
        const { kind, label } = node.userData;
        if (kind === 'ceiling' || /overhead/.test(label?.toLowerCase() || '') || /^(collision-mesh|cutout)/.test(node.name)) node.visible = false;
        if (node.isMesh) {
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          node.castShadow = materials.some((material) => !material.transparent && !material.transmission);
          node.receiveShadow = true;
        }
      });
      scene.add(model);
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3();
      building.traverseVisible((node) => {
        if (!node.isMesh) return;
        node.geometry.computeBoundingBox();
        bounds.union(node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld));
      });
      if (bounds.isEmpty()) throw new Error('Empty model bounds');
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.sub(center);
      model.position.y += size.y / 2;
      model.updateMatrixWorld(true);
      const introWalls = [];
      const introObjects = [];
      const stagingLift = Math.max(0.16, size.y * 0.18);

      // Animate semantic wall groups in place so the viewer keeps the original GLB geometry.
      building.traverseVisible((node) => {
        if (node.userData.kind !== 'wall') return;
        const wallBounds = new THREE.Box3().setFromObject(node);
        if (wallBounds.isEmpty()) return;
        const worldPosition = node.getWorldPosition(new THREE.Vector3());
        const originalPosition = node.position.clone();
        const startPosition = node.parent.worldToLocal(worldPosition.clone().add(new THREE.Vector3(0, -stagingLift, 0)));
        const state = { originalPosition, originalScale: node.scale.clone(), startPosition };
        node.userData.introWall = state;
        introWalls.push({ node, state });
      });

      // GLB object groups provide stable entry points for the staged furniture and openings.
      building.traverseVisible((node) => {
        if (!node.isGroup || !['door', 'window', 'item'].includes(node.userData.kind)) return;
        const worldBounds = new THREE.Box3().setFromObject(node);
        if (worldBounds.isEmpty()) return;
        const originalPosition = node.position.clone();
        const localCenter = node.worldToLocal(worldBounds.getCenter(new THREE.Vector3()));
        const originalScale = node.scale.clone();
        const state = {
          originalPosition,
          originalScale,
          targetY: originalPosition.y,
          startY: originalPosition.y + stagingLift,
          center: localCenter,
          initialRotation: node.quaternion.clone(),
          kind: node.userData.kind,
        };
        node.userData.introEntrance = state;
        introObjects.push({ node, state });
      });

      const extent = Math.max(size.x, size.z);
      Object.assign(key.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, far: extent * 4 });
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.bias = -0.0004;
      renderer.shadowMap.needsUpdate = true;
      const target = new THREE.Vector3(0, size.y * 0.38, 0);
      const direction = new THREE.Vector3(0.45, 0.74, 0.82).normalize();
      const topDirection = new THREE.Vector3(0.015, 1, 0.015).normalize();
      let fit = 24;
      let topView = false;
      const getFitDistance = (view) => {
        const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), view).normalize();
        const up = new THREE.Vector3().crossVectors(view, right).normalize();
        const vertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        let distance = 0;
        for (const x of [-size.x / 2, size.x / 2]) {
          for (const y of [-target.y, size.y - target.y]) {
            for (const z of [-size.z / 2, size.z / 2]) {
              const corner = new THREE.Vector3(x, y, z);
              const horizontalDistance = Math.abs(corner.dot(right)) / (vertical * camera.aspect);
              const verticalDistance = Math.abs(corner.dot(up)) / vertical;
              distance = Math.max(distance, corner.dot(view) + Math.max(horizontalDistance, verticalDistance) * 1.13);
            }
          }
        }
        return distance;
      };
      let heroFit = getFitDistance(direction);
      const setOpeningPose = (open) => {
        actions.forEach((action) => {
          action.stop();
          action.reset();
          action.timeScale = 1;
        });
        doorActions.forEach((action) => {
          action.stop();
          action.reset();
          action.time = open ? action.getClip().duration : 0;
          action.timeScale = 1;
          action.paused = true;
          action.play();
        });
        mixer?.update(0);
      };
      const reset = (top = false) => {
        topView = top;
        const doorPose = doorsOpen;
        intro.active = false;
        model.position.y = size.y / 2;
        introWalls.forEach(({ node, state }) => {
          node.position.copy(state.originalPosition);
          node.scale.copy(state.originalScale);
        });
        introObjects.forEach(({ node, state }) => {
          node.position.copy(state.originalPosition);
          node.scale.copy(state.originalScale);
          node.quaternion.copy(state.initialRotation);
        });
        setOpeningPose(doorPose);
        doorsOpen = doorPose;
        movingDoors = false;
        introShadowElapsed = 0;
        if (planImage) planImage.style.opacity = '0';
        replayButton?.setAttribute('aria-pressed', 'false');
        root.querySelector('[data-scene-tool="doors"]')?.setAttribute('aria-pressed', String(doorsOpen));
        hint.textContent = defaultHint;
        controls.target.copy(target);
        const view = top ? new THREE.Vector3(0, 1, 0.025).normalize() : direction;
        fit = getFitDistance(view);
        heroFit = getFitDistance(direction);
        camera.position.copy(target).addScaledVector(view, fit);
        cameraGoal.position.copy(camera.position);
        cameraGoal.target.copy(target);
        camera.near = Math.max(fit / 100, 0.03);
        camera.far = fit * 30;
        camera.updateProjectionMatrix();
        controls.minDistance = fit * 0.32;
        controls.maxDistance = fit * 3;
        controls.update();
      };
      const resize = () => {
        if (!stage.clientWidth || !stage.clientHeight) return;
        renderer.setSize(stage.clientWidth, stage.clientHeight, false);
        const aspect = stage.clientWidth / stage.clientHeight;
        if (Math.abs(camera.aspect - aspect) > 0.01) {
          camera.aspect = aspect;
          reset(topView);
        }
        schedule();
      };

      const mixer = gltf.animations?.length ? new THREE.AnimationMixer(model) : null;
      const actions = mixer ? gltf.animations.map((clip) => mixer.clipAction(clip)) : [];
      actions.forEach((action) => { action.clampWhenFinished = true; action.setLoop(THREE.LoopOnce, 1); });
      const doorActions = actions.filter((action) => /door|window/i.test(action.getClip().name));
      const introDuration = 5;
      const intro = { start: 0, active: false };
      const cameraGoal = { position: new THREE.Vector3(), target: target.clone() };
      const cameraStart = { position: new THREE.Vector3(), target: target.clone() };
      const planImage = root.querySelector('.intro-plan');
      let planLines = [];
      let introShadowElapsed = 0;
      let frame = 0;
      let lastTime;
      let doorsOpen = false;
      let movingDoors = false;
      const preparePlanLines = async () => {
        try {
          const response = await fetch('./public/assets/case-plan.svg');
          if (!response.ok) return;
          const parsed = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
          const svg = document.importNode(parsed.documentElement, true);
          svg.setAttribute('aria-hidden', 'true');
          planImage?.replaceChildren(svg);
          svg.querySelectorAll('polygon, path, line, polyline').forEach((line) => {
            const length = line.getTotalLength();
            line.style.fill = 'none';
            line.style.stroke = '#526b5a';
            line.style.strokeWidth = '2.5';
            line.style.strokeLinejoin = 'round';
            line.style.strokeDasharray = String(length);
            line.style.strokeDashoffset = String(length);
            planLines.push({ line, length });
          });
          svg.querySelectorAll('text').forEach((label) => { label.style.opacity = '0'; });
        } catch {
          planLines = [];
          if (planImage) {
            const fallback = document.createElement('img');
            fallback.src = './public/assets/case-plan.svg';
            fallback.alt = '';
            fallback.setAttribute('aria-hidden', 'true');
            planImage.replaceChildren(fallback);
          }
        }
      };
      const canRender = () => !document.hidden && root.dataset.view !== 'plan' &&
        (visible || document.fullscreenElement === root || root.classList.contains('is-expanded'));
      const schedule = () => {
        if (!frame && canRender()) {
          lastTime ??= performance.now();
          frame = requestAnimationFrame(render);
        }
      };
      const render = (time) => {
        if (!canRender()) {
          frame = 0;
          lastTime = undefined;
          return;
        }
        const delta = Math.max(0, Math.min(0.1, (time - lastTime) / 1000));
        lastTime = time;
        if (intro.active) {
          const progress = Math.min(1, Math.max(0, (time - intro.start) / introDuration));
          const smooth = (value) => value * value * (3 - 2 * value);
          const planPhase = Math.min(1, progress / 0.18);
          const sortedWalls = [...introWalls].sort((a, b) => a.node.name.localeCompare(b.node.name));
          sortedWalls.forEach(({ node, state }, index) => {
            const stagger = sortedWalls.length > 1 ? index / (sortedWalls.length - 1) * 0.10 : 0;
            const local = Math.min(1, Math.max(0, (progress - 0.26 - stagger) / 0.16));
            const rise = smooth(local);
            node.position.copy(state.startPosition).lerp(state.originalPosition, rise);
            node.scale.copy(state.originalScale);
          });
          model.position.y = size.y / 2;
          if (planImage) {
            planImage.style.setProperty('--intro-plan-progress', String(planPhase));
            planImage.style.opacity = String(1 - smooth(Math.min(1, Math.max(0, (progress - 0.20) / 0.06))));
          }
          planLines.forEach(({ line, length }) => {
            line.style.strokeDashoffset = String(length * (1 - planPhase));
          });

          const openings = introObjects.filter(({ state }) => state.kind === 'door' || state.kind === 'window')
            .sort((a, b) => a.node.name.localeCompare(b.node.name));
          openings.forEach(({ node, state }, index) => {
            const stagger = openings.length > 1 ? index / (openings.length - 1) * 0.06 : 0;
            const entrance = smooth(Math.min(1, Math.max(0, (progress - 0.53 - stagger) / 0.10)));
            const scale = Math.max(0.001, entrance);
            node.scale.copy(state.originalScale).multiplyScalar(scale);
            const offset = state.center.clone().multiply(state.originalScale).multiplyScalar(1 - scale).applyQuaternion(state.initialRotation);
            node.position.copy(state.originalPosition).add(offset);
          });

          const furniture = introObjects.filter(({ state }) => state.kind === 'item')
            .sort((a, b) => a.node.name.localeCompare(b.node.name));
          furniture.forEach(({ node, state }, index) => {
            const stagger = furniture.length > 1 ? index / (furniture.length - 1) * 0.08 : 0;
            const entrance = smooth(Math.min(1, Math.max(0, (progress - 0.70 - stagger) / 0.16)));
            node.position.copy(state.originalPosition);
            node.position.y = state.startY + (state.targetY - state.startY) * entrance;
            const settle = 1 + Math.sin(entrance * Math.PI) * 0.055;
            node.scale.copy(state.originalScale).multiplyScalar(Math.max(0.001, entrance * settle));
          });

          const cameraPhase = smooth(Math.min(1, Math.max(0, progress / 0.88)));
          camera.position.lerpVectors(cameraStart.position, cameraGoal.position, cameraPhase);
          controls.target.lerpVectors(cameraStart.target, cameraGoal.target, cameraPhase);
          introShadowElapsed += delta;
          if (introShadowElapsed > 0.14) {
            renderer.shadowMap.needsUpdate = true;
            introShadowElapsed = 0;
          }

          if (progress > 0.66 && !intro.doorsStarted) {
            doorActions.forEach((action) => {
              action.paused = false;
              action.timeScale = 1;
              action.play();
            });
            intro.doorsStarted = true;
            movingDoors = doorActions.length > 0;
            doorsOpen = true;
          }
          if (progress >= 1) {
            intro.active = false;
            model.position.y = size.y / 2;
            introWalls.forEach(({ node, state }) => {
              node.position.copy(state.originalPosition);
              node.scale.copy(state.originalScale);
            });
            introObjects.forEach(({ node, state }) => {
              node.position.copy(state.originalPosition);
              node.scale.copy(state.originalScale);
              node.quaternion.copy(state.initialRotation);
            });
            controls.target.copy(target);
            camera.position.copy(cameraGoal.position);
            hint.textContent = defaultHint;
            if (planImage) planImage.style.opacity = '0';
            replayButton?.setAttribute('aria-pressed', 'false');
            root.querySelector('[data-scene-tool="doors"]')?.setAttribute('aria-pressed', 'true');
            renderer.shadowMap.needsUpdate = true;
            introShadowElapsed = 0;
          }
        }
        if (movingDoors) {
          mixer.update(delta);
          movingDoors = actions.some((action) => action.isRunning());
          renderer.shadowMap.needsUpdate = true;
        }
        const changed = controls.update(delta);
        renderer.render(scene, camera);
        frame = 0;
        if (changed || controls.autoRotate || movingDoors || intro.active) schedule();
        else lastTime = undefined;
      };
      controls.autoRotateSpeed = 0.75;
      controls.addEventListener('start', () => sceneState?.cancelIntro(false));
      controls.addEventListener('change', schedule);
      document.addEventListener('visibilitychange', schedule);
      new ResizeObserver(resize).observe(stage);
      reset();
      resize();
      await preparePlanLines();
      const playIntro = () => {
        if (root.dataset.view === 'plan') setMode('model');
        controls.autoRotate = false;
        intro.active = false;
        intro.doorsStarted = false;
        movingDoors = false;
        actions.forEach((action) => {
          action.stop();
          action.reset();
          action.timeScale = 1;
        });
        doorActions.forEach((action) => {
          action.time = 0;
          action.paused = true;
          action.play();
        });
        mixer?.update(0);
        doorsOpen = false;
        introWalls.forEach(({ node, state }) => {
          node.position.copy(state.startPosition);
          node.scale.copy(state.originalScale);
          node.scale.y *= 0.001;
        });
        introObjects.forEach(({ node, state }) => {
          node.position.copy(state.originalPosition);
          node.position.y = state.startY;
          node.scale.copy(state.originalScale).multiplyScalar(0.001);
          node.quaternion.copy(state.initialRotation);
        });
        topView = false;
        root.querySelector('[data-scene-tool="top"]')?.setAttribute('aria-pressed', 'false');
        root.querySelector('[data-scene-tool="rotate"]')?.setAttribute('aria-pressed', 'false');
        cameraGoal.position.copy(target).addScaledVector(direction, heroFit);
        cameraGoal.target.copy(target);
        const startFit = Math.max(heroFit, getFitDistance(topDirection)) * 1.1;
        cameraStart.position.copy(target).addScaledVector(topDirection, startFit);
        cameraStart.target.copy(target);
        controls.minDistance = heroFit * 0.32;
        controls.maxDistance = heroFit * 3;
        camera.position.copy(cameraStart.position);
        controls.target.copy(cameraStart.target);
        if (planImage) {
          planImage.style.setProperty('--intro-plan-progress', '0');
          planImage.style.opacity = '1';
        }
        planLines.forEach(({ line, length }) => { line.style.strokeDashoffset = String(length); });
        introShadowElapsed = 0;
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || introDuration === 0) {
          introWalls.forEach(({ node, state }) => {
            node.position.copy(state.originalPosition);
            node.scale.copy(state.originalScale);
          });
          introObjects.forEach(({ node, state }) => {
            node.position.copy(state.originalPosition);
            node.scale.copy(state.originalScale);
          });
          doorActions.forEach((action) => {
            action.stop();
            action.reset();
            action.time = action.getClip().duration;
            action.timeScale = 1;
            action.paused = true;
            action.play();
          });
          mixer?.update(0);
          doorsOpen = true;
          movingDoors = false;
          controls.target.copy(cameraGoal.target);
          camera.position.copy(cameraGoal.position);
          if (planImage) planImage.style.opacity = '0';
          replayButton?.setAttribute('aria-pressed', 'false');
          root.querySelector('[data-scene-tool="doors"]')?.setAttribute('aria-pressed', 'true');
          renderer.shadowMap.needsUpdate = true;
          hint.textContent = defaultHint;
          schedule();
          return;
        }
        intro.start = performance.now();
        intro.active = true;
        replayButton?.setAttribute('aria-pressed', 'true');
        hint.textContent = '户型线稿 → 墙体搭建 → 门窗与家具入场';
        schedule();
      };
      sceneState = {
        reset: (top) => {
          const interruptedIntro = intro.active;
          controls.autoRotate = false;
          reset(top);
          if (interruptedIntro) {
            cameraStart.position.copy(camera.position);
            cameraStart.target.copy(controls.target);
            cameraGoal.position.copy(camera.position);
            cameraGoal.target.copy(controls.target);
          }
          schedule();
        },
        refresh: schedule,
        playIntro,
        cancelIntro: (resetCamera = false) => {
          if (!intro.active) return;
          intro.active = false;
          intro.doorsStarted = false;
          movingDoors = false;
          introWalls.forEach(({ node, state }) => {
            node.position.copy(state.originalPosition);
            node.scale.copy(state.originalScale);
          });
          introObjects.forEach(({ node, state }) => {
            node.position.copy(state.originalPosition);
            node.scale.copy(state.originalScale);
            node.quaternion.copy(state.initialRotation);
          });
          setOpeningPose(doorsOpen);
          if (resetCamera) {
            topView = false;
            root.querySelector('[data-scene-tool="top"]')?.setAttribute('aria-pressed', 'false');
            camera.position.copy(cameraGoal.position);
            controls.target.copy(cameraGoal.target);
          }
          if (planImage) planImage.style.opacity = '0';
          replayButton?.setAttribute('aria-pressed', 'false');
          root.querySelector('[data-scene-tool="doors"]')?.setAttribute('aria-pressed', 'true');
          hint.textContent = defaultHint;
          renderer.shadowMap.needsUpdate = true;
          schedule();
        },
        toggleRotate: () => {
          sceneState.cancelIntro(false);
          controls.autoRotate = !controls.autoRotate;
          schedule();
          return controls.autoRotate;
        },
        toggleLight: () => {
          const enabled = key.intensity < 1;
          key.intensity = enabled ? 1.85 : 0.40;
          fill.intensity = enabled ? 0.55 : 0.14;
          schedule();
          return enabled;
        },
        playDoors: () => {
          if (!actions.length) return null;
          sceneState.cancelIntro(false);
          doorsOpen = !doorsOpen;
          for (const action of actions) {
            const clipDuration = action.getClip().duration;
            const time = action.isRunning() ? action.time : doorsOpen ? 0 : clipDuration;
            action.reset();
            action.time = time;
            action.timeScale = doorsOpen ? 1 : -1;
            action.play();
          }
          movingDoors = true;
          schedule();
          return doorsOpen;
        },
        resize,
      };
      root.dataset.loading = 'false';
      loading.hidden = true;
      setStatus('ready');
      const planWasActive = root.dataset.view === 'plan';
      if (planWasActive) sceneState?.cancelIntro(false);
      else sceneState?.refresh();
      playFirstIntro();
      return sceneState;
    } catch (loadError) {
      renderer?.dispose();
      renderer?.domElement.remove();
      root.dataset.loading = 'false';
      loading.hidden = true;
      errorBox.hidden = false;
      errorText.textContent = '暂时无法加载 3D 模型，请重试。';
      setStatus('error');
      console.error(loadError);
      return null;
    }
  };

  const runTool = async (type, button) => {
    const state = await load();
    if (!state) return;
    if (type === 'reset' || type === 'top') {
      const active = type === 'top' && button.getAttribute('aria-pressed') !== 'true';
      root.querySelector('[data-scene-tool="top"]').setAttribute('aria-pressed', String(active));
      root.querySelector('[data-scene-tool="rotate"]').setAttribute('aria-pressed', 'false');
      state.reset(active);
    }
    if (type === 'intro') {
      root.querySelector('[data-scene-tool="doors"]')?.setAttribute('aria-pressed', 'false');
      state.playIntro();
      return;
    }
    if (type === 'rotate') button.setAttribute('aria-pressed', String(state.toggleRotate()));
    if (type === 'light') {
      const active = state.toggleLight();
      button.setAttribute('aria-pressed', String(active));
    }
    if (type === 'doors') {
      const played = state.playDoors();
      if (played !== null) button.setAttribute('aria-pressed', String(played));
    }
  };

  modeButtons.forEach((button) => button.addEventListener('click', () => setMode(button.dataset.viewMode)));
  root.querySelectorAll('[data-scene-tool]').forEach((button) => button.addEventListener('click', () => runTool(button.dataset.sceneTool, button)));
  root.querySelector('[data-retry]').addEventListener('click', () => load());
  const updateFullscreen = (expanded) => {
    fullscreen.setAttribute('aria-pressed', String(expanded));
    fullscreen.title = expanded ? '退出全屏看房' : '全屏看房';
    fullscreen.setAttribute('aria-label', fullscreen.title);
    sceneState?.resize();
  };
  fullscreen.addEventListener('click', async () => {
    if (document.fullscreenElement === root) {
      await document.exitFullscreen();
      return;
    }
    if (!root.classList.contains('is-expanded') && root.requestFullscreen) {
      try { await root.requestFullscreen(); return; } catch { /* use the in-page view */ }
    }
    updateFullscreen(root.classList.toggle('is-expanded'));
  });
  document.addEventListener('fullscreenchange', () => updateFullscreen(document.fullscreenElement === root));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.classList.contains('is-expanded')) {
      root.classList.remove('is-expanded');
      updateFullscreen(false);
    }
  });
  range.addEventListener('input', () => root.style.setProperty('--split', String(range.value) + '%'));
  document.querySelector('[data-open-model]')?.addEventListener('click', async (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setMode('model');
    root.scrollIntoView({ block: 'center' });
    modeButtons[0].focus({ preventScroll: true });
    await load();
  });

  const viewportObserver = new IntersectionObserver((entries) => {
    inViewport = entries[0].isIntersecting;
    visible = inViewport;
    if (visible) {
      sceneState?.refresh();
      playFirstIntro();
    }
  });
  viewportObserver.observe(stage);

  const preloadObserver = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting && root.dataset.status === 'idle') load();
  }, { rootMargin: '180px' });
  preloadObserver.observe(stage);
}
