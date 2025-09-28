// main.js - The Application Controller

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'; 
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { GAME_CONFIG, THREE_JS_CONFIG, ASSET_PATHS, ERROR_MESSAGES } from './constants.js';
import { ResourceManager, ErrorHandler, StateManager } from './utils/resourceManager.js';

// --- Global Three.js elements ---
let scene, camera, renderer, controls;
let textMesh = null;
let gameFont = null;

// --- Resource Management ---
const resourceManager = new ResourceManager();
const stateManager = new StateManager();

// --- Global Game State ---
let tickets = []; 
let finalists = []; 
let hatParticipants = []; 
let prizes = {
    mid: ['Prize A: Watch', 'Prize B: Tablet', 'Prize C: Headphones', 'Prize D: Voucher $100', 'Prize E: Book Set', 'Prize F: Coffee Maker', 'Prize G: Bluetooth Speaker', 'Prize H: Fitness Tracker', 'Prize I: Gift Card $50', 'Prize J: Wireless Charger', 'Prize K: Smart Plug', 'Prize L: Earbuds'],
    top: ['Grand Prize: iPhone', 'Second Prize: Laptop', 'Third Prize: Vacation Voucher']
};

// --- Font Loading ---
const fontLoader = new FontLoader();
fontLoader.load(
    ASSET_PATHS.FONT,
    function (font) {
        gameFont = font;
        stateManager.setState('fontLoaded', true);
    },
    undefined,
    function (error) {
        ErrorHandler.handle(error, 'FontLoader');
        stateManager.setState('fontLoaded', false);
    }
);

// --- 3D Text Animation Functions ---

function startEliminationAnimation(initialText) {
    if (!gameFont) {
        console.warn(ERROR_MESSAGES.FONT_LOAD_FAILED);
        return;
    }

    // Ensure any existing text is removed before starting a new animation
    clearEliminationAnimation(); 
    
    if (textMesh) {
        scene.remove(textMesh);
        resourceManager.disposeThreeJSResource('eliminationText');
    }
    
    const textGeometry = new TextGeometry(initialText, {
        font: gameFont,
        size: 0.5,
        height: 0.1,
    });
    textGeometry.center();
    
    const textMaterial = [
        new THREE.MeshPhongMaterial({ color: THREE_JS_CONFIG.COLORS.GOLD }),
        new THREE.MeshPhongMaterial({ color: THREE_JS_CONFIG.COLORS.DARK_GOLD })
    ];
    textMesh = new THREE.Mesh(textGeometry, textMaterial);
    
    textMesh.position.set(0, 3, 0); 
    textMesh.name = 'EliminationText';
    textMesh.castShadow = true;
    scene.add(textMesh);
    
    // Register for cleanup
    resourceManager.addThreeJSResource('eliminationText', textMesh);
}

function stopEliminationAnimation(finalTicket) {
    if (!textMesh || !gameFont) return;
    
    // Dispose old geometry
    if (textMesh.geometry) textMesh.geometry.dispose();
    
    const textGeometry = new TextGeometry(`ELIMINATED: ${finalTicket}`, {
        font: gameFont,
        size: 0.5,
        height: 0.1,
    });
    textGeometry.center();
    textMesh.geometry = textGeometry;
    
    // Change color to RED to signify elimination
    textMesh.material[0].color.set(THREE_JS_CONFIG.COLORS.RED); 
    textMesh.material[1].color.set(THREE_JS_CONFIG.COLORS.DARK_RED); 
    
    // Tilt slightly for emphasis
    textMesh.rotation.z = -0.1; 
}

function stopSelectionAnimation(finalTicket) {
    if (!textMesh || !gameFont) return;
    
    // Dispose old geometry
    if (textMesh.geometry) textMesh.geometry.dispose();
    
    const textGeometry = new TextGeometry(`SELECTED: ${finalTicket}`, {
        font: gameFont,
        size: 0.5,
        height: 0.1,
    });
    textGeometry.center();
    textMesh.geometry = textGeometry;
    
    // Change color to GREEN to signify selection
    textMesh.material[0].color.set(THREE_JS_CONFIG.COLORS.GREEN);
    textMesh.material[1].color.set(THREE_JS_CONFIG.COLORS.DARK_GREEN);
    
    // No tilt
    textMesh.rotation.z = 0; 
}

function clearEliminationAnimation() {
    if (textMesh) {
        scene.remove(textMesh);
        resourceManager.disposeThreeJSResource('eliminationText');
        textMesh = null;
    }
}

// --- Core Three.js Initialization ---
function initThreeJS() {
    const appElement = document.getElementById('app');
    
    // Clean up existing resources
    cleanupThreeJS();
    
    try {
        scene = new THREE.Scene();
        scene.background = new THREE.Color(THREE_JS_CONFIG.COLORS.BACKGROUND);

        camera = new THREE.PerspectiveCamera(
            THREE_JS_CONFIG.CAMERA.FOV, 
            window.innerWidth / window.innerHeight, 
            THREE_JS_CONFIG.CAMERA.NEAR, 
            THREE_JS_CONFIG.CAMERA.FAR
        );
        camera.position.set(
            THREE_JS_CONFIG.CAMERA.POSITION.x, 
            THREE_JS_CONFIG.CAMERA.POSITION.y, 
            THREE_JS_CONFIG.CAMERA.POSITION.z
        );

        renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        if (appElement) {
            appElement.appendChild(renderer.domElement);
            console.log('Renderer DOM element added to app container');
        } else {
            console.error('App element not found for renderer');
        } 

        if (controls) { 
            controls.dispose(); 
        }
        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;

        // Lighting 
        const ambientLight = new THREE.AmbientLight(
            THREE_JS_CONFIG.LIGHTING.AMBIENT.color, 
            THREE_JS_CONFIG.LIGHTING.AMBIENT.intensity
        );
        scene.add(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(
            THREE_JS_CONFIG.LIGHTING.DIRECTIONAL.color, 
            THREE_JS_CONFIG.LIGHTING.DIRECTIONAL.intensity
        );
        directionalLight.position.set(
            THREE_JS_CONFIG.LIGHTING.DIRECTIONAL.position.x,
            THREE_JS_CONFIG.LIGHTING.DIRECTIONAL.position.y,
            THREE_JS_CONFIG.LIGHTING.DIRECTIONAL.position.z
        );
        directionalLight.castShadow = true;
        scene.add(directionalLight);

        // Add resize handler with proper cleanup
        const resizeHandler = () => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        };
        resourceManager.addEventListener(window, 'resize', resizeHandler);
        
        // Start animation loop
        console.log('Starting animation loop');
        animate();
        
    } catch (error) {
        ErrorHandler.handle(error, 'initThreeJS');
    }
}

function cleanupThreeJS() {
    // Cancel all animation frames
    resourceManager.cancelAllAnimationFrames();
    
    // Clear all intervals
    resourceManager.clearAllIntervals();
    
    // Dispose all Three.js resources
    resourceManager.disposeAllThreeJSResources();
    
    // Clean up existing renderer
    if (renderer && renderer.domElement) {
        const appElement = document.getElementById('app');
        if (appElement && appElement.contains(renderer.domElement)) {
            appElement.removeChild(renderer.domElement);
        }
        renderer.dispose();
        renderer = null;
    }
    
    // Clean up controls
    if (controls) {
        controls.dispose();
        controls = null;
    }
    
    // Clear scene
    if (scene) {
        scene.clear();
        scene = null;
    }
}

let animationLoopId;
function animate() {
    if (!renderer || !scene || !camera) {
        console.warn('Animation loop: Missing renderer, scene, or camera');
        return;
    }
    
    animationLoopId = resourceManager.addAnimationFrame(animate);
    if (controls) controls.update();
    renderer.render(scene, camera);
}

function generateTickets() {
    if (tickets.length === 0) {
        for (let i = 0; i < GAME_CONFIG.TOTAL_TICKETS; i++) {
            const num = Math.floor(100000 + Math.random() * 900000);
            tickets.push(num.toString().padStart(6, '0'));
        }
    }
}

// --- NAVIGATION & PHASE LOADING LOGIC ---

async function loadPhase(phaseName) {
    const uiContainer = document.getElementById('ui-container');
    
    if (!uiContainer) {
        ErrorHandler.handle(new Error('UI container not found'), 'loadPhase');
        return;
    }
    
    try {
        // Hide all phases
        document.querySelectorAll('#ui-container > div[id]').forEach(div => div.style.display = 'none');
        
        // 1. Load HTML Template with retry mechanism
        const htmlPath = `./templates/${phaseName}.html`;
        let response;
        let retries = 3;
        
        while (retries > 0) {
            try {
                response = await fetch(htmlPath);
                if (response.ok) break;
            } catch (error) {
                retries--;
                if (retries === 0) throw error;
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
        
        if (!response.ok) {
            throw new Error(`Failed to load template: ${htmlPath}`);
        }
        
        uiContainer.innerHTML = await response.text();
        
        // 2. Show the loaded phase
        const phaseDiv = document.getElementById(phaseName === 'phase2_plinko' ? 'phase2-layout' : phaseName);
        if (phaseDiv) phaseDiv.style.display = 'block';
        
        // 3. Dynamically Import and Run Phase-Specific Logic
        const module = await import(`./modules/${phaseName}.js`);
        
        if (module.startPhase) {
            // Ensure finalists are set before Phase 2
            if (phaseName === 'phase2_plinko' && finalists.length < GAME_CONFIG.PLINKO_PARTICIPANTS) {
                console.warn('Not enough finalists for Plinko. Ensure Phase 1 completed.');
                return;
            }
            
            module.startPhase({
                tickets,
                finalists,
                hatParticipants, 
                prizes,
                scene,
                camera,
                renderer,
                controls,
                // Animation Functions
                startEliminationAnimation, 
                stopEliminationAnimation, 
                clearEliminationAnimation, 
                stopSelectionAnimation,
                // Navigation Functions
                proceedToPhase2: () => loadPhase('phase2_plinko'),
                startHatShuffle: () => loadPhase('phase2_hat'),
                initThreeJS,
                // Resource Management
                resourceManager,
                stateManager,
                // Error Handling
                ErrorHandler
            });
        }
    } catch (error) {
        ErrorHandler.handle(error, `loadPhase.${phaseName}`);
        uiContainer.innerHTML = `<h1>${ERROR_MESSAGES.TEMPLATE_LOAD_FAILED}: ${phaseName}</h1>`;
    }
}

// --- INITIALIZATION ---

function init() {
    try {
        generateTickets();
        initThreeJS(); 
        loadPhase('phase1'); 
    } catch (error) {
        ErrorHandler.handle(error, 'init');
    }
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    resourceManager.dispose();
});

init();