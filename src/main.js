import { parseRouteGeometry, parseRouteMetadata, parseVehicle } from './content.js';
import { createSimulation, setControls, stepSimulation } from './physics.js';
import { createStraightRoute, prepareRoute } from './route.js';
import { renderScene } from './renderer.js';

const elements = {
  fileInput: document.querySelector('#file-input'),
  demoButton: document.querySelector('#demo-button'),
  routeName: document.querySelector('#route-name'),
  routeDescription: document.querySelector('#route-description'),
  vehicleInfo: document.querySelector('#vehicle-info'),
  warnings: document.querySelector('#warnings'),
  canvas: document.querySelector('#scene'),
  speed: document.querySelector('#speed'),
  distance: document.querySelector('#distance'),
  throttle: document.querySelector('#throttle'),
  throttleValue: document.querySelector('#throttle-value'),
  brake: document.querySelector('#brake'),
  brakeValue: document.querySelector('#brake-value'),
  toggleButton: document.querySelector('#toggle-button'),
  resetButton: document.querySelector('#reset-button')
};

let content = { metadata: null, geometry: null, locomotive: null, wagons: [] };
let simulation = null;
let warnings = [];

function updateInfo() {
  elements.routeName.textContent = content.metadata?.name ?? content.geometry?.name ?? 'Aucun parcours';
  elements.routeDescription.textContent = content.metadata?.description ?? 'Importez un fichier .trk et une géométrie JSON.';
  elements.vehicleInfo.textContent = simulation
    ? `${simulation.vehicles[0].name} · ${simulation.vehicles.length - 1} wagon(s) · ${Math.round(simulation.totalMass / 1000)} t`
    : 'Aucune locomotive chargée';
  elements.warnings.textContent = warnings.join(' ');
}

function updateDashboard() {
  elements.speed.textContent = simulation ? Math.round(simulation.speed * 3.6) : 0;
  elements.distance.textContent = simulation ? (simulation.distance / 1000).toFixed(2) : '0.00';
  elements.throttleValue.textContent = `${elements.throttle.value} %`;
  elements.brakeValue.textContent = `${elements.brake.value} %`;
}

function updateToggle() {
  elements.toggleButton.disabled = !simulation;
  elements.toggleButton.textContent = simulation?.running ? 'Pause' : 'Démarrer';
}

function startSimulation() {
  if (!content.locomotive) {
    warnings = [...warnings, 'Ajoutez une locomotive .eng pour démarrer la simulation.'];
    updateInfo();
    return;
  }

  const geometry = content.geometry ?? createStraightRoute(content.metadata?.name);
  simulation = createSimulation(prepareRoute(geometry), content.locomotive, content.wagons);
  setControls(simulation, {
    throttle: Number(elements.throttle.value) / 100,
    brake: Number(elements.brake.value) / 100
  });
  updateInfo();
  updateDashboard();
  updateToggle();
}

async function fetchText(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Impossible de charger ${path}`);
  }
  return response.text();
}

async function loadDemo() {
  const [routeFile, geometryFile, engineFile, wagonFile] = await Promise.all([
    fetchText('./content/vallee-fans.trk'),
    fetchText('./content/vallee-fans.json'),
    fetchText('./content/loco-fan.eng'),
    fetchText('./content/wagon-fan.wag')
  ]);
  const wagon = parseVehicle(wagonFile, 'wagon');
  content = {
    metadata: parseRouteMetadata(routeFile),
    geometry: parseRouteGeometry(geometryFile),
    locomotive: parseVehicle(engineFile, 'locomotive'),
    wagons: [wagon, { ...wagon, name: `${wagon.name} 2` }]
  };
  warnings = [];
  startSimulation();
}

async function importFiles(event) {
  const imported = { metadata: null, geometry: null, locomotive: null, wagons: [] };
  const importWarnings = [];

  for (const file of event.target.files) {
    const extension = file.name.split('.').pop().toLowerCase();
    const text = await file.text();
    try {
      if (extension === 'trk') {
        imported.metadata = parseRouteMetadata(text);
      } else if (extension === 'eng') {
        imported.locomotive = parseVehicle(text, 'locomotive');
      } else if (extension === 'wag') {
        imported.wagons.push(parseVehicle(text, 'wagon'));
      } else if (extension === 'json') {
        imported.geometry = parseRouteGeometry(text);
      } else {
        importWarnings.push(`${file.name}: extension non prise en charge`);
      }
    } catch (error) {
      importWarnings.push(`${file.name}: ${error.message}`);
    }
  }

  if (imported.metadata || imported.geometry || imported.locomotive || imported.wagons.length) {
    content = imported;
    warnings = importWarnings;
    startSimulation();
  } else {
    warnings = importWarnings;
    updateInfo();
  }
  event.target.value = '';
}

function updateControls() {
  if (!simulation) {
    return;
  }
  setControls(simulation, {
    throttle: Number(elements.throttle.value) / 100,
    brake: Number(elements.brake.value) / 100
  });
  updateDashboard();
}

elements.fileInput.addEventListener('change', importFiles);
elements.demoButton.addEventListener('click', () => loadDemo().catch(error => {
  warnings = [error.message];
  updateInfo();
}));
elements.throttle.addEventListener('input', updateControls);
elements.brake.addEventListener('input', updateControls);
elements.toggleButton.addEventListener('click', () => {
  if (simulation) {
    simulation.running = !simulation.running;
    updateToggle();
  }
});
elements.resetButton.addEventListener('click', () => {
  if (!simulation) {
    return;
  }
  simulation.distance = 0;
  simulation.speed = 0;
  simulation.running = false;
  elements.throttle.value = '0';
  elements.brake.value = '100';
  setControls(simulation, { throttle: 0, brake: 1 });
  updateDashboard();
  updateToggle();
});

function resizeCanvas() {
  elements.canvas.width = elements.canvas.clientWidth;
  elements.canvas.height = elements.canvas.clientHeight;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let previousTime = performance.now();
function frame(currentTime) {
  const deltaTime = Math.min((currentTime - previousTime) / 1000, 0.05);
  previousTime = currentTime;
  if (simulation?.running) {
    stepSimulation(simulation, deltaTime);
  }
  updateDashboard();
  renderScene(elements.canvas, simulation);
  requestAnimationFrame(frame);
}

updateInfo();
updateDashboard();
updateToggle();
requestAnimationFrame(frame);
loadDemo().catch(error => {
  warnings = [error.message];
  updateInfo();
});
