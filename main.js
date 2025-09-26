// main.js - The Application Controller

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'; 
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js'; // Use FontLoader for 3D text
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'; // Use TextGeometry for 3D text

// --- Global Three.js elements ---
let scene, camera, renderer, controls;
let textMesh = null; // For the 3D elimination text
let gameFont = null;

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
    'https://threejs.org/examples/fonts/helvetiker_bold.typeface.json',
    function (font) {
        gameFont = font;
    },
    undefined,
    function (error) {
        console.error('An error happened loading the font:', error);
    }
);

// --- 3D Text Animation Functions ---

function startEliminationAnimation(initialText) {
    if (!gameFont) return; 

    if (textMesh) scene.remove(textMesh);
    
    const textGeometry = new TextGeometry(initialText, {
        font: gameFont,
        size: 0.5,
        height: 0.1,
    });
    textGeometry.center();
    
    const textMaterial = [
        new THREE.MeshPhongMaterial({ color: 0xFFD700 }), // front (Gold)
        new THREE.MeshPhongMaterial({ color: 0xCCAA00 })  // side (Darker Gold)
    ];
    textMesh = new THREE.Mesh(textGeometry, textMaterial);
    
    textMesh.position.set(0, 3, 0); 
    textMesh.name = 'EliminationText';
    textMesh.castShadow = true;
    scene.add(textMesh);
}

function stopEliminationAnimation(finalTicket) {
    if (textMesh) {
        textMesh.geometry.dispose();
        // CHANGED: Updated text to be "SELECTED" instead of "ELIMINATED"
        const textGeometry = new TextGeometry(`SELECTED: ${finalTicket}`, {
            font: gameFont,
            size: 0.5,
            height: 0.1,
        });
        textGeometry.center();
        textMesh.geometry = textGeometry;
        
        // CHANGED: Changed color to green/gold to signify selection (no more red elimination)
        textMesh.material[0].color.set(0x7FFF00); // Bright Green
        textMesh.material[1].color.set(0x4CAF50); // Darker Green
        
        // Tilt slightly for emphasis
        textMesh.rotation.z = 0; // Removed negative tilt
    }
}

function clearEliminationAnimation() {
    if (textMesh) {
        scene.remove(textMesh);
        textMesh = null;
    }
}

// --- Core Three.js Initialization ---
function initThreeJS() {
    const appElement = document.getElementById('app');
    
    if (renderer && appElement && renderer.domElement) {
        appElement.removeChild(renderer.domElement);
        renderer.dispose();
    }
    
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000011);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 5, 10);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (appElement) appElement.appendChild(renderer.domElement); 

    if (controls) { 
        controls.dispose(); 
    }
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    // Lighting 
    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(10, 10, 5);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
    
    if (!window.animationLoopId) {
        animate();
    }
}

let animationLoopId;
function animate() {
    animationLoopId = requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

function generateTickets() {
    if (tickets.length === 0) {
        for (let i = 0; i < 150; i++) {
            const num = Math.floor(100000 + Math.random() * 900000);
            tickets.push(num.toString().padStart(6, '0'));
        }
    }
}

// --- NAVIGATION & PHASE LOADING LOGIC ---

async function loadPhase(phaseName) {
    const uiContainer = document.getElementById('ui-container');
    
    // 1. Load HTML Template
    const htmlPath = `./templates/${phaseName}.html`;
    const response = await fetch(htmlPath);
    if (!response.ok) {
        console.error(`Failed to load template: ${htmlPath}`);
        uiContainer.innerHTML = `<h1>Error Loading Phase ${phaseName}</h1>`;
        return;
    }
    uiContainer.innerHTML = await response.text();
    
    // 2. Dynamically Import and Run Phase-Specific Logic (Vite Fix applied here)
    try {
        // Use a template literal with a FIXED prefix for Vite/Rollup analysis
        const module = await import(`./modules/${phaseName}.js`);
        
        if (module.startPhase) {
            // Pass the global state and control functions to the module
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
                // Navigation Functions
                proceedToPhase2: () => loadPhase('phase2_plinko'),
                startHatShuffle: () => loadPhase('phase2_hat'),
                initThreeJS
            });
        }
    } catch (error) {
        console.error(`Failed to load or execute module: ./modules/${phaseName}.js`, error);
        uiContainer.innerHTML = `<h1>Error Executing Phase ${phaseName} Logic</h1>`;
    }
}

// --- INITIALIZATION ---

function init() {
    generateTickets();
    initThreeJS(); 
    loadPhase('phase1'); 
}

init();