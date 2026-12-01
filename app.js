const MODEL_URL = './public/assets/model_2026-11-26.glb';
const viewers = [...document.querySelectorAll('[data-viewer], [data-viewer-mini]')];
let threeModulesPromise;
let modelPromise;
const getThreeModules = () => threeModulesPromise ||= Promise.all([
  import('./public/vendor/three/three.module.js'),
  import('./public/vendor/three/examples/jsm/loaders/GLTFLoader.js'),
  import('./public/vendor/three/examples/jsm/controls/OrbitControls.js'),
  import('./public/vendor/three/examples/jsm/environments/RoomEnvironment.js')
]).then(([THREE, { GLTFLoader }, { OrbitControls }, { RoomEnvironment }]) => ({ THREE, GLTFLoader, OrbitControls, RoomEnvironment }));
const getModel = async (onProgress) => {
  if (!modelPromise) {
    modelPromise = getThreeModules().then(({ GLTFLoader }) => new GLTFLoader().loadAsync(MODEL_URL, onProgress));
  }
  return modelPromise.catch((error) => { modelPromise = undefined; throw error; });
};
const cloneModel = (source, THREE) => {
  const clone = source.clone(true);
  clone.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      node.material = Array.isArray(node.material) ? node.material.map((material) => material.clone()) : node.material.clone();
    }
  });
  return clone;
};
const loadModel = async (viewerRoot) => {
  if (viewerRoot.dataset.ready || viewerRoot.dataset.loading === 'true') return;
  viewerRoot.dataset.loading = 'true';
  const canvasHost = viewerRoot.querySelector('[data-canvas]');
  const poster = viewerRoot.querySelector('[data-poster], .mini-poster');
  const loading = viewerRoot.querySelector('[data-loading], .viewer-loading');
  const error = viewerRoot.querySelector('[data-error], .viewer-error');
  try {
    const [{ THREE, OrbitControls, RoomEnvironment }, gltf] = await Promise.all([getThreeModules(), getModel((event) => {
      if (!event.total) return;
      const pct = `${Math.round(event.loaded / event.total * 100)}%`;
      const progressText = viewerRoot.querySelector('[data-progress], .load-pct');
      const progressBar = viewerRoot.querySelector('[data-progress-bar], .bar i');
      if (progressText) progressText.textContent = pct;
      if (progressBar) progressBar.style.width = pct;
    })]);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    canvasHost.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdfe3e4);
    scene.fog = new THREE.Fog(0xdfe3e4, 18, 48);
    const environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 1000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI * 0.49;
    scene.add(new THREE.HemisphereLight(0xfff8ea, 0x3c4650, 1.65));
    const ambient = new THREE.AmbientLight(0xffffff, 0.48);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0xfff5dd, 2.1);
    key.position.set(10, 18, 12);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xbcd5ff, 0.72);
    fill.position.set(-12, 8, -10);
    scene.add(fill);
    const lightRig = { key, fill, ambient };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), new THREE.ShadowMaterial({ color: 0x4d5960, opacity: 0.14 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.03;
    floor.receiveShadow = true;
    scene.add(floor);
    const grid = new THREE.GridHelper(36, 36, 0x91a0a2, 0xc4cccb);
    grid.position.y = -0.01;
    grid.material.opacity = 0.18;
    grid.material.transparent = true;
    grid.visible = viewerRoot.dataset.viewMode === 'plan';
    scene.add(grid);
    let model = gltf.scene;
    let building;
    model.traverse((node) => { if (!building && /^building/i.test(node.name || '')) building = node; });
    if (building) model = building;
    else model.traverse((node) => { if (/^site$/i.test(node.name)) node.visible = false; });
    model = cloneModel(model, THREE);
    model.traverse((node) => {
      const metadata = JSON.stringify(node.userData || {});
      if (/overhead|non-occupiable|overhead slab/i.test(`${node.name} ${metadata}`)) node.visible = false;
    });
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    key.shadow.camera.left = -Math.max(size.x, size.z);
    key.shadow.camera.right = Math.max(size.x, size.z);
    key.shadow.camera.top = Math.max(size.x, size.z);
    key.shadow.camera.bottom = -Math.max(size.x, size.z);
    key.shadow.camera.far = Math.max(size.x, size.z) * 4;
    key.shadow.camera.updateProjectionMatrix();
    model.position.sub(center);
    model.position.y += size.y / 2;
    scene.add(model);
    const mixer = gltf.animations?.length ? new THREE.AnimationMixer(model) : null;
    const actions = mixer ? gltf.animations.map((clip) => mixer.clipAction(clip)) : [];
    actions.forEach((action) => { action.clampWhenFinished = true; action.setLoop(THREE.LoopOnce, 1); });
    const maxDim = Math.max(size.x, size.y, size.z) || 10;
    const fit = (maxDim / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.45;
    const target = new THREE.Vector3(0, size.y * 0.22, 0);
    const reset = () => {
      controls.target.copy(target);
      camera.position.set(fit * 0.76, target.y + fit * 0.64, fit * 0.76);
      camera.near = Math.max(fit / 100, 0.03);
      camera.far = fit * 30;
      camera.updateProjectionMatrix();
      controls.minDistance = fit * 0.32;
      controls.maxDistance = fit * 3;
      controls.update();
    };
    reset();
    const resize = () => { const w = canvasHost.clientWidth; const h = canvasHost.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    resize();
    window.addEventListener('resize', resize, { passive: true });
    let playing = false;
    let lastTime = performance.now();
    const animate = (time = performance.now()) => { const delta = Math.min(0.05, (time - lastTime) / 1000); lastTime = time; if (!document.hidden) { if (playing) { controls.autoRotate = true; controls.autoRotateSpeed = 1.35; } else controls.autoRotate = false; controls.update(); if (mixer) mixer.update(delta); renderer.render(scene, camera); } requestAnimationFrame(animate); };
    animate();
    viewerRoot._resetView = () => { playing = false; reset(); };
    viewerRoot._setViewMode = (mode) => { grid.visible = mode === 'plan'; };
    viewerRoot._toggleAutoplay = () => { playing = !playing; return playing; };
    viewerRoot._toggleDoors = () => { if (!actions.length) return false; actions.forEach((action) => { action.reset(); action.play(); }); return true; };
    viewerRoot._toggleLighting = () => { const on = key.intensity > 0.1; key.intensity = on ? 0.22 : 2.1; fill.intensity = on ? 0.08 : 0.72; lightRig.ambient.intensity = on ? 0.08 : 0.48; return !on; };
    viewerRoot.dataset.ready = 'true';
    viewerRoot.dataset.loading = 'false';
    if (poster) poster.hidden = true;
    if (loading) loading.hidden = true;
  } catch (err) {
    console.error('3D model failed to load', err);
    viewerRoot.dataset.loading = 'false';
    if (loading) loading.hidden = true;
    if (error) error.hidden = false;
  }
};

const observer = new IntersectionObserver((entries) => entries.forEach((entry) => { entry.target._visible = entry.isIntersecting; if (entry.isIntersecting && !entry.target.dataset.ready) loadModel(entry.target); }), { rootMargin: '240px' });
viewers.forEach((viewer) => observer.observe(viewer));
const mainViewer = document.querySelector('.viewer[data-viewer]');
const ensureViewerReady = async (viewer) => { if (!viewer) return false; loadModel(viewer); while (viewer.dataset.loading === 'true') await new Promise((resolve) => window.setTimeout(resolve, 60)); return viewer.dataset.ready === 'true'; };
const announceViewer = (message) => { const hint = mainViewer?.querySelector('.viewer-hint'); if (!hint) return; const original = hint.textContent; hint.textContent = message; hint.classList.add('is-notice'); window.clearTimeout(announceViewer.timer); announceViewer.timer = window.setTimeout(() => { hint.textContent = original; hint.classList.remove('is-notice'); }, 1800); };
document.querySelectorAll('[data-reset]').forEach((button) => button.addEventListener('click', () => { const viewer = button.closest('[data-viewer]'); viewer?._resetView?.(); const autoplay = document.querySelector('[data-autoplay]'); if (autoplay) { autoplay.setAttribute('aria-pressed', 'false'); autoplay.classList.remove('is-active'); autoplay.querySelector('span').textContent = '自动演示'; } announceViewer('视角已复位'); }));
document.querySelector('[data-fullscreen]')?.addEventListener('click', async () => { const viewer = document.querySelector('[data-viewer]'); if (!document.fullscreenElement) await viewer.requestFullscreen?.(); else await document.exitFullscreen?.(); });
document.querySelector('[data-autoplay]')?.addEventListener('click', async (event) => { const button = event.currentTarget; if (!await ensureViewerReady(mainViewer)) return; const active = mainViewer?._toggleAutoplay?.(); button.setAttribute('aria-pressed', String(active)); button.classList.toggle('is-active', active); button.querySelector('span').textContent = active ? '停止演示' : '自动演示'; announceViewer(active ? '自动演示已开启' : '自动演示已停止'); });
document.querySelector('[data-doors]')?.addEventListener('click', async (event) => { const button = event.currentTarget; if (!await ensureViewerReady(mainViewer)) return; const played = mainViewer?._toggleDoors?.(); button.classList.toggle('is-active', played); announceViewer(played ? '门窗互动动画已播放' : '当前模型暂无门窗动画'); });
document.querySelector('[data-light]')?.addEventListener('click', async (event) => { const button = event.currentTarget; if (!await ensureViewerReady(mainViewer)) return; const active = mainViewer?._toggleLighting?.(); button.setAttribute('aria-pressed', String(active)); button.classList.toggle('is-active', active); button.querySelector('span').textContent = active ? '展示灯光' : '自然采光'; announceViewer(active ? '展示灯光已开启' : '已切换为自然采光'); });
document.querySelectorAll('[data-view-mode]').forEach((button) => button.addEventListener('click', () => {
  const mode = button.dataset.viewMode;
  document.querySelectorAll('[data-view-mode]').forEach((item) => { const selected = item === button; item.classList.toggle('is-active', selected); item.setAttribute('aria-pressed', String(selected)); });
  mainViewer.dataset.viewMode = mode;
  mainViewer._setViewMode?.(mode);
  if (mode === 'plan') announceViewer('正在查看户型图');
  if (mode === 'compare') announceViewer('输入图纸与 3D 输出对比');
}));
if (mainViewer) {
  mainViewer.addEventListener('pointermove', (event) => { const rect = mainViewer.getBoundingClientRect(); mainViewer.style.setProperty('--pointer-x', `${((event.clientX - rect.left) / rect.width) * 100}%`); mainViewer.style.setProperty('--pointer-y', `${((event.clientY - rect.top) / rect.height) * 100}%`); });
  mainViewer.addEventListener('pointerleave', () => { mainViewer.style.removeProperty('--pointer-x'); mainViewer.style.removeProperty('--pointer-y'); });
}
const divider = document.querySelector('[data-compare-divider]');
let draggingDivider = false;
const updateDivider = (clientX) => { const rect = mainViewer.getBoundingClientRect(); const percent = Math.max(26, Math.min(74, ((clientX - rect.left) / rect.width) * 100)); mainViewer.style.setProperty('--compare-split', `${percent}%`); };
divider?.addEventListener('pointerdown', (event) => { draggingDivider = true; divider.setPointerCapture(event.pointerId); updateDivider(event.clientX); });
divider?.addEventListener('pointermove', (event) => { if (draggingDivider) updateDivider(event.clientX); });
['pointerup', 'pointercancel'].forEach((eventName) => divider?.addEventListener(eventName, () => { draggingDivider = false; }));
divider?.addEventListener('keydown', (event) => { if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return; const current = Number.parseFloat(getComputedStyle(mainViewer).getPropertyValue('--compare-split')) || 48; updateDivider(mainViewer.getBoundingClientRect().left + mainViewer.getBoundingClientRect().width * (current + (event.key === 'ArrowRight' ? 4 : -4)) / 100); event.preventDefault(); });

const revealTargets = document.querySelectorAll('.section-heading, .case-card, .plan, .order-form, .faq, .steps article');
const revealObserver = new IntersectionObserver((entries) => entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); revealObserver.unobserve(entry.target); } }), { threshold: 0.12 });
revealTargets.forEach((target) => { target.classList.add('reveal'); revealObserver.observe(target); });
const navSections = ['case', 'pricing', 'order', 'process'].map((id) => document.getElementById(id));
const navObserver = new IntersectionObserver((entries) => entries.forEach((entry) => { if (entry.isIntersecting) document.querySelectorAll('.nav-links a').forEach((link) => link.classList.toggle('is-current', link.getAttribute('href') === `#${entry.target.id}`)); }), { rootMargin: '-32% 0px -56% 0px' });
navSections.forEach((section) => navObserver.observe(section));
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('.hero-stats em').forEach((element) => { const end = Number(element.textContent.replace(/,/g, '')); const start = performance.now(); const tick = (now) => { const progress = Math.min(1, (now - start) / 950); element.textContent = Math.round(end * (1 - Math.pow(1 - progress, 3))).toLocaleString('en-US'); if (progress < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
}

const quantityOutput = document.querySelector('[data-quantity]');
let quantity = 1;
const prices = { 基础档: 3000, 标准档: 5000, 高级档: 8000 };
const updateQuantity = () => { quantityOutput.textContent = quantity; document.querySelectorAll('[data-plan]').forEach((plan) => { const name = plan.dataset.plan; let total = plan.querySelector('[data-total]'); if (!total) { total = document.createElement('div'); total.dataset.total = 'true'; total.className = 'plan-total'; plan.querySelector('.cycle').before(total); } total.textContent = `× ${quantity} 套 = ¥${(prices[name] * quantity).toLocaleString('en-US')}`; }); };
document.querySelector('[data-quantity-minus]').addEventListener('click', () => { quantity = Math.max(1, quantity - 1); updateQuantity(); });
document.querySelector('[data-quantity-plus]').addEventListener('click', () => { quantity = Math.min(50, quantity + 1); updateQuantity(); });
updateQuantity();

document.querySelectorAll('.plan-button').forEach((button) => button.addEventListener('click', () => { const radio = document.querySelector(`input[name="package"][value="${button.dataset.package}"]`); if (radio) radio.checked = true; const note = document.querySelector('#customer-note'); if (quantity > 1 && !note.value) note.value = `户型数量：${quantity} 套`; document.querySelector('#order').scrollIntoView({ behavior: 'smooth' }); }));
const form = document.querySelector('[data-order-form]');
const upload = document.querySelector('[data-upload]');
const fileInput = document.querySelector('#plan-file');
const fileName = document.querySelector('[data-file-name]');
const showFile = () => { fileName.textContent = fileInput.files?.[0] ? `已选择：${fileInput.files[0].name}` : ''; };
fileInput.addEventListener('change', showFile);
['dragenter', 'dragover'].forEach((eventName) => upload.addEventListener(eventName, (event) => { event.preventDefault(); upload.classList.add('drag'); }));
['dragleave', 'drop'].forEach((eventName) => upload.addEventListener(eventName, (event) => { event.preventDefault(); upload.classList.remove('drag'); if (eventName === 'drop' && event.dataTransfer.files.length) { fileInput.files = event.dataTransfer.files; showFile(); } }));
const success = document.querySelector('[data-success]');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = document.querySelector('#customer-name');
  const contact = document.querySelector('#customer-contact');
  document.querySelectorAll('.field-error').forEach((element) => { element.textContent = ''; });
  if (!name.value.trim()) { document.querySelector('[data-name-error]').textContent = '请填写称呼，方便我们联系你'; name.focus(); return; }
  if (!contact.value.trim()) { document.querySelector('[data-contact-error]').textContent = '请留下手机号或微信号'; contact.focus(); return; }
  const selected = form.querySelector('input[name="package"]:checked')?.value || '标准档';
  const summary = [['套餐', `${selected}（${quantity} 户型）`], ['称呼', name.value.trim()], ['联系方式', contact.value.trim()], ['户型图', fileInput.files?.[0]?.name || '未上传（可微信补发）'], ['楼盘 / 备注', document.querySelector('#customer-note').value.trim() || '—']];
  const submit = form.querySelector('.submit');
  submit.disabled = true;
  submit.textContent = '正在提交…';
  try {
    const body = new FormData(form);
    body.set('units', String(quantity));
    const response = await fetch('/api/leads', { method: 'POST', body });
    if (!response.ok) throw new Error('submit failed');
    document.querySelector('[data-summary]').innerHTML = summary.map(([key, value]) => `<div><dt>${key}</dt><dd>${value.replace(/[<>]/g, '')}</dd></div>`).join('');
    form.hidden = true;
    success.hidden = false;
    success.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (error) {
    const note = form.querySelector('.form-note');
    note.textContent = '提交暂时失败，请稍后重试或直接通过微信补发户型图。';
    note.style.color = '#ad280e';
  } finally {
    submit.disabled = false;
    submit.textContent = '立即提交需求';
  }
});
document.querySelector('[data-again]').addEventListener('click', () => { form.reset(); fileName.textContent = ''; quantity = 1; updateQuantity(); form.hidden = false; success.hidden = true; document.querySelector('input[name="package"][value="标准档"]').checked = true; document.querySelector('#order').scrollIntoView({ behavior: 'smooth' }); });
