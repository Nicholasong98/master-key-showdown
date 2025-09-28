// modules/phase2_hat.js - Logic for Phase 2, Part 2 (Hat Shuffle)

import * as THREE from 'three'; 
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; 
import { GAME_CONFIG, ASSET_PATHS, ERROR_MESSAGES } from '../constants.js';

let globalState = {}; 
let hats = []; // Array of 3D hat meshes
let hatPrizes = []; // The three top prizes, shuffled and assigned to hats
let finalistPicks = {}; // { finalistId: hatIndex, ... }
let animationFrames = new Set(); // Track animation frames for cleanup
let confettiAnimation = null; // Track confetti animation

// --- CORE EXPORT FUNCTION ---

export function startPhase(state) {
    globalState = state;
    
    try {
        // Clean up previous state
        cleanupHatState();
        
        // 1. Clear scene and any lingering 3D text
        if (globalState.initThreeJS) {
            globalState.initThreeJS(); 
        }
        if (globalState.clearEliminationAnimation) {
            globalState.clearEliminationAnimation(); 
        }
        
        // 2. Select the final 3 finalists for this round
        globalState.hatParticipants = globalState.finalists?.slice(-GAME_CONFIG.HAT_PARTICIPANTS) || [];
        
        // 3. Setup the prizes and the 3D scene
        initializeGameData();
        buildHatShuffle();
        
        // 4. Setup UI and listeners
        setupEventListeners();
        updateUI();
        
    } catch (error) {
        if (globalState.ErrorHandler) {
            globalState.ErrorHandler.handle(error, 'phase2_hat.startPhase');
        } else {
            console.error('Hat phase initialization error:', error);
        }
    }
}

function cleanupHatState() {
    // Clear all animation frames
    animationFrames.forEach(id => {
        if (globalState.resourceManager) {
            globalState.resourceManager.cancelAnimationFrame(id);
        } else {
            cancelAnimationFrame(id);
        }
    });
    animationFrames.clear();
    
    // Clear confetti animation
    if (confettiAnimation) {
        if (globalState.resourceManager) {
            globalState.resourceManager.cancelAnimationFrame(confettiAnimation);
        } else {
            cancelAnimationFrame(confettiAnimation);
        }
        confettiAnimation = null;
    }
    
    // Remove confetti from scene
    if (globalState.scene) {
        const confetti = globalState.scene.getObjectByName('Confetti');
        if (confetti) {
            globalState.scene.remove(confetti);
            if (confetti.geometry) confetti.geometry.dispose();
            if (confetti.material) confetti.material.dispose();
        }
    }
    
    // Clear hats array
    hats = [];
}

// --- INITIALIZATION AND SETUP ---

function initializeGameData() {
    hats = [];
    finalistPicks = {};
    
    // Randomly assign the three top prizes to the hat positions
    hatPrizes = [...globalState.prizes.top].sort(() => Math.random() - 0.5);
}

function setupEventListeners() {
    const shuffleBtn = document.getElementById('start-shuffle');
    if (shuffleBtn) shuffleBtn.onclick = startShuffle;
    
    // Re-enable all hat pick buttons and clear their text
    document.querySelectorAll('.pick-hat').forEach(btn => {
        btn.disabled = false;
        btn.textContent = `Pick Hat ${parseInt(btn.dataset.hat) + 1}`;
        btn.onclick = handlePickHat;
    });
}

function updateUI() {
    const topPrizesDiv = document.getElementById('top-prizes');
    
    // Display the prizes being shuffled
    topPrizesDiv.innerHTML = `
        <h3>Top Prizes Being Shuffled:</h3>
        <ul>${globalState.prizes.top.map(p => `<li>${p}</li>`).join('')}</ul>
        <div style="font-weight: bold; margin-top: 10px;">
            Participants: ${globalState.hatParticipants.join(' | ')}
        </div>
    `;
    
    // Hide pick buttons until shuffle starts
    document.getElementById('pick-hats').style.display = 'none';
}

function buildHatShuffle() {
    if (!globalState.scene) {
        throw new Error(ERROR_MESSAGES.SCENE_NOT_AVAILABLE);
    }
    
    try {
        const scene = globalState.scene;
        
        // Clear all non-light objects from the scene
        const objectsToRemove = scene.children.filter(obj => !obj.isLight);
        objectsToRemove.forEach(obj => {
            scene.remove(obj);
            // Dispose geometry and materials
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach(mat => mat.dispose());
                } else {
                    obj.material.dispose();
                }
            }
        });
        
        // --- Camera & Controls Setup ---
        if (globalState.camera) {
            globalState.camera.position.set(0, 5, 8);
        }
        if (globalState.controls) {
            globalState.controls.target.set(0, 0, 0);
            globalState.controls.update();
        }

        // --- Table Mesh ---
        const tableGeometry = new THREE.BoxGeometry(10, 0.5, 5);
        const tableMaterial = new THREE.MeshLambertMaterial({ color: 0x333333 }); 
        const table = new THREE.Mesh(tableGeometry, tableMaterial);
        table.position.y = -0.5;
        table.receiveShadow = true;
        scene.add(table);
        
        // --- GLTF Hat Model Loading ---
        const loader = new GLTFLoader();
        const hatPositions = [-3, 0, 3]; // X positions for the three hats

        loader.load(
            ASSET_PATHS.HAT_MODEL,
            (gltf) => {
                try {
                    const hatTemplate = gltf.scene;
                    
                    hatTemplate.traverse((child) => {
                        if (child.isMesh) {
                            child.castShadow = true;
                            child.receiveShadow = true;
                            // Standard material for the hat
                            child.material = new THREE.MeshPhongMaterial({ color: 0x111111, shininess: 50 });
                        }
                    });
                    hatTemplate.scale.set(1.5, 1.5, 1.5); 
                    
                    hatPositions.forEach((xPos, index) => {
                        const hat = hatTemplate.clone();
                        hat.position.set(xPos, -0.5, 0); 
                        hat.userData = { 
                            type: 'Hat', 
                            index: index, // Fixed index 0, 1, or 2 for button mapping
                            prize: hatPrizes[index], // The prize hidden under it
                            revealed: false 
                        };
                        scene.add(hat);
                        hats.push(hat);
                    });
                    
                    // Randomize starting positions slightly to avoid a sterile look
                    hats.forEach(hat => {
                        hat.position.x += (Math.random() - 0.5) * 0.5;
                    });
                } catch (error) {
                    if (globalState.ErrorHandler) {
                        globalState.ErrorHandler.handle(error, 'phase2_hat.buildHatShuffle.gltf');
                    } else {
                        console.error('GLTF processing error:', error);
                    }
                }
            },
            undefined,
            (error) => {
                if (globalState.ErrorHandler) {
                    globalState.ErrorHandler.handle(error, 'phase2_hat.buildHatShuffle.loader');
                } else {
                    console.error('Error loading GLTF model:', error);
                }
                // Fallback display if model fails to load
                const revealSection = document.getElementById('reveal-section');
                if (revealSection) {
                    revealSection.innerHTML = "<h2 style='color: red;'>3D Model Failed to Load. Proceeding manually.</h2>";
                }
            }
        );
        
    } catch (error) {
        if (globalState.ErrorHandler) {
            globalState.ErrorHandler.handle(error, 'phase2_hat.buildHatShuffle');
        } else {
            console.error('Hat shuffle build error:', error);
        }
    }
}

// --- SHUFFLE ANIMATION ---

function startShuffle() {
    const startShuffleBtn = document.getElementById('start-shuffle');
    if (startShuffleBtn) startShuffleBtn.disabled = true;
    
    // Wait for a short moment before shuffling begins
    setTimeout(() => {
        shuffleHats();
    }, 500);
}

function shuffleHats() {
    const shuffleDuration = GAME_CONFIG.SHUFFLE_DURATION;
    const startTime = Date.now();
    
    const initialPositions = hats.map(h => h.position.clone());
    
    // Determine the final positions BEFORE shuffling starts
    const targetXPositions = initialPositions.map(p => p.x).sort(() => Math.random() - 0.5);

    const shuffleLoop = () => {
        try {
            const elapsed = Date.now() - startTime;
            const progress = elapsed / shuffleDuration;
            
            if (progress < 1) {
                // Animation in progress
                
                hats.forEach(hat => {
                    // Simple oscillating rotation
                    hat.rotation.y += 0.2; 
                    
                    // Chaotic X movement (simulate quick position changes)
                    const noise = Math.sin(elapsed / 100 + hat.userData.index * 10) * 0.05;
                    hat.position.x += noise; 
                });
                
                const frameId = requestAnimationFrame(shuffleLoop);
                animationFrames.add(frameId);
            } else {
                // Animation finished: snap to new, randomized positions
                hats.forEach((hat, i) => {
                    hat.rotation.y = 0;
                    hat.position.x = targetXPositions[i]; // Move to the assigned final position
                });
                
                // Enable the picking buttons
                const pickHatsDiv = document.getElementById('pick-hats');
                const revealSection = document.getElementById('reveal-section');
                
                if (pickHatsDiv) pickHatsDiv.style.display = 'flex'; 
                if (revealSection) revealSection.innerHTML = '<h3>Choose a hat for each finalist!</h3>';
            }
        } catch (error) {
            if (globalState.ErrorHandler) {
                globalState.ErrorHandler.handle(error, 'phase2_hat.shuffleHats');
            } else {
                console.error('Shuffle animation error:', error);
            }
        }
    };
    shuffleLoop();
}

// --- HAT PICKING AND REVEAL ---

function handlePickHat(e) {
    const hatIndex = parseInt(e.target.dataset.hat);
    const pickedCount = Object.keys(finalistPicks).length;
    
    if (pickedCount >= globalState.hatParticipants.length) return; 

    const finalistId = globalState.hatParticipants[pickedCount];

    finalistPicks[finalistId] = hatIndex; 
    e.target.disabled = true;
    e.target.textContent = `Picked by ${finalistId.slice(0, 4)}...`;

    // Visually mark the chosen hat
    const hat = hats.find(h => h.userData.index === hatIndex);
    if (hat) {
        hat.traverse(child => {
            if (child.isMesh) {
                child.material.color.set(0x8B0000); // Change to a dark red when chosen
            }
        });
    }

    if (Object.keys(finalistPicks).length === globalState.hatParticipants.length) {
        document.getElementById('reveal-section').innerHTML = '<h3>All chosen! Preparing for the grand reveal...</h3>';
        setTimeout(revealHatsSequentially, 2000);
    }
}

function revealHatsSequentially() {
    const pickHatsDiv = document.getElementById('pick-hats');
    if (pickHatsDiv) pickHatsDiv.style.display = 'none';

    const revealDiv = document.getElementById('reveal-section');
    if (revealDiv) revealDiv.innerHTML = '<h2>Final Results:</h2>';

    // Sort picks by finalist (in the order they picked: F13, F14, F15)
    const picksArray = Object.entries(finalistPicks).sort((a, b) => {
        return globalState.hatParticipants.indexOf(a[0]) - globalState.hatParticipants.indexOf(b[0]);
    });
    
    let revealIndex = 0;

    const revealInterval = globalState.resourceManager?.addInterval(() => {
        try {
            if (revealIndex < picksArray.length) {
                const [finalistId, hatChosenIndex] = picksArray[revealIndex];
                
                // Find the hat that corresponds to the index chosen by this finalist
                const chosenHat = hats.find(h => h.userData.index === hatChosenIndex);

                if (chosenHat) {
                    // 3D Visual Reveal: Lift and highlight the hat
                    chosenHat.traverse(child => {
                        if (child.isMesh) {
                            child.material.color.set(0xffd700); // Gold color for reveal
                        }
                    });
                    chosenHat.position.y = 3; // Lift the hat off the table

                    // HTML Result Update
                    const prize = chosenHat.userData.prize;
                    if (revealDiv) revealDiv.innerHTML += `<div class="prize-won">Finalist **${finalistId}** chose Hat ${hatChosenIndex + 1} and wins: **${prize}**!</div>`;
                }

                revealIndex++;
            } else {
                if (globalState.resourceManager) {
                    globalState.resourceManager.clearInterval(revealInterval);
                } else {
                    clearInterval(revealInterval);
                }
                createConfetti(globalState.scene);
                if (revealDiv) revealDiv.innerHTML += '<h1>Showdown Complete! 🎉</h1>';
            }
        } catch (error) {
            if (globalState.ErrorHandler) {
                globalState.ErrorHandler.handle(error, 'phase2_hat.revealHatsSequentially');
            } else {
                console.error('Reveal animation error:', error);
            }
        }
    }, GAME_CONFIG.HAT_REVEAL_INTERVAL) || setInterval(() => {
        try {
            if (revealIndex < picksArray.length) {
                const [finalistId, hatChosenIndex] = picksArray[revealIndex];
                
                // Find the hat that corresponds to the index chosen by this finalist
                const chosenHat = hats.find(h => h.userData.index === hatChosenIndex);

                if (chosenHat) {
                    // 3D Visual Reveal: Lift and highlight the hat
                    chosenHat.traverse(child => {
                        if (child.isMesh) {
                            child.material.color.set(0xffd700); // Gold color for reveal
                        }
                    });
                    chosenHat.position.y = 3; // Lift the hat off the table

                    // HTML Result Update
                    const prize = chosenHat.userData.prize;
                    if (revealDiv) revealDiv.innerHTML += `<div class="prize-won">Finalist **${finalistId}** chose Hat ${hatChosenIndex + 1} and wins: **${prize}**!</div>`;
                }

                revealIndex++;
            } else {
                clearInterval(revealInterval);
                createConfetti(globalState.scene);
                if (revealDiv) revealDiv.innerHTML += '<h1>Showdown Complete! 🎉</h1>';
            }
        } catch (error) {
            if (globalState.ErrorHandler) {
                globalState.ErrorHandler.handle(error, 'phase2_hat.revealHatsSequentially');
            } else {
                console.error('Reveal animation error:', error);
            }
        }
    }, GAME_CONFIG.HAT_REVEAL_INTERVAL);
}

// --- VISUAL EFFECT ---

function createConfetti(scene) {
    try {
        const confettiGeometry = new THREE.BufferGeometry();
        const confettiCount = 1000;
        const positions = new Float32Array(confettiCount * 3);
        const colors = new Float32Array(confettiCount * 3);

        for (let i = 0; i < confettiCount; i++) {
            // Spread confetti above the table area
            positions[i * 3] = (Math.random() - 0.5) * 10;
            positions[i * 3 + 1] = Math.random() * 5 + 5; 
            positions[i * 3 + 2] = (Math.random() - 0.5) * 5;
            
            const color = new THREE.Color().setHSL(Math.random(), 1, 0.5);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
        }

        confettiGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        confettiGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const confettiMaterial = new THREE.PointsMaterial({ size: 0.1, vertexColors: true, depthWrite: false });
        const confetti = new THREE.Points(confettiGeometry, confettiMaterial);
        confetti.name = 'Confetti'; 
        scene.add(confetti);

        // Animate the confetti falling
        const confettiLoop = () => {
            try {
                const currentConfetti = scene.getObjectByName('Confetti');
                if (currentConfetti) {
                    currentConfetti.position.y -= 0.05;
                    currentConfetti.rotation.y += 0.01;
                    
                    if (currentConfetti.position.y > -5) {
                        confettiAnimation = requestAnimationFrame(confettiLoop);
                        animationFrames.add(confettiAnimation);
                    } else {
                        scene.remove(currentConfetti);
                        if (currentConfetti.geometry) currentConfetti.geometry.dispose();
                        if (currentConfetti.material) currentConfetti.material.dispose();
                    }
                }
            } catch (error) {
                if (globalState.ErrorHandler) {
                    globalState.ErrorHandler.handle(error, 'phase2_hat.createConfetti.animation');
                } else {
                    console.error('Confetti animation error:', error);
                }
            }
        };
        confettiLoop();
        
    } catch (error) {
        if (globalState.ErrorHandler) {
            globalState.ErrorHandler.handle(error, 'phase2_hat.createConfetti');
        } else {
            console.error('Confetti creation error:', error);
        }
    }
}